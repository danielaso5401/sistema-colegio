import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CourseService } from '../../../services/course';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
@Component({
  selector: 'app-editar-curso',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './editar-cursos.html',
  styleUrl: './editar-cursos.css'
})
export class EditarCursos {

  curso: any;
  loading = false;

  constructor(
    public dialogRef: MatDialogRef<EditarCursos>,
    private courseService: CourseService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ){
    this.curso = {...data};
  }

  guardar(): void {
    this.loading = true;
    
    const updatedCurso = {
      codigo: this.curso.codigo,
      nombre: this.curso.nombre,
      descripcion: this.curso.descripcion,
      horas: this.curso.horas,
      estado: this.curso.estado,
      level_id: this.curso.id_level,
      organization_id: this.curso.id_organization,
      created_by: this.curso.created_by,
      updated_by: 1, // reemplazar por el usuario logueado
      status: this.curso.status
    };

    console.log('Curso a actualizar:', updatedCurso);

    this.courseService.update(this.curso.id_curso, updatedCurso).subscribe({

      next: (response) => {
        this.loading = false;
        this.curso.id_curso = response.id_curso;
        this.dialogRef.close(this.curso);
      },
      error: (err) => {
        this.loading = false;
        console.error('Error al actualizar curso', err);
      }

    });

  }

  cancelar(){

    this.dialogRef.close();

  }

}