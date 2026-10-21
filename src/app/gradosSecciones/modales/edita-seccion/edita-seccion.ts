import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { ProfesoresService } from '../../../services/profesores';
import { Profesor } from '../../../models/profesor.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

export interface EditaSeccionData {
  id_seccion: number;
  nombre: string;
  capacidad: number;
  id_tutor: number | null;
  gradoNombre: string;
}

@Component({
  selector: 'app-edita-seccion',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './edita-seccion.html',
  styleUrl: './edita-seccion.css'
})
export class EditaSeccion implements OnInit {

  private academicoService = inject(AcademicoService);
  private profesoresService = inject(ProfesoresService);
  private cdr = inject(ChangeDetectorRef);

  loading = false;
  errorMensaje = '';

  cargandoProfesores = true;
  errorProfesores = '';

  /** Sin la lista de profesores para el tutor el formulario queda incompleto: no se permite guardar. */
  get datosListos(): boolean {
    return !this.cargandoProfesores && !this.errorProfesores;
  }
  profesores: Profesor[] = [];

  seccion = {
    nombre: '',
    capacidad: 30,
    id_tutor: null as number | null
  };

  constructor(
    private dialogRef: MatDialogRef<EditaSeccion>,
    @Inject(MAT_DIALOG_DATA) public data: EditaSeccionData
  ) {}

  ngOnInit(): void {
    this.seccion = {
      nombre: this.data.nombre,
      capacidad: this.data.capacidad,
      id_tutor: this.data.id_tutor
    };

    this.cargarProfesores();
  }

  cargarProfesores(): void {
    this.cargandoProfesores = true;
    this.errorProfesores = '';
    this.errorMensaje = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    this.profesoresService.getProfesores().subscribe({
      next: (profesores) => {
        this.profesores = profesores;
        this.cargandoProfesores = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoProfesores = false;
        this.errorProfesores = notificarErrorCarga(err, 'No se pudo cargar la lista de profesores para el tutor.');
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos || !this.validarFormulario()) return;

    this.loading = true;
    this.errorMensaje = '';

    this.academicoService.actualizarSeccion(this.data.id_seccion, {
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
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al actualizar la sección. Intenta de nuevo.');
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
