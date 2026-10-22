import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

import { PagoService } from '../../../services/pago';
import { DetallePago as Detalle } from '../../../models/pago.model';
import { mensajeErrorHttp } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';
import { nombreDeCobro } from '../../cuenta-local';

export interface DetallePagoData {
  idPago: number;
}

/** Detalle de un cobro: concepto, fechas, comprobante, quién lo registró y qué más pagó ese comprobante. */
@Component({
  selector: 'app-detalle-pago',
  standalone: true,
  imports: [CommonModule, MatIconModule, EstadoFormulario],
  templateUrl: './detalle-pago.html',
  styleUrl: './detalle-pago.css',
})
export class DetallePago implements OnInit {
  private dialogRef = inject(MatDialogRef<DetallePago>);
  readonly data = inject<DetallePagoData>(MAT_DIALOG_DATA);
  private pagoService = inject(PagoService);
  private cdr = inject(ChangeDetectorRef);

  readonly nombreDeCobro = nombreDeCobro;
  detalle: Detalle | null = null;
  cargando = true;
  error = '';

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    this.pagoService.detalle(this.data.idPago).subscribe({
      next: (resp) => {
        this.detalle = resp.data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = mensajeErrorHttp(err, 'No se pudo cargar el detalle del pago.');
        this.cdr.detectChanges();
      },
    });
  }

  get etiquetaEstado(): string {
    return { PENDIENTE: 'Pendiente', PAGADO: 'Pagado', ANULADO: 'Anulado' }[this.detalle?.estado ?? 'PENDIENTE'];
  }

  /** Solo enlaces web: no se abre cualquier texto guardado como "enlace". */
  get enlaceComprobante(): string | null {
    const url = this.detalle?.comprobante?.archivo_pdf ?? '';
    return /^https?:\/\//i.test(url) ? url : null;
  }

  get totalComprobante(): number {
    const d = this.detalle;
    if (!d) return 0;
    const otros = d.mismo_comprobante.reduce((acc, c) => acc + Math.round(Number(c.monto) * 100), 0);
    return (otros + Math.round(Number(d.monto ?? 0) * 100)) / 100;
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
