import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

export interface QrEstudianteData {
  codigo: string;
  nombre: string;
}

@Component({
  selector: 'app-qr-estudiante',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './qr-estudiante.html',
  styleUrl: './qr-estudiante.css'
})
export class QrEstudiante {

  readonly qrUrl: string;
  readonly qrDescargaUrl: string;

  constructor(
    public dialogRef: MatDialogRef<QrEstudiante>,
    @Inject(MAT_DIALOG_DATA) public data: QrEstudianteData
  ) {
    const codigo = encodeURIComponent(data.codigo);
    this.qrUrl = `https://quickchart.io/qr?text=${codigo}&size=360&margin=1`;
    this.qrDescargaUrl = `https://quickchart.io/qr?text=${codigo}&size=600&margin=1`;
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
