import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';
import { CourseService } from '../../services/course';
import { MatDialog } from '@angular/material/dialog';
import { VerCursos } from '../modales/ver-cursos/ver-cursos';
import { EditarCursos } from '../modales/editar-cursos/editar-cursos';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { EliminarCursos } from '../modales/eliminar-cursos/eliminar-cursos';
import { CrearCursos } from '../modales/crear-cursos/crear-cursos';
import { AccesoService } from '../../services/acceso';

export interface Curso {
  id_curso: number;
  codigo: string;
  nombre: string;
  descripcion: string;
  horas: number;
  estado: 'ACTIVO' | 'INACTIVO';
  id_level: number;
  nivel: string;
  id_organization: number;
  organizacion: string;
  created_by: number;
  updated_by: number;
  created_at: string;
  updated_at: string;
  status: 'ACTIVO' | 'INACTIVO';
}

@Component({
  selector: 'app-lista-cursos',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatPaginatorModule
  ],
  templateUrl: './lista-cursos.html',
  styleUrl: './lista-cursos.css',
})
export class ListaCursos implements OnInit {

  constructor(
    private courseService: CourseService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    public accesoService: AccesoService,
  ) {}

  searchQuery = '';
  selectedNivel = 'Todos';
  selectedEstado = 'Todos';

  pageSize = 5;
  pageIndex = 0;
  pageSizeOptions = [5,10, 15, 20];
  niveles: string[] = [];
  estados = ['ACTIVO', 'INACTIVO'];

  cursos: Curso[] = [];

  ngOnInit(): void {
    this.obtenerCursos();
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  obtenerCursos(): void {

    this.courseService.getAll().subscribe({

      next: (response: any[]) => {

        this.cursos = response;
        this.cdr.detectChanges();
        console.log('Cursos obtenidos:', this.cursos);
        // Llena automáticamente el combo de niveles
        this.niveles = [
          ...new Set(this.cursos.map(c => c.nivel))
        ];
        // Si la página actual quedó fuera del rango, volver a la última válida
        const maxPage = Math.max(
          Math.ceil(this.cursosFiltrados.length / this.pageSize) - 1,
          0
        );

        if (this.pageIndex > maxPage) {
          this.pageIndex = maxPage;
        }
      },

      error: (err) => {
        console.error('Error al obtener cursos', err);
      }

    });

  }

  get cursosPaginados(): Curso[] {

    const inicio = this.pageIndex * this.pageSize;
    const fin = inicio + this.pageSize;

    return this.cursosFiltrados.slice(inicio, fin);

  }
  cambiarPagina(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
  }

  get totalCursos(): number {
    return this.cursos.length;
  }

  get activos(): number {
    return this.cursos.filter(c => c.estado === 'ACTIVO').length;
  }

  get inactivos(): number {
    return this.cursos.filter(c => c.estado === 'INACTIVO').length;
  }

  get cursosFiltrados(): Curso[] {

    return this.cursos.filter(c => {

      const texto =
        c.nombre.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        c.codigo.toLowerCase().includes(this.searchQuery.toLowerCase());

      const nivel =
        this.selectedNivel === 'Todos' ||
        c.nivel === this.selectedNivel;

      const estado =
        this.selectedEstado === 'Todos' ||
        c.estado === this.selectedEstado;

      return texto && nivel && estado;

    });

  }
  verCursos(curso: Curso): void {
    this.dialog.open(VerCursos, {
      width: '440px',
      data: curso,
      panelClass: 'custom-profile-modal' // Por si deseas añadir estilos globales de Material luego
    });
  }
  editarCursos(curso: Curso): void {
    const dialogRef = this.dialog.open(EditarCursos, {
      width: '600px',
      maxWidth: '95vw',
      disableClose: true,
      data: curso
    });
    dialogRef.afterClosed().subscribe((resultado: Curso | undefined) => {
      if (resultado) {

        this.cursos = this.cursos.map(c => c.id_curso === resultado.id_curso ? resultado : c);
        this.obtenerCursos();
        this.cdr.detectChanges();
        Swal.fire({
        icon: 'success',
        title: '¡Curso actualizado!',
        text: 'La información del curso se actualizó correctamente.',
        confirmButtonText: 'Aceptar',
        confirmButtonColor: '#2563eb'
      });
      }
    });
  }
  eliminarCurso(curso: Curso): void {

    const dialogRef = this.dialog.open(EliminarCursos, {
      width: '450px',
      disableClose: true,
      data: curso
    });

    dialogRef.afterClosed().subscribe(result => {

      if(result){

        this.courseService.delete(curso.id_curso).subscribe(() => {

          this.obtenerCursos();
          this.cdr.detectChanges();
          Swal.fire({
            icon: 'success',
            title: 'Curso eliminado',
            text: 'El curso fue eliminado correctamente'
          });

        });

      }

    });

  }
  crearCurso() {

    const dialogRef = this.dialog.open(CrearCursos, {

      panelClass: 'curso-dialog',
      width: '760px',
      disableClose: true

    });

    dialogRef.afterClosed().subscribe(result => {

      if(result){

        this.obtenerCursos();
        this.cdr.detectChanges();
        Swal.fire({

          icon:'success',
          title:'Curso registrado',
          text:'El curso fue creado correctamente'

        });

      }

    });

  }
}