import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import Swal from 'sweetalert2';

import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorCarga } from '../../shared/notificar-error';

import { AcademicoService } from '../../services/academico';
import { PagoService } from '../../services/pago';
import { PagoRealtimeService } from '../../services/pago-realtime';
import { AccesoService } from '../../services/acceso';
import { CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../models/academico.model';
import { EstadoConexion } from '../../models/asistencia.model';
import { CuentaAlumno, CuentaDetalle, SituacionCuenta } from '../../models/pago.model';
import { nombreDeCobro } from '../cuenta-local';
import { EstadoCuenta, EstadoCuentaData } from '../modales/estado-cuenta/estado-cuenta';
import { GenerarCobros } from '../modales/generar-cobros/generar-cobros';

type Vista = 'todos' | 'CON_DEUDA' | 'AL_DIA';

/**
 * Pagos por alumno: los cobros (matrícula y pensiones) se generan solos al matricular según el
 * plan de costos, así que aquí se trabaja sobre el estado de cuenta de cada alumno del período:
 * quién debe, cuánto, qué vence después, y desde su cuenta se cobra, anula o aplica el descuento.
 */
@Component({
  selector: 'app-lista-pagos',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, MatTooltipModule, Paginador, EstadoGrilla],
  templateUrl: './lista-pagos.html',
  styleUrl: './lista-pagos.css',
})
export class ListaPagos implements OnInit {
  private academicoService = inject(AcademicoService);
  private pagoService = inject(PagoService);
  private realtime = inject(PagoRealtimeService);
  /** «Cobro por grupo» es solo del ADMIN; Contabilidad consulta y registra pagos. */
  readonly acceso = inject(AccesoService);
  private dialog = inject(MatDialog);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  pag = new Paginacion(25);

  readonly vistas: { value: Vista; label: string; icono: string }[] = [
    { value: 'CON_DEUDA', label: 'Con deuda', icono: 'error' },
    { value: 'AL_DIA', label: 'Al día', icono: 'check_circle' },
    { value: 'todos', label: 'Todos', icono: 'groups' },
  ];
  vista: Vista = 'CON_DEUDA';

  // Catálogo
  periodos: CatalogoPeriodo[] = [];
  niveles: CatalogoNivel[] = [];
  private grados: CatalogoGrado[] = [];
  private secciones: CatalogoSeccion[] = [];

  // Filtros: el período se consulta al backend; nivel/grado/sección/búsqueda filtran lo cargado.
  idPeriodo: number | null = null;
  idNivel: number | null = null;
  idGrado: number | null = null;
  idSeccion: number | null = null;
  busqueda = '';

  cuentas: CuentaAlumno[] = [];
  cargando = true;
  error = '';

  estadoConexion: EstadoConexion = 'desconectado';
  private recargaPendiente?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.cargarCatalogo();
    this.iniciarTiempoReal();
  }

  // ===== Carga =====

  cargarCatalogo(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    forkJoin({
      periodos: this.academicoService.getPeriodos(),
      niveles: this.academicoService.getNiveles(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
    }).subscribe({
      next: ({ periodos, niveles, grados, secciones }) => {
        this.periodos = periodos ?? [];
        this.niveles = niveles ?? [];
        this.grados = grados ?? [];
        this.secciones = secciones ?? [];
        this.idPeriodo = this.academicoService.periodoActual(this.periodos)?.id ?? this.periodos[0]?.id ?? null;
        this.cargarCuentas();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudo cargar el catálogo académico.');
        this.cdr.detectChanges();
      },
    });
  }

  /** silencioso: recarga por un cambio en vivo, sin tapar la grilla con el indicador de carga. */
  cargarCuentas(silencioso = false): void {
    if (this.idPeriodo == null) {
      this.cargando = false;
      this.cuentas = [];
      this.cdr.detectChanges();
      return;
    }
    if (!silencioso) {
      this.cargando = true;
      this.error = '';
      this.cdr.markForCheck();
    }
    this.pagoService.cuentas({ id_periodo: this.idPeriodo }).subscribe({
      next: (resp) => {
        this.cuentas = resp.data ?? [];
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        if (!silencioso) this.error = notificarErrorCarga(err, 'No se pudo cargar el estado de cuenta de los alumnos.');
        this.cdr.detectChanges();
      },
    });
  }

  reintentar(): void {
    if (this.periodos.length) this.cargarCuentas();
    else this.cargarCatalogo();
  }

  // ===== Tiempo real: otro dispositivo registró o cambió un cobro =====

  private iniciarTiempoReal(): void {
    this.destroyRef.onDestroy(() => clearTimeout(this.recargaPendiente));
    this.realtime.estado$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(estado => {
      this.estadoConexion = estado;
      this.cdr.markForCheck();
    });
    // Los cambios llegan en ráfagas (un descuento actualiza varias pensiones): se recarga una vez.
    this.realtime.cambios$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      clearTimeout(this.recargaPendiente);
      this.recargaPendiente = setTimeout(() => this.cargarCuentas(true), 600);
    });
  }

  get etiquetaConexion(): string {
    switch (this.estadoConexion) {
      case 'conectado': return 'En vivo';
      case 'conectando': return 'Conectando...';
      default: return 'Sin conexión en vivo';
    }
  }

  // ===== Filtros =====

  get gradosDelNivel(): CatalogoGrado[] {
    return this.idNivel ? this.grados.filter(g => g.id_level === this.idNivel) : [];
  }

  get seccionesDelGrado(): CatalogoSeccion[] {
    return this.idGrado ? this.secciones.filter(s => s.id_grado === this.idGrado) : [];
  }

  cambiarPeriodo(): void {
    this.pag.reiniciar();
    this.cargarCuentas();
  }

  cambiarNivel(): void {
    this.idGrado = null;
    this.idSeccion = null;
    this.pag.reiniciar();
  }

  cambiarGrado(): void {
    this.idSeccion = null;
    this.pag.reiniciar();
  }

  cambiarVista(vista: Vista): void {
    this.vista = vista;
    this.pag.reiniciar();
  }

  get hayFiltros(): boolean {
    return !!(this.idNivel || this.busqueda.trim());
  }

  limpiarFiltros(): void {
    this.idNivel = this.idGrado = this.idSeccion = null;
    this.busqueda = '';
    this.pag.reiniciar();
  }

  /** Cuentas que pasan nivel/grado/sección/búsqueda (antes de la pestaña): base de los KPIs. */
  get cuentasFiltradas(): CuentaAlumno[] {
    const texto = this.busqueda.trim().toLowerCase();
    const gradosNivel = this.idNivel ? new Set(this.gradosDelNivel.map(g => g.id)) : null;
    return this.cuentas.filter(c => {
      if (gradosNivel && !gradosNivel.has(c.id_grado)) return false;
      if (this.idGrado && c.id_grado !== this.idGrado) return false;
      if (this.idSeccion && c.id_seccion !== this.idSeccion) return false;
      if (texto && !`${c.apellidos ?? ''} ${c.nombres ?? ''} ${c.codigo ?? ''}`.toLowerCase().includes(texto)) return false;
      return true;
    });
  }

  get cuentasVisibles(): CuentaAlumno[] {
    const base = this.cuentasFiltradas;
    if (this.vista === 'todos') return base;
    if (this.vista === 'AL_DIA') return base.filter(c => c.situacion === 'AL_DIA');
    return base.filter(c => c.situacion === 'CON_DEUDA')
      .sort((a, b) => b.vencido - a.vencido); // los que más deben, primero
  }

  totalVista(vista: Vista): number {
    return vista === 'todos'
      ? this.cuentasFiltradas.length
      : this.cuentasFiltradas.filter(c => c.situacion === vista).length;
  }

  // ===== KPIs =====

  private suma(campo: 'pagado' | 'pendiente' | 'vencido' | 'total'): number {
    return Math.round(this.cuentasFiltradas.reduce((acc, c) => acc + Number(c[campo] || 0), 0) * 100) / 100;
  }

  get recaudado(): number { return this.suma('pagado'); }
  get porCobrar(): number { return this.suma('pendiente'); }
  get vencido(): number { return this.suma('vencido'); }
  get alumnosConDeuda(): number { return this.totalVista('CON_DEUDA'); }

  /** % recaudado del total del período (con los filtros aplicados). */
  get avanceRecaudacion(): number {
    const total = this.suma('total');
    return total ? Math.round((this.recaudado / total) * 100) : 0;
  }

  // ===== Presentación de cada fila =====

  nombre(c: CuentaAlumno): string {
    return [c.apellidos, c.nombres].filter(Boolean).join(', ') || 'Alumno sin nombre';
  }

  gradoSeccion(c: CuentaAlumno): string {
    const grado = this.grados.find(g => g.id === c.id_grado)?.nombre;
    const seccion = this.secciones.find(s => s.id === c.id_seccion)?.nombre;
    return grado ? (seccion ? `${grado} "${seccion}"` : grado) : '—';
  }

  avance(c: CuentaAlumno): number {
    return c.total ? Math.round((c.pagado / c.total) * 100) : 0;
  }

  proximoTexto(c: CuentaAlumno): string {
    const p = c.proximo;
    if (!p) return c.situacion === 'SIN_COBROS' ? 'Sin cobros' : 'Nada pendiente';
    return nombreDeCobro({ tipo: p.tipo, descripcion: p.descripcion, fecha_vencimiento: p.fecha_pago });
  }

  etiquetaSituacion(s: SituacionCuenta): string {
    return { CON_DEUDA: 'Con deuda', AL_DIA: 'Al día', SIN_COBROS: 'Sin cobros' }[s];
  }

  // ===== Acciones =====

  verCuenta(c: CuentaAlumno): void {
    this.abrirCuenta(c.id_matricula, this.gradoSeccion(c));
  }

  /** Estado de cuenta de una matrícula; desde él se puede abrir el de un hermano (y así sucesivamente). */
  private abrirCuenta(idMatricula: number, gradoSeccion: string): void {
    this.dialog.open<EstadoCuenta, EstadoCuentaData, CuentaDetalle | null>(EstadoCuenta, {
      width: '760px',
      maxWidth: '95vw',
      data: {
        idMatricula,
        gradoSeccion,
        verHermano: (id, gs) => this.abrirCuenta(id, gs),
      },
    }).afterClosed().subscribe(cuenta => {
      if (cuenta) this.actualizarFila(cuenta);
    });
  }

  textoHermanos(c: CuentaAlumno): string {
    return 'Hermanos: ' + (c.hermanos ?? []).map(h => h.grado_seccion ? `${h.nombre} (${h.grado_seccion})` : h.nombre).join('; ');
  }

  /** La fila del alumno toma los totales que ya calculó su estado de cuenta: sin volver a pedir la lista. */
  private actualizarFila(cuenta: CuentaDetalle): void {
    const { cobros, plan, pensiones_actualizadas, ...resumen } = cuenta;
    this.cuentas = this.cuentas.map(c => (c.id_matricula === cuenta.id_matricula ? { ...c, ...resumen } : c));
    this.cdr.detectChanges();
  }

  /** Cobro igual para todo un grado/sección (útil para un concepto "Otro" o un nivel sin plan). */
  abrirCobrosPorGrupo(): void {
    this.dialog.open(GenerarCobros, { width: '560px', maxWidth: '95vw', disableClose: true })
      .afterClosed().subscribe((creados: number | false | undefined) => {
        if (creados === false || creados === undefined) return;
        Swal.fire({
          icon: 'success',
          title: 'Cobros generados',
          text: creados > 0 ? `Se generaron ${creados} cobro(s) nuevo(s).` : 'Todos los alumnos de ese grupo ya tenían ese cobro.',
          timer: 2400,
          showConfirmButton: false,
        });
        this.cargarCuentas(true);
      });
  }
}
