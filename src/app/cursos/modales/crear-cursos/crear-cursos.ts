import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CourseService } from '../../../services/course';


@Component({
  selector: 'app-crear-cursos',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './crear-cursos.html',
  styleUrl: './crear-cursos.css'
})
export class CrearCursos {

  loading = false;

  curso = {
    codigo: '',
    nombre: '',
    descripcion: '',
    horas: 0,
    nivel: 'INICIAL',
    estado: 'ACTIVO'
  };

  constructor(
    private dialogRef: MatDialogRef<CrearCursos>,
    private courseService: CourseService
  ) {}

  cancelar() {
    this.dialogRef.close();
  }

  guardar() {

    this.loading = true;

    const body = {
      codigo: this.curso.codigo,
      nombre: this.curso.nombre,
      descripcion: this.curso.descripcion,
      horas: this.curso.horas,
      estado: this.curso.estado,
      level_id:
        this.curso.nivel === 'INICIAL' ? 1 :
        this.curso.nivel === 'PRIMARIA' ? 2 : 3,
      organization_id: 1,
      created_by: 1,
      updated_by: 1,
      status: this.curso.estado
    };

    this.courseService.create(body).subscribe({

      next: (response) => {

        this.loading = false;
        this.dialogRef.close(response);

      },

      error: err => {

        this.loading = false;
        console.error(err);

      }

    });

  }

}