import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable } from 'rxjs';

import { AcademicoService } from '../../../services/academico';
import { mensajeErrorHttp } from '../../../shared/notificar-error';

export interface ConfirmarEliminacionData {
  tipo: 'grado' | 'seccion';
  id: number;
  /** Lo que se elimina, tal como lo lee el usuario: "3°" o "3° «A»". */
  nombre: string;
  /** Advertencia adicional (secciones del grado, alumnos matriculados...). */
  advertencia?: string;
}

@Component({
  selector: 'app-confirmar-eliminacion',
  standalone: true,
  imports: [MatIconModule, MatProgressSpinnerModule],
  templateUrl: './confirmar-eliminacion.html',
  styleUrl: '../modal.css'
})
export class ConfirmarEliminacion {

  private academicoService = inject(AcademicoService);
  private dialogRef = inject(MatDialogRef<ConfirmarEliminacion>);
  private cdr = inject(ChangeDetectorRef);
  data: ConfirmarEliminacionData = inject(MAT_DIALOG_DATA);

  readonly etiqueta = this.data.tipo === 'grado' ? 'el grado' : 'la sección';
  eliminando = false;
  errorMensaje = '';

  cancelar(): void {
    if (!this.eliminando) this.dialogRef.close(false);
  }

  confirmar(): void {
    this.eliminando = true;
    this.errorMensaje = '';
    const peticion: Observable<unknown> = this.data.tipo === 'grado'
      ? this.academicoService.eliminarGrado(this.data.id)
      : this.academicoService.eliminarSeccion(this.data.id);
    peticion.subscribe({
      next: () => this.dialogRef.close(true),
      error: (err) => {
        this.eliminando = false;
        this.errorMensaje = mensajeErrorHttp(err, `No se pudo eliminar ${this.etiqueta}. Intenta de nuevo.`);
        this.cdr.markForCheck();
      }
    });
  }
}
