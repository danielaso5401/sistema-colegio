import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ProfesoresService } from '../../services/profesores';
import { AsignacionProfesor, Profesor } from '../../models/profesor.model';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { VerProfesor } from '../modales/ver-profesor/ver-profesor';
import { EliminarProfesor } from '../modales/eliminar-profesor/eliminar-profesor';
import Swal from 'sweetalert2';
import { MatDialog } from '@angular/material/dialog';
import { CrearProfesor } from '../modales/crear-profesor/crear-profesor';
import { EditarProfesor } from '../modales/editar-profesor/editar-profesor';
import { AccesoService } from '../../services/acceso';

import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
@Component({
  selector: 'app-lista-profesores',
  templateUrl: './lista-profesores.html',
  styleUrls: ['./lista-profesores.css'],
  imports: [CommonModule, FormsModule, MatIconModule, VerProfesor, Paginador],
})
export class ListaProfesores implements OnInit {

  // Paginación de la tabla (solo visual; ver shared/paginacion.ts)
  pag = new Paginacion();
  profesores: Profesor[] = [];
  profesoresFiltrados: Profesor[] = [];

  asignaciones: AsignacionProfesor[] = [];
  asignacionesFiltradas: AsignacionProfesor[] = [];

  mostrarModalVerProfesor = false;
  profesorSeleccionado: Profesor | null = null;

  busqueda = '';
  filtroNivel = '';
  filtroEstado = '';
  totalDocentes = 0;

  constructor(
    private profesoresService: ProfesoresService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    public accesoService: AccesoService,
  ) {}

  ngOnInit(): void {
    this.cargarProfesores();
    // this.cargarAsignaciones();
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  cargarProfesores(): void {
    this.profesoresService.getProfesores().subscribe({
      next: (data) => {
        this.profesores = data;
        this.profesoresFiltrados = data;
        this.totalDocentes = data.length;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar profesores', err),
    });
  }

  cargarAsignaciones(): void {
    this.profesoresService.getProfesoresAsignaciones().subscribe({
      next: (data) => {
        this.asignaciones = data;
        this.asignacionesFiltradas = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar asignaciones', err),
    });
  }

  get totalAsignaciones(): number {
    return this.asignaciones.length;
  }

  get totalActivas(): number {
    return this.profesoresFiltrados.filter((p) => p.status === 'ACTIVO').length;
  }

  get totalInactivas(): number {
    return this.profesoresFiltrados.filter((p) => p.status === 'INACTIVO').length;
  }

  get niveles(): string[] {
    return [...new Set(this.asignaciones.map((a) => a.nivel))];
  }

  aplicarFiltrosAsignaciones(): void {
    this.asignacionesFiltradas = this.asignaciones.filter((a) => {
      const texto = this.busqueda.toLowerCase();
      const coincideBusqueda =
        a.docente?.toLowerCase().includes(texto) || a.curso.toLowerCase().includes(texto);

      const coincideNivel = this.filtroNivel ? a.nivel === this.filtroNivel : true;
      const coincideEstado = this.filtroEstado ? a.status === this.filtroEstado : true;

      return coincideBusqueda && coincideNivel && coincideEstado;
    });
  }
  aplicarFiltrosProfesores(): void {
    this.profesoresFiltrados = this.profesores.filter((p) => {
      const texto = this.busqueda.toLowerCase();
      const coincideBusqueda =
        p.nombres.toLowerCase().includes(texto) ||
        p.apellidos.toLowerCase().includes(texto) ||
        (p.especialidad && p.especialidad.toLowerCase().includes(texto));
      return coincideBusqueda;
    });
  }

  verAsignacion(asignacion: AsignacionProfesor): void {
    console.log('Ver asignación', asignacion);
  }

  editarAsignacion(asignacion: AsignacionProfesor): void {
    console.log('Editar asignación', asignacion);
  }
  verProfesor(profesor: Profesor): void {
    this.profesorSeleccionado = profesor;
    this.mostrarModalVerProfesor = true;
  }
  cerrarModalVerProfesor(): void {
    this.mostrarModalVerProfesor = false;
    this.profesorSeleccionado = null;
  }
  editarProfesor(profesor: Profesor): void {
    const dialogRef = this.dialog.open(EditarProfesor, {
      panelClass: 'profesor-dialog',
      width: '760px',
      disableClose: true,
      data: profesor,
    });

    dialogRef.afterClosed().subscribe((resultado) => {
      if (resultado) {
        this.cargarProfesores();
        Swal.fire({
          icon: 'success',
          title: 'Profesor actualizado',
          text: 'Los datos del profesor se actualizaron correctamente.',
        });
      }
    });
  }

  eliminarProfesor(profesor: Profesor): void {
    const dialogRef = this.dialog.open(EliminarProfesor, {
      width: '450px',
      disableClose: true,
      data: profesor,
    });
    dialogRef.afterClosed().subscribe((resultado: boolean) => {
      if (resultado) {
        this.profesores = this.profesores.filter((p) => p.id_docente !== profesor.id_docente);
        this.profesoresFiltrados = this.profesoresFiltrados.filter(
          (p) => p.id_docente !== profesor.id_docente,
        );
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'success',
          title: '¡Profesor eliminado!',
          text: `El profesor ${profesor.nombres} ${profesor.apellidos} ha sido eliminado correctamente.`,
        });
      }
    });
  }

  eliminarAsignacion(asignacion: AsignacionProfesor): void {
    const confirmado = confirm(
      `¿Eliminar la asignación de ${asignacion.docente} en ${asignacion.curso} (${asignacion.grado} "${asignacion.seccion}")?`,
    );
    if (!confirmado) return;

    this.profesoresService.eliminarAsignacion(asignacion.id_asignacion).subscribe({
      next: () => {
        this.asignaciones = this.asignaciones.filter(
          (a) => a.id_asignacion !== asignacion.id_asignacion,
        );
        this.asignacionesFiltradas = this.asignacionesFiltradas.filter(
          (a) => a.id_asignacion !== asignacion.id_asignacion,
        );
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al eliminar asignación', err),
    });
  }

  nuevoProfesor(): void {
    const dialogRef = this.dialog.open(CrearProfesor, {
      panelClass: 'profesor-dialog',
      width: '760px',
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.cargarProfesores();
        Swal.fire({
          icon: 'success',
          title: 'Profesor registrado',
          text: 'El profesor fue creado correctamente',
        });
      }
    });
  }
}
