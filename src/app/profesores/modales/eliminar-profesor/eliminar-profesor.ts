
import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { ProfesoresService } from '../../../services/profesores';
import { notificarErrorAccion } from '../../../shared/notificar-error';
@Component({
  selector: 'app-eliminar-profesor',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule
  ],
  templateUrl: './eliminar-profesor.html',
  styleUrl: './eliminar-profesor.css'
})
export class EliminarProfesor {

  constructor(
    public dialogRef: MatDialogRef<EliminarProfesor>,
    @Inject(MAT_DIALOG_DATA) public profesor: any,
    private ProfesoresService: ProfesoresService
  ) {}

  cancelar(): void {
    this.dialogRef.close();
  }

  confirmar(): void {
    this.ProfesoresService.eliminarProfesor(this.profesor.id_docente).subscribe({
      next: () => {
        this.dialogRef.close(true);
      },
      error: (err) => {
        // El diálogo queda abierto para reintentar o cancelar.
        notificarErrorAccion(err, 'No se pudo eliminar el profesor');
      }
    });
  }

}