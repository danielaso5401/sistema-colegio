import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { ProfesoresService } from '../../../services/profesores';
import { Profesor } from '../../../models/profesor.model';

export interface CreaSeccionData {
  id_grado: number;
  gradoNombre: string;
}

@Component({
  selector: 'app-crea-seccion',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule],
  templateUrl: './crea-seccion.html',
  styleUrl: './crea-seccion.css'
})
export class CreaSeccion implements OnInit {

  private academicoService = inject(AcademicoService);
  private profesoresService = inject(ProfesoresService);
  private cdr = inject(ChangeDetectorRef);

  loading = false;
  errorMensaje = '';

  cargandoProfesores = true;
  profesores: Profesor[] = [];

  seccion = {
    nombre: '',
    capacidad: 30,
    id_tutor: null as number | null
  };

  constructor(
    private dialogRef: MatDialogRef<CreaSeccion>,
    @Inject(MAT_DIALOG_DATA) public data: CreaSeccionData
  ) {}

  ngOnInit(): void {
    this.profesoresService.getProfesores().subscribe({
      next: (profesores) => {
        this.profesores = profesores;
        this.cargandoProfesores = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el catálogo de profesores', err);
        this.cargandoProfesores = false;
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.validarFormulario()) return;

    this.loading = true;
    this.errorMensaje = '';

    this.academicoService.crearSeccion({
      id_grado: this.data.id_grado,
      nombre: this.seccion.nombre.trim(),
      capacidad: this.seccion.capacidad,
      id_tutor: this.seccion.id_tutor
    }).subscribe({
      next: () => {
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = err?.error?.message || 'Ocurrió un error al crear la sección. Intenta de nuevo.';
        console.error(err);
      }
    });
  }

  private validarFormulario(): boolean {
    if (!this.seccion.nombre.trim()) {
      this.errorMensaje = 'El nombre de la sección es obligatorio.';
      return false;
    }
    if (!this.seccion.capacidad || this.seccion.capacidad < 1) {
      this.errorMensaje = 'La capacidad debe ser un número mayor a 0.';
      return false;
    }

    this.errorMensaje = '';
    return true;
  }
}
