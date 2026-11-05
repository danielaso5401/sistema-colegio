import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ProfesoresService } from '../../services/profesores';
import { AsignacionProfesor, Profesor } from '../../models/profesor.model';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { VerProfesor } from '../modales/ver-profesor/ver-profesor';
import { EliminarProfesor } from '../modales/eliminar-profesor/eliminar-profesor';
import Swal from 'sweetalert2';
import { catchError, firstValueFrom, forkJoin, of } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { CrearProfesor } from '../modales/crear-profesor/crear-profesor';
import { EditarProfesor } from '../modales/editar-profesor/editar-profesor';
import { AccesoService } from '../../services/acceso';
import { AcademicoService } from '../../services/academico';
import { CatalogoGrado, CatalogoNivel } from '../../models/academico.model';
import { OpcionGrado, opcionesDeGrado } from '../../estudiantes/grados-por-nivel';
import { ordenDeNivel } from '../../gradosSecciones/estructura';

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

  mostrarModalVerProfesor = false;
  profesorSeleccionado: Profesor | null = null;

  /** Filtros: nivel y grado por id (el nombre del grado se repite entre niveles) y estado. Un
   * profesor coincide si tiene alguna asignación en ese nivel o grado. */
  filtroNivel: number | null = null;
  filtroGrado: number | null = null;
  filtroEstado = '';
  niveles: CatalogoNivel[] = [];
  grados: OpcionGrado[] = [];
  private gradosCatalogo: CatalogoGrado[] = [];
  private nivelesDe = new Map<number, Set<number>>();
  private gradosDe = new Map<number, Set<number>>();
  totalDocentes = 0;

  constructor(
    private profesoresService: ProfesoresService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    public accesoService: AccesoService,
    private academicoService: AcademicoService,
  ) {}

  ngOnInit(): void {
    this.cargarProfesores();
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  /** Profesores con sus asignaciones (para filtrar por nivel y grado) y el catálogo de niveles y grados.
   * Si fallan las asignaciones o el catálogo, la lista se muestra igual (solo sin esos filtros). */
  cargarProfesores(): void {
    this.cargando = true;
    this.error = '';
    forkJoin({
      profesores: this.profesoresService.getProfesores(),
      asignaciones: this.profesoresService.getProfesoresAsignaciones().pipe(catchError(() => of([] as AsignacionProfesor[]))),
      niveles: this.academicoService.getNiveles().pipe(catchError(() => of([] as CatalogoNivel[]))),
      grados: this.academicoService.getGrados().pipe(catchError(() => of([] as CatalogoGrado[]))),
    }).subscribe({
      next: ({ profesores, asignaciones, niveles, grados }) => {
        this.profesores = profesores;
        this.totalDocentes = profesores.length;
        this.asignaciones = asignaciones ?? [];
        this.nivelesDe = this.agrupar(this.asignaciones, a => a.id_level);
        this.gradosDe = this.agrupar(this.asignaciones, a => a.id_grado);
        this.niveles = [...niveles].sort((a, b) => ordenDeNivel(a.nombre) - ordenDeNivel(b.nombre));
        this.gradosCatalogo = grados;
        this.actualizarOpcionesDeGrado();
        this.aplicarFiltrosProfesores();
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

  private agrupar(asignaciones: AsignacionProfesor[], clave: (a: AsignacionProfesor) => number): Map<number, Set<number>> {
    const mapa = new Map<number, Set<number>>();
    for (const a of asignaciones) {
      if (!mapa.has(a.id_docente)) mapa.set(a.id_docente, new Set());
      mapa.get(a.id_docente)!.add(clave(a));
    }
    return mapa;
  }

  /** Al cambiar de nivel solo quedan sus grados; si el grado elegido era de otro nivel, se limpia. */
  cambiarNivel(idNivel: number | null): void {
    this.filtroNivel = idNivel;
    this.actualizarOpcionesDeGrado();
    if (this.filtroGrado != null && !this.grados.some(g => g.id === this.filtroGrado)) this.filtroGrado = null;
    this.aplicarFiltrosProfesores();
  }

  private actualizarOpcionesDeGrado(): void {
    this.grados = opcionesDeGrado(this.gradosCatalogo, this.niveles, this.filtroNivel);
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

  aplicarFiltrosProfesores(): void {
    this.profesoresFiltrados = this.profesores.filter((p) => {
      if (this.filtroEstado && p.status !== this.filtroEstado) return false;
      if (this.filtroNivel != null && !this.nivelesDe.get(p.id_docente)?.has(this.filtroNivel)) return false;
      if (this.filtroGrado != null && !this.gradosDe.get(p.id_docente)?.has(this.filtroGrado)) return false;
      return true;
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
