import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PagoService } from '../../../services/pago';
import { mensajeErrorHttp } from '../../../shared/notificar-error';

export interface RegistrarPagoData {
  idPago: number;
  alumno: string;
  monto: number | null;
}

@Component({
  selector: 'app-registrar-pago',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './registrar-pago.html',
  styleUrl: './registrar-pago.css'
})
export class RegistrarPago {

  guardando = false;
  errorMensaje = '';

  form = {
    fecha_pago: new Date().toLocaleDateString('sv-SE'),
    codigo_voucher: '',
    codigo_validacion: '',
    archivo_pdf: ''
  };

  constructor(
    public dialogRef: MatDialogRef<RegistrarPago>,
    private pagoService: PagoService,
    @Inject(MAT_DIALOG_DATA) public data: RegistrarPagoData
  ) {}

  cancelar(): void {
    if (this.guardando) return;
    this.dialogRef.close(false);
  }

  confirmar(): void {
    this.guardando = true;
    this.errorMensaje = '';

    this.pagoService.registrarPago(this.data.idPago, {
      fecha_pago: this.form.fecha_pago,
      codigo_voucher: this.form.codigo_voucher || undefined,
      codigo_validacion: this.form.codigo_validacion || undefined,
      archivo_pdf: this.form.archivo_pdf || undefined
    }).subscribe({
      next: () => {
        this.guardando = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando = false;
        this.errorMensaje = mensajeErrorHttp(err, 'No se pudo registrar el pago. Intenta de nuevo.');
        console.error(err);
      }
    });
  }
}
