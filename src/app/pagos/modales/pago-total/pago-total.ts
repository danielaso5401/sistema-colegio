import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PagoService } from '../../../services/pago';
import { CobroCuenta, CuentaDetalle } from '../../../models/pago.model';
import { erroresDeCampo, mensajeErrorHttp } from '../../../shared/notificar-error';
import { hoyISO } from '../../cuenta-local';

export interface PagoTotalData {
  cuenta: CuentaDetalle;
  nombre: string;
  /** "Pensión de marzo 2026"... (lo arma el estado de cuenta). */
  concepto: (c: CobroCuenta) => string;
}

/**
 * Pago total: varios cobros pendientes del alumno de una vez, con un solo comprobante (el año
 * completo, o solo lo vencido). Todo o nada. Cierra con la cuenta que devolvió el servidor.
 */
@Component({
  selector: 'app-pago-total',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './pago-total.html',
  styleUrl: './pago-total.css',
})
export class PagoTotal {
  private dialogRef = inject(MatDialogRef<PagoTotal>);
  readonly data = inject<PagoTotalData>(MAT_DIALOG_DATA);
  private pagoService = inject(PagoService);
  private cdr = inject(ChangeDetectorRef);

  readonly pendientes: CobroCuenta[] = this.data.cuenta.cobros.filter(c => c.estado === 'PENDIENTE');
  /** Por defecto, todo lo pendiente. */
  seleccion = new Set<number>(this.pendientes.map(c => c.id_pago));

  form = { fecha_pago: hoyISO(), codigo_voucher: '', codigo_validacion: '', archivo_pdf: '' };
  guardando = false;
  errorMensaje = '';

  get hayVencidos(): boolean {
    return this.pendientes.some(c => c.vencido);
  }

  get seleccionados(): CobroCuenta[] {
    return this.pendientes.filter(c => this.seleccion.has(c.id_pago));
  }

  get total(): number {
    return this.seleccionados.reduce((acc, c) => acc + Math.round(Number(c.monto ?? 0) * 100), 0) / 100;
  }

  get todos(): boolean {
    return this.seleccion.size === this.pendientes.length;
  }

  alternar(c: CobroCuenta): void {
    if (this.seleccion.has(c.id_pago)) this.seleccion.delete(c.id_pago);
    else this.seleccion.add(c.id_pago);
  }

  elegirTodo(): void {
    this.seleccion = new Set(this.pendientes.map(c => c.id_pago));
  }

  elegirVencidos(): void {
    this.seleccion = new Set(this.pendientes.filter(c => c.vencido).map(c => c.id_pago));
  }

  confirmar(): void {
    if (this.guardando || this.seleccion.size === 0) return;
    this.guardando = true;
    this.errorMensaje = '';
    this.pagoService.pagoTotal(this.data.cuenta.id_matricula, {
      // Si se paga todo no se mandan ids: el servidor toma todos los pendientes que tenga.
      ids_pago: this.todos ? undefined : [...this.seleccion],
      fecha_pago: this.form.fecha_pago || undefined,
      codigo_voucher: this.form.codigo_voucher || undefined,
      codigo_validacion: this.form.codigo_validacion || undefined,
      archivo_pdf: this.form.archivo_pdf || undefined,
    }).subscribe({
      next: (resp) => {
        this.guardando = false;
        this.dialogRef.close(resp.data);
      },
      error: (err) => {
        this.guardando = false;
        const campos = erroresDeCampo(err);
        this.errorMensaje = campos['ids_pago'] || campos['codigo_voucher'] || campos['codigo_validacion']
          || mensajeErrorHttp(err, 'No se pudo registrar el pago. Intenta de nuevo.');
        this.cdr.markForCheck();
      },
    });
  }

  cancelar(): void {
    if (!this.guardando) this.dialogRef.close(null);
  }
}
