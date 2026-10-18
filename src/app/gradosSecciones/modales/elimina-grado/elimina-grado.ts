import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { mensajeErrorHttp } from '../../../shared/notificar-error';

export interface EliminaGradoData {
  id_grado: number;
  nombre: string;
  totalSecciones: number;
}

@Component({
  selector: 'app-elimina-grado',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './elimina-grado.html',
  styleUrl: './elimina-grado.css'
})
export class EliminaGrado {

  private academicoService = inject(AcademicoService);

  loading = false;
  errorMensaje = '';

  constructor(
    private dialogRef: MatDialogRef<EliminaGrado>,
    @Inject(MAT_DIALOG_DATA) public data: EliminaGradoData
  ) {}

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  confirmar(): void {
    this.loading = true;
    this.errorMensaje = '';

    this.academicoService.eliminarGrado(this.data.id_grado).subscribe({
      next: () => {
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = mensajeErrorHttp(err, 'No se pudo eliminar el grado. Intenta de nuevo.');
        console.error(err);
      }
    });
  }
}
