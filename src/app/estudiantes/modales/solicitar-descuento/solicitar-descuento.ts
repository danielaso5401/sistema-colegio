import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import Swal from 'sweetalert2';

import { SolicitudService } from '../../../services/solicitud';
import { ContextoDescuento } from '../../../models/solicitud.model';
import { erroresDeCampo, mensajeErrorHttp, notificarErrorAccion } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

export interface SolicitarDescuentoData {
  idEstudiante: number;
  nombre: string;
}

const MOTIVO_MINIMO = 10;

/**
 * Un usuario no administrador pide un descuento especial para un alumno, dentro del rango del
 * plan de costos de su nivel. Lo aprueba (y se aplica) un ADMIN en Solicitudes.
 */
@Component({
  selector: 'app-solicitar-descuento',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './solicitar-descuento.html',
  styleUrl: './solicitar-descuento.css',
})
export class SolicitarDescuento implements OnInit {
  private dialogRef = inject(MatDialogRef<SolicitarDescuento>);
  readonly data = inject<SolicitarDescuentoData>(MAT_DIALOG_DATA);
  private solicitudService = inject(SolicitudService);
  private cdr = inject(ChangeDetectorRef);

  readonly MOTIVO_MINIMO = MOTIVO_MINIMO;
  contexto: ContextoDescuento | null = null;
  cargando = true;
  error = '';

  porcentaje: number | null = null;
  motivo = '';
  enviando = false;
  errores: Record<string, string> = {};

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    this.solicitudService.contextoDescuento(this.data.idEstudiante).subscribe({
      next: (resp) => {
        this.contexto = resp.data;
        this.porcentaje = resp.data.plan?.descuento_minimo || null;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        // P. ej. "El alumno no tiene una matrícula activa": se explica en el modal, sin aviso extra.
        this.cargando = false;
        this.error = mensajeErrorHttp(err, 'No se pudo obtener el plan de costos del alumno.');
        this.cdr.detectChanges();
      },
    });
  }

  /** Se puede pedir: tiene plan, pensiones pendientes y ningún pedido en curso. */
  get puedePedir(): boolean {
    const c = this.contexto;
    return !!c?.plan && c.pensiones_pendientes > 0 && !c.solicitud_pendiente;
  }

  get porcentajeValido(): boolean {
    const plan = this.contexto?.plan;
    const pct = this.porcentaje;
    return !!plan && pct != null && pct > 0 && pct >= plan.descuento_minimo && pct <= plan.descuento_maximo;
  }

  get pensionConDescuento(): number | null {
    const plan = this.contexto?.plan;
    if (!plan || !this.porcentajeValido) return null;
    return Math.round(plan.monto_pension * (100 - this.porcentaje!)) / 100;
  }

  get motivoValido(): boolean {
    return this.motivo.trim().length >= MOTIVO_MINIMO;
  }

  enviar(): void {
    if (!this.contexto || !this.puedePedir || this.enviando) return;
    this.errores = {};
    if (!this.porcentajeValido) this.errores['porcentaje'] = 'El porcentaje debe estar dentro del rango del plan.';
    if (!this.motivoValido) this.errores['motivo'] = `Explica el motivo (al menos ${MOTIVO_MINIMO} caracteres).`;
    if (Object.keys(this.errores).length) return;

    this.enviando = true;
    this.solicitudService.solicitarDescuento(this.contexto.id_matricula, this.porcentaje!, this.motivo.trim()).subscribe({
      next: () => {
        this.enviando = false;
        this.dialogRef.close(true);
        Swal.fire({ icon: 'success', title: 'Solicitud enviada', text: 'Un administrador revisará el descuento.', timer: 2400, showConfirmButton: false });
      },
      error: (err) => {
        this.enviando = false;
        const campos = erroresDeCampo(err);
        this.errores = {
          porcentaje: campos['porcentaje'] || campos['descuento'] || '',
          motivo: campos['motivo'] || '',
          general: campos['solicitud'] || campos['id_matricula'] || (Object.keys(campos).length ? '' : mensajeErrorHttp(err, 'No se pudo enviar la solicitud.')),
        };
        this.cdr.detectChanges();
      },
    });
  }

  cancelarPendiente(): void {
    const pendiente = this.contexto?.solicitud_pendiente;
    if (!pendiente || this.enviando) return;
    this.enviando = true;
    this.solicitudService.cancelar(pendiente.id_solicitud).subscribe({
      next: () => {
        this.enviando = false;
        this.cargar();
      },
      error: (err) => {
        this.enviando = false;
        this.cdr.detectChanges();
        notificarErrorAccion(err, 'No se pudo cancelar el pedido');
      },
    });
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }
}
