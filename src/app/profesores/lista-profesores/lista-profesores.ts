import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ProfesoresService } from '../../services/profesores';
import { AsignacionProfesor, Profesor } from '../../models/profesor.model';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { VerProfesor } from '../modales/ver-profesor/ver-profesor';
import { EliminarProfesor } from '../modales/eliminar-profesor/eliminar-profesor';
import Swal from 'sweetalert2';
import { firstValueFrom } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { CrearProfesor } from '../modales/crear-profesor/crear-profesor';
import { EditarProfesor } from '../modales/editar-profesor/editar-profesor';
import { AccesoService } from '../../services/acceso';

import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { mensajeErrorHttp, notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';
@Component({
  selector: 'app-lista-profesores',
  templateUrl: './lista-profesores.html',
  styleUrls: ['./lista-profesores.css'],
  imports: [CommonModule, FormsModule, MatIconModule, VerProfesor, Paginador, EstadoGrilla],
})
export class ListaProfesores implements OnInit {

  // Paginación de la tabla (solo visual; ver shared/paginacion.ts)
  pag = new Paginacion();
  profesores: Profesor[] = [];
  profesoresFiltrados: Profesor[] = [];
  cargando = true;
  error = '';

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
    this.cargando = true;
    this.error = '';
    this.profesoresService.getProfesores().subscribe({
      next: (data) => {
        this.profesores = data;
        this.profesoresFiltrados = data;
        this.totalDocentes = data.length;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudieron cargar los profesores.');
        this.cdr.detectChanges();
      },
    });
  }

  cargarAsignaciones(): void {
    this.profesoresService.getProfesoresAsignaciones().subscribe({
      next: (data) => {
        this.asignaciones = data;
        this.asignacionesFiltradas = data;
        this.cdr.detectChanges();
      },
      error: (err) => notificarErrorCarga(err, 'No se pudieron cargar las asignaciones.'),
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
    const texto = this.busqueda.toLowerCase();
    this.profesoresFiltrados = this.profesores.filter((p) => {
      const coincideBusqueda =
        p.nombres.toLowerCase().includes(texto) ||
        p.apellidos.toLowerCase().includes(texto) ||
        (p.especialidad && p.especialidad.toLowerCase().includes(texto));
      const coincideEstado = this.filtroEstado ? p.status === this.filtroEstado : true;
      return coincideBusqueda && coincideEstado;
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
        // "Eliminar" en realidad lo desactiva: se queda en la lista como INACTIVO (y se puede reactivar).
        this.cambiarEstadoLocal(profesor.id_docente, 'INACTIVO');
        Swal.fire({
          toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
          title: `${profesor.nombres} ${profesor.apellidos} quedó desactivado`,
        });
      }
    });
  }

  reactivarProfesor(profesor: Profesor): void {
    Swal.fire({
      icon: 'question',
      title: '¿Reactivar profesor?',
      html: `<strong>${escaparHtml(profesor.nombres)} ${escaparHtml(profesor.apellidos)}</strong> volverá a estar activo. ` +
        'Se recuperan sus asignaciones del período vigente que nadie más haya tomado.',
      showCancelButton: true,
      confirmButtonText: 'Sí, reactivar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#16a34a',
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      allowEscapeKey: () => !Swal.isLoading(),
      // El diálogo muestra su loader hasta que el backend confirme; si falla, se queda abierto con el motivo.
      preConfirm: () => firstValueFrom(this.profesoresService.reactivarProfesor(profesor.id_docente))
        .catch((err) => { Swal.showValidationMessage(mensajeErrorHttp(err, 'No se pudo reactivar al profesor.')); }),
    }).then((r) => {
      if (!r.isConfirmed || !r.value) return;
      this.cambiarEstadoLocal(profesor.id_docente, 'ACTIVO');
      const { asignaciones_omitidas } = r.value.data;
      Swal.fire({
        icon: asignaciones_omitidas ? 'warning' : 'success',
        title: 'Profesor reactivado',
        text: r.value.message,
      });
    });
  }

  // Fila recién cambiada (desactivada / reactivada), resaltada un momento para ubicarla.
  filaResaltada: number | null = null;

  private cambiarEstadoLocal(id: number, estado: 'ACTIVO' | 'INACTIVO'): void {
    this.profesores = this.profesores.map((p) => (p.id_docente === id ? { ...p, status: estado } : p));
    this.aplicarFiltrosProfesores();
    this.filaResaltada = id;
    this.cdr.detectChanges();
    setTimeout(() => {
      if (this.filaResaltada === id) {
        this.filaResaltada = null;
        this.cdr.detectChanges();
      }
    }, 2500);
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
      error: (err) => notificarErrorAccion(err, 'No se pudo eliminar la asignación'),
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

/** Evita que nombres con "<" o "&" rompan el HTML del diálogo. */
function escaparHtml(texto: string): string {
  return String(texto ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
