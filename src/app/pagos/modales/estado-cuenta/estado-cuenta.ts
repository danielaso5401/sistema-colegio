import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import Swal from 'sweetalert2';

import { PagoService } from '../../../services/pago';
import { AccesoService } from '../../../services/acceso';
import { SolicitudService } from '../../../services/solicitud';
import { Solicitud } from '../../../models/solicitud.model';
import { CobroCuenta, CuentaDetalle, HermanoCuenta } from '../../../models/pago.model';
import { erroresDeCampo, mensajeErrorHttp, notificarErrorAccion, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';
import { RegistrarPago, RegistrarPagoData } from '../registrar-pago/registrar-pago';
import { PagoRespuesta, aplicarPagoEnCuenta, nombreDeCobro } from '../../cuenta-local';
import { DetallePago, DetallePagoData } from '../detalle-pago/detalle-pago';
import { PagoTotal, PagoTotalData } from '../pago-total/pago-total';

export interface EstadoCuentaData {
  idMatricula: number;
  /** "1° "A"" ya resuelto por la lista, para no volver a pedir el catálogo. */
  gradoSeccion: string;
  /** Abre la cuenta de un hermano (la lista la abre encima y luego actualiza su fila). */
  verHermano?: (idMatricula: number, gradoSeccion: string) => void;
}

/**
 * Estado de cuenta de un alumno: sus cobros del período (matrícula, pensiones y otros), cobrar,
 * anular, el descuento especial del plan de costos y agregar un cobro suelto. Lo que responde el
 * servidor se aplica en el momento (sin volver a pedir la cuenta) y al cerrar se devuelve la cuenta
 * actualizada, para que la lista cambie su fila sin recargar (null si no cambió nada).
 */
@Component({
  selector: 'app-estado-cuenta',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule, EstadoFormulario],
  templateUrl: './estado-cuenta.html',
  styleUrl: './estado-cuenta.css',
})
export class EstadoCuenta implements OnInit {
  private dialogRef = inject(MatDialogRef<EstadoCuenta>);
  readonly data = inject<EstadoCuentaData>(MAT_DIALOG_DATA);
  private pagoService = inject(PagoService);
  private solicitudService = inject(SolicitudService);
  readonly acceso = inject(AccesoService);
  private dialog = inject(MatDialog);
  private cdr = inject(ChangeDetectorRef);

  cuenta: CuentaDetalle | null = null;
  cargando = true;
  error = '';
  private huboCambios = false;

  // Descuento especial
  porcentaje: number | null = null;
  aplicandoDescuento = false;
  errorDescuento = '';

  // Contabilidad no aplica el descuento: lo pide y lo aprueba un ADMIN en Solicitudes.
  motivoDescuento = '';
  solicitudDescuento: Solicitud | null = null;

  // Cobro suelto ("Otro")
  agregando = false;
  guardandoOtro = false;
  otro = { descripcion: '', monto: null as number | null, fecha_pago: new Date().toLocaleDateString('sv-SE') };
  erroresOtro: Record<string, string> = {};

  /** Cobros recién actualizados: se resaltan un momento para que se note el cambio. */
  resaltados = new Set<number>();
  private timerResaltado?: ReturnType<typeof setTimeout>;

  /** id_pago con una acción en curso (anular), para bloquear su fila. */
  procesando: number | null = null;

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    this.pagoService.cuenta(this.data.idMatricula).subscribe({
      next: (resp) => {
        this.aplicarCuenta(resp.data);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudo cargar el estado de cuenta.');
        this.cdr.detectChanges();
      },
    });
  }

  private aplicarCuenta(cuenta: CuentaDetalle): void {
    this.cuenta = cuenta;
    this.porcentaje = cuenta.descuento ?? 0;
    if (!this.acceso.esAdmin) this.cargarSolicitudDescuento();
  }

  /** Solo el ADMIN anula, agrega cobros y aplica el descuento directamente. */
  get esAdmin(): boolean {
    return this.acceso.esAdmin;
  }

  private cargarSolicitudDescuento(): void {
    const idMatricula = this.cuenta?.id_matricula;
    this.solicitudService.mias({ tipo: 'DESCUENTO', estado: 'PENDIENTE' }).subscribe({
      next: (resp) => {
        this.solicitudDescuento = (resp.data ?? []).find(s => Number(s.datos['id_matricula']) === idMatricula) ?? null;
        this.cdr.detectChanges();
      },
      error: () => {}, // sin el dato igual se puede pedir: el backend rechaza un pedido repetido
    });
  }

  get nombre(): string {
    return [this.cuenta?.apellidos, this.cuenta?.nombres].filter(Boolean).join(', ');
  }

  get avance(): number {
    const c = this.cuenta;
    return c && c.total ? Math.round((c.pagado / c.total) * 100) : 0;
  }

  // ===== Cobros =====

  porId(_: number, c: CobroCuenta): number {
    return c.id_pago;
  }

  /** Su concepto ("Pensión de marzo 2026", "Uniforme"); en cobros antiguos, armado con el mes de vencimiento. */
  concepto(c: CobroCuenta): string {
    return nombreDeCobro(c);
  }

  verCuentaDeHermano(h: HermanoCuenta): void {
    if (h.id_matricula && this.data.verHermano) this.data.verHermano(h.id_matricula, h.grado_seccion ?? '—');
  }

  verDetalle(c: CobroCuenta): void {
    this.dialog.open<DetallePago, DetallePagoData>(DetallePago, { width: '560px', maxWidth: '95vw', data: { idPago: c.id_pago } });
  }

  claseEstado(c: CobroCuenta): 'pagado' | 'vencido' | 'pendiente' | 'anulado' {
    if (c.estado === 'PAGADO') return 'pagado';
    if (c.estado === 'ANULADO') return 'anulado';
    return c.vencido ? 'vencido' : 'pendiente';
  }

  etiquetaEstado(c: CobroCuenta): string {
    return { pagado: 'Pagado', vencido: 'Vencido', pendiente: 'Pendiente', anulado: 'Anulado' }[this.claseEstado(c)];
  }

  cobrar(c: CobroCuenta): void {
    this.dialog.open<RegistrarPago, RegistrarPagoData, PagoRespuesta | false>(RegistrarPago, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: true,
      data: { idPago: c.id_pago, alumno: `${this.nombre} · ${this.concepto(c)}`, monto: c.monto },
    }).afterClosed().subscribe(pago => {
      if (!pago) return; // cancelado o falló: la cuenta queda como estaba
      this.aplicarPago(pago);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Pago registrado', showConfirmButton: false, timer: 2000 });
    });
  }

  /** Muestra en el momento el cobro tal como quedó en el servidor y recalcula los totales. */
  private aplicarPago(pago: PagoRespuesta): void {
    if (!this.cuenta) return;
    this.cuenta = aplicarPagoEnCuenta(this.cuenta, pago);
    this.huboCambios = true;
    this.resaltar([pago.id_pago]);
  }

  private resaltar(ids: number[]): void {
    this.resaltados = new Set(ids);
    clearTimeout(this.timerResaltado);
    this.timerResaltado = setTimeout(() => { this.resaltados = new Set(); this.cdr.markForCheck(); }, 2400);
    this.cdr.detectChanges();
  }

  // ===== Pago total =====

  get pendientes(): CobroCuenta[] {
    return this.cuenta?.cobros.filter(c => c.estado === 'PENDIENTE') ?? [];
  }

  /** Varios cobros pendientes de una vez con un solo comprobante; la cuenta llega ya actualizada. */
  pagoTotal(): void {
    if (!this.cuenta || this.pendientes.length === 0) return;
    const antes = new Set(this.pendientes.map(c => c.id_pago));
    this.dialog.open<PagoTotal, PagoTotalData, CuentaDetalle | null>(PagoTotal, {
      width: '620px',
      maxWidth: '95vw',
      disableClose: true,
      data: { cuenta: this.cuenta, nombre: this.nombre, concepto: (c) => this.concepto(c) },
    }).afterClosed().subscribe(cuenta => {
      if (!cuenta) return; // cancelado o falló: todo queda como estaba
      this.aplicarCuenta(cuenta);
      this.huboCambios = true;
      this.resaltar(cuenta.cobros.filter(c => antes.has(c.id_pago) && c.estado === 'PAGADO').map(c => c.id_pago));
      Swal.fire({
        toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2600,
        title: `Pago registrado: ${cuenta.pagos_registrados} cobro(s) por S/ ${Number(cuenta.monto_registrado ?? 0).toFixed(2)}`,
      });
    });
  }

  anular(c: CobroCuenta): void {
    Swal.fire({
      icon: 'warning',
      title: `¿Anular ${this.concepto(c).toLowerCase()}?`,
      text: c.estado === 'PAGADO'
        ? 'Este cobro ya está pagado: anularlo lo quita de lo recaudado.'
        : 'Dejará de contarse como deuda del alumno.',
      showCancelButton: true,
      confirmButtonText: 'Sí, anular',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#b91c1c',
    }).then(r => {
      if (!r.isConfirmed) return;
      this.procesando = c.id_pago;
      this.cdr.detectChanges();
      this.pagoService.anular(c.id_pago).subscribe({
        next: (resp) => {
          this.procesando = null;
          this.aplicarPago(resp.data as PagoRespuesta);
          Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Cobro anulado', showConfirmButton: false, timer: 2000 });
        },
        error: (err) => {
          this.procesando = null;
          this.cdr.detectChanges();
          notificarErrorAccion(err, 'No se pudo anular el cobro');
        },
      });
    });
  }

  // ===== Descuento especial =====

  get hayPensionesPendientes(): boolean {
    return !!this.cuenta?.cobros.some(c => c.tipo === 'PENSION' && c.estado === 'PENDIENTE');
  }

  /** Pensión que quedaría con el porcentaje escrito (null si está fuera de rango). */
  get pensionConDescuento(): number | null {
    const plan = this.cuenta?.plan;
    const pct = this.porcentaje;
    if (!plan || pct == null || !this.porcentajeValido) return null;
    return Math.round(plan.monto_pension * (100 - pct)) / 100;
  }

  get porcentajeValido(): boolean {
    const plan = this.cuenta?.plan;
    const pct = this.porcentaje;
    if (!plan || pct == null) return false;
    return pct === 0 || (pct >= plan.descuento_minimo && pct <= plan.descuento_maximo);
  }

  get descuentoSinCambios(): boolean {
    return Number(this.porcentaje) === Number(this.cuenta?.descuento ?? 0);
  }

  aplicarDescuento(): void {
    if (!this.cuenta || this.porcentaje == null || this.aplicandoDescuento) return;
    this.aplicandoDescuento = true;
    this.errorDescuento = '';
    this.pagoService.aplicarDescuento(this.cuenta.id_matricula, this.porcentaje).subscribe({
      next: (resp) => {
        this.aplicandoDescuento = false;
        this.huboCambios = true;
        this.aplicarCuenta(resp.data);
        this.cdr.detectChanges();
        const n = resp.data.pensiones_actualizadas ?? 0;
        Swal.fire({
          toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
          title: this.porcentaje ? `Descuento de ${this.porcentaje}% aplicado a ${n} pensión(es)` : 'Descuento quitado',
        });
      },
      error: (err) => {
        this.aplicandoDescuento = false;
        const campos = erroresDeCampo(err);
        this.errorDescuento = campos['descuento'] || campos['porcentaje'] || mensajeErrorHttp(err, 'No se pudo aplicar el descuento.');
        this.cdr.detectChanges();
      },
    });
  }

  get puedeSolicitarDescuento(): boolean {
    return this.porcentajeValido && Number(this.porcentaje) > 0 && !this.descuentoSinCambios
      && this.motivoDescuento.trim().length >= 10;
  }

  solicitarDescuento(): void {
    if (!this.cuenta || this.porcentaje == null || this.aplicandoDescuento) return;
    if (!Number(this.porcentaje)) {
      this.errorDescuento = 'Indica un porcentaje mayor que cero.';
      return;
    }
    if (this.motivoDescuento.trim().length < 10) {
      this.errorDescuento = 'Explica el motivo (al menos 10 caracteres): lo leerá el administrador.';
      return;
    }
    this.aplicandoDescuento = true;
    this.errorDescuento = '';
    this.solicitudService.solicitarDescuento(this.cuenta.id_matricula, this.porcentaje, this.motivoDescuento.trim()).subscribe({
      next: (resp) => {
        this.aplicandoDescuento = false;
        this.solicitudDescuento = resp.data;
        this.motivoDescuento = '';
        this.cdr.detectChanges();
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2600,
                    title: 'Descuento solicitado: lo aprobará un administrador' });
      },
      error: (err) => {
        this.aplicandoDescuento = false;
        const campos = erroresDeCampo(err);
        this.errorDescuento = campos['descuento'] || campos['porcentaje'] || campos['solicitud'] || campos['motivo']
          || mensajeErrorHttp(err, 'No se pudo enviar la solicitud.');
        this.cdr.detectChanges();
      },
    });
  }

  // ===== Cobro suelto =====

  guardarOtro(): void {
    if (!this.cuenta || this.guardandoOtro) return;
    this.erroresOtro = {};
    if (!this.otro.descripcion.trim()) this.erroresOtro['descripcion'] = 'Indica qué se cobra (p. ej. Uniforme).';
    if (!this.otro.monto || this.otro.monto <= 0) this.erroresOtro['monto'] = 'Ingresa un monto mayor que cero.';
    if (!this.otro.fecha_pago) this.erroresOtro['fecha_pago'] = 'Indica la fecha de vencimiento.';
    if (Object.keys(this.erroresOtro).length) return;

    this.guardandoOtro = true;
    this.pagoService.crear({
      id_matricula: this.cuenta.id_matricula, tipo: 'OTRO', monto: this.otro.monto!, fecha_pago: this.otro.fecha_pago,
      descripcion: this.otro.descripcion.trim(),
    }).subscribe({
      next: (resp) => {
        this.guardandoOtro = false;
        this.agregando = false;
        this.otro.monto = null;
        this.otro.descripcion = '';
        this.aplicarPago(resp.data as PagoRespuesta);
      },
      error: (err) => {
        this.guardandoOtro = false;
        this.erroresOtro = erroresDeCampo(err);
        if (!Object.keys(this.erroresOtro).length) this.erroresOtro['general'] = mensajeErrorHttp(err, 'No se pudo agregar el cobro.');
        if (this.erroresOtro['tipo']) this.erroresOtro['general'] = this.erroresOtro['tipo'];
        this.cdr.detectChanges();
      },
    });
  }

  cerrar(): void {
    clearTimeout(this.timerResaltado);
    this.dialogRef.close(this.huboCambios ? this.cuenta : null);
  }
}
