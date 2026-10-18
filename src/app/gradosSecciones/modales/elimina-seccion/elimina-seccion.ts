import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { mensajeErrorHttp } from '../../../shared/notificar-error';

export interface EliminaSeccionData {
  id_seccion: number;
  nombre: string;
  gradoNombre: string;
  totalEstudiantes: number;
}

@Component({
  selector: 'app-elimina-seccion',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './elimina-seccion.html',
  styleUrl: './elimina-seccion.css'
})
export class EliminaSeccion {

  private academicoService = inject(AcademicoService);

  loading = false;
  errorMensaje = '';

  constructor(
    private dialogRef: MatDialogRef<EliminaSeccion>,
    @Inject(MAT_DIALOG_DATA) public data: EliminaSeccionData
  ) {}

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  confirmar(): void {
    this.loading = true;
    this.errorMensaje = '';

    this.academicoService.eliminarSeccion(this.data.id_seccion).subscribe({
      next: () => {
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = mensajeErrorHttp(err, 'No se pudo eliminar la sección. Intenta de nuevo.');
        console.error(err);
      }
    });
  }
}
