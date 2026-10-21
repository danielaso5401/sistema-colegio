import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CourseService } from '../../../services/course';
import { AcademicoService } from '../../../services/academico';
import { CatalogoNivel } from '../../../models/academico.model';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { notificarErrorAccion, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';
@Component({
  selector: 'app-editar-curso',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatProgressSpinnerModule,
    EstadoFormulario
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
  errorNiveles = '';
  niveles: CatalogoNivel[] = [];

  constructor(
    public dialogRef: MatDialogRef<EditarCursos>,
    private courseService: CourseService,
    @Inject(MAT_DIALOG_DATA) public data: any
  ){
    this.curso = {...data};
  }

  ngOnInit(): void {
    this.cargarNiveles();
  }

  /** Sin el catálogo de niveles el campo Nivel queda incompleto: no se permite guardar. */
  get datosListos(): boolean {
    return !this.cargandoNiveles && !this.errorNiveles;
  }

  cargarNiveles(): void {
    this.cargandoNiveles = true;
    this.errorNiveles = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    this.academicoService.getNiveles().subscribe({
      next: (niveles) => {
        this.niveles = niveles;
        this.cargandoNiveles = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoNiveles = false;
        this.errorNiveles = notificarErrorCarga(err, 'No se pudo cargar el catálogo de niveles.');
        this.cdr.detectChanges();
      }
    });
  }

  guardar(): void {
    if (!this.datosListos) return;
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
        notificarErrorAccion(err, 'No se pudo actualizar el curso');
        this.cdr.detectChanges();
      }

    });

  }

  cancelar(){

    this.dialogRef.close();

  }

}