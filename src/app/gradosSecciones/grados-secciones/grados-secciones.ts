import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { AcademicoService } from '../../services/academico';
import { EnrollmentService } from '../../services/enrollment';
import { ProfesoresService } from '../../services/profesores';
import { CrearGrado } from '../modales/crear-grado/crear-grado';
import { EditaGrado } from '../modales/edita-grado/edita-grado';
import { EliminaGrado } from '../modales/elimina-grado/elimina-grado';
import { CreaSeccion } from '../modales/crea-seccion/crea-seccion';
import { EditaSeccion } from '../modales/edita-seccion/edita-seccion';
import { EliminaSeccion } from '../modales/elimina-seccion/elimina-seccion';
import { AccesoService } from '../../services/acceso';

interface Seccion {
  id: number;
  nombre: string;
  capacidad: number;
  estudiantesCount: number;
  id_tutor: number | null;
  tutorNombre: string | null;
}

interface Grado {
  id: number;
  nombre: string;
  id_level: number;
  nivel: string;
  secciones: Seccion[];
}

@Component({
  selector: 'app-grados-secciones',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatExpansionModule,
    MatProgressBarModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './grados-secciones.html',
  styleUrl: './grados-secciones.css',
})
export class GradosSecciones implements OnInit {

  private academicoService = inject(AcademicoService);
  private enrollmentService = inject(EnrollmentService);
  private profesoresService = inject(ProfesoresService);
  private cdr = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  accesoService = inject(AccesoService);

  protected readonly Math = Math;

  cargando = false;
  grados: Grado[] = [];

  ngOnInit(): void {
    this.cargarDatos();
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  // Cuenta los matriculados activos por sección (independiente del período: no hay un
  // concepto de "período vigente" expuesto por el backend para filtrar por ahí).
  private contarEstudiantesPorSeccion(respuesta: any): Map<number, number> {
    const lista = Array.isArray(respuesta) ? respuesta : (Array.isArray(respuesta?.data) ? respuesta.data : []);
    const mapa = new Map<number, number>();

    lista.forEach((matricula: any) => {
      const idSeccion = matricula.id_seccion;
      if (idSeccion == null) return;
      mapa.set(idSeccion, (mapa.get(idSeccion) ?? 0) + 1);
    });

    return mapa;
  }

  cargarDatos(): void {
    this.cargando = true;

    forkJoin({
      niveles: this.academicoService.getNiveles(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      matriculas: this.enrollmentService.listar({ estado: 'MATRICULADO' }),
      profesores: this.profesoresService.getProfesores()
    }).subscribe({
      next: ({ niveles, grados, secciones, matriculas, profesores }) => {
        const nivelPorId = new Map(niveles.map(n => [n.id, n.nombre]));
        const conteoPorSeccion = this.contarEstudiantesPorSeccion(matriculas);
        const profesorPorId = new Map(profesores.map(p => [p.id_docente, `${p.nombres} ${p.apellidos}`]));

        this.grados = grados.map(g => ({
          id: g.id,
          nombre: g.nombre,
          id_level: g.id_level,
          nivel: nivelPorId.get(g.id_level) ?? '—',
          secciones: secciones
            .filter(s => s.id_grado === g.id)
            .map(s => ({
              id: s.id,
              nombre: s.nombre,
              capacidad: s.capacidad,
              estudiantesCount: conteoPorSeccion.get(s.id) ?? 0,
              id_tutor: s.id_tutor,
              tutorNombre: s.id_tutor != null ? (profesorPorId.get(s.id_tutor) ?? null) : null
            }))
        }));

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar grados y secciones', err);
        this.cargando = false;
        Swal.fire({
          icon: 'error',
          title: 'No se pudo cargar la estructura académica',
          text: err?.error?.message || 'Verifica la conexión con el servidor e intenta nuevamente.'
        });
        this.cdr.detectChanges();
      }
    });
  }

  // Cálculos dinámicos automáticos para los KPIs analíticos superiores
  get totalGrados(): number {
    return this.grados.length;
  }

  get totalSecciones(): number {
    return this.grados.reduce((acc, g) => acc + g.secciones.length, 0);
  }

  get totalEstudiantes(): number {
    return this.grados.reduce((acc, g) =>
      acc + g.secciones.reduce((sum, s) => sum + s.estudiantesCount, 0), 0
    );
  }

  get promedioPorSeccion(): number {
    const totalSec = this.totalSecciones;
    return totalSec ? Math.round(this.totalEstudiantes / totalSec) : 0;
  }

  // ===== Grados =====

  agregarGrado(): void {
    const dialogRef = this.dialog.open(CrearGrado, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: true
    });

    dialogRef.afterClosed().subscribe((creado: boolean) => {
      if (creado) {
        this.cargarDatos();
        Swal.fire({ icon: 'success', title: 'Grado creado', timer: 1800, showConfirmButton: false });
      }
    });
  }

  editarGrado(grado: Grado): void {
    const dialogRef = this.dialog.open(EditaGrado, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: true,
      data: { id_grado: grado.id, nombre: grado.nombre, id_level: grado.id_level }
    });

    dialogRef.afterClosed().subscribe((actualizado: boolean) => {
      if (actualizado) {
        this.cargarDatos();
        Swal.fire({ icon: 'success', title: 'Grado actualizado', timer: 1800, showConfirmButton: false });
      }
    });
  }

  eliminarGrado(grado: Grado): void {
    const dialogRef = this.dialog.open(EliminaGrado, {
      width: '440px',
      maxWidth: '95vw',
      disableClose: true,
      data: { id_grado: grado.id, nombre: grado.nombre, totalSecciones: grado.secciones.length }
    });

    dialogRef.afterClosed().subscribe((eliminado: boolean) => {
      if (eliminado) {
        this.cargarDatos();
        Swal.fire({ icon: 'success', title: 'Grado eliminado', timer: 1800, showConfirmButton: false });
      }
    });
  }

  // ===== Secciones =====

  agregarSeccion(grado: Grado): void {
    const dialogRef = this.dialog.open(CreaSeccion, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: true,
      data: { id_grado: grado.id, gradoNombre: grado.nombre }
    });

    dialogRef.afterClosed().subscribe((creada: boolean) => {
      if (creada) {
        this.cargarDatos();
        Swal.fire({ icon: 'success', title: 'Sección creada', timer: 1800, showConfirmButton: false });
      }
    });
  }

  editarSeccion(grado: Grado, seccion: Seccion): void {
    const dialogRef = this.dialog.open(EditaSeccion, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: true,
      data: { id_seccion: seccion.id, nombre: seccion.nombre, capacidad: seccion.capacidad, id_tutor: seccion.id_tutor, gradoNombre: grado.nombre }
    });

    dialogRef.afterClosed().subscribe((actualizada: boolean) => {
      if (actualizada) {
        this.cargarDatos();
        Swal.fire({ icon: 'success', title: 'Sección actualizada', timer: 1800, showConfirmButton: false });
      }
    });
  }

  eliminarSeccion(grado: Grado, seccion: Seccion): void {
    const dialogRef = this.dialog.open(EliminaSeccion, {
      width: '440px',
      maxWidth: '95vw',
      disableClose: true,
      data: { id_seccion: seccion.id, nombre: seccion.nombre, gradoNombre: grado.nombre, totalEstudiantes: seccion.estudiantesCount }
    });

    dialogRef.afterClosed().subscribe((eliminada: boolean) => {
      if (eliminada) {
        this.cargarDatos();
        Swal.fire({ icon: 'success', title: 'Sección eliminada', timer: 1800, showConfirmButton: false });
      }
    });
  }
}
