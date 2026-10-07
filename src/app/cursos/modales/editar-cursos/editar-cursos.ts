import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CourseService } from '../../../services/course';
import { AcademicoService } from '../../../services/academico';
import { CatalogoNivel } from '../../../models/academico.model';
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
export class EditarCursos implements OnInit {

  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  curso: any;
  loading = false;

  // Cargado desde /academic/levels/
  cargandoNiveles = true;
  niveles: CatalogoNivel[] = [];

  constructor(
    public dialogRef: MatDialogRef<EditarCursos>,
    private courseService: CourseService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ){
    this.curso = {...data};
  }

  ngOnInit(): void {
    this.academicoService.getNiveles().subscribe({
      next: (niveles) => {
        this.niveles = niveles;
        this.cargandoNiveles = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el catálogo de niveles', err);
        this.cargandoNiveles = false;
        this.cdr.detectChanges();
      }
    });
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