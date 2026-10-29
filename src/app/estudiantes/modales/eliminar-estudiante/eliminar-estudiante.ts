import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { StudentService } from '../../../services/student';
import { mensajeErrorHttp } from '../../../shared/notificar-error';

export interface EliminarEstudianteData {
  id: number;
  nombre: string;
  codigo: string;
}

/** Resultado de DELETE /students/{id}/: BORRADO (sin historial, se quitó de la base) o BAJA
 * (tenía matrículas, pagos, asistencias o notas: se conservan y el alumno deja de aparecer). */
export interface ResultadoEliminacion {
  modo: 'BORRADO' | 'BAJA';
  matriculas_retiradas: number;
  cobros_anulados: number;
  mensaje: string;
}

@Component({
  selector: 'app-eliminar-estudiante',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './eliminar-estudiante.html',
  styleUrl: './eliminar-estudiante.css'
})
export class EliminarEstudiante {
  private studentService = inject(StudentService);
  private cdr = inject(ChangeDetectorRef);
  dialogRef = inject(MatDialogRef<EliminarEstudiante>);
  data: EliminarEstudianteData = inject(MAT_DIALOG_DATA);

  eliminando = false;
  errorMensaje = '';

  /** Elimina en el backend; el modal se cierra con el resultado solo si salió bien. */
  confirmar(): void {
    if (this.eliminando) return;
    this.eliminando = true;
    this.errorMensaje = '';
    this.studentService.delete(this.data.id).subscribe({
      next: (resp) => {
        const resultado: ResultadoEliminacion = resp?.data ?? { modo: 'BORRADO', matriculas_retiradas: 0, cobros_anulados: 0,
                                                                mensaje: resp?.message ?? 'Estudiante eliminado correctamente.' };
        this.dialogRef.close(resultado);
      },
      error: (err) => {
        this.eliminando = false;
        this.errorMensaje = err?.error?.error ?? mensajeErrorHttp(err, 'No se pudo eliminar al estudiante. Intenta de nuevo.');
        this.cdr.markForCheck();
      }
    });
  }

  cancelar(): void {
    if (!this.eliminando) this.dialogRef.close(null);
  }
}
