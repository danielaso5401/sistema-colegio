import { Component, ChangeDetectorRef, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { catchError, forkJoin, of } from 'rxjs';
import Swal from 'sweetalert2';
import { CrearEstudiante } from '../modales/crear-estudiante/crear-estudiante';
import { EliminarEstudiante, EliminarEstudianteData, ResultadoEliminacion } from '../modales/eliminar-estudiante/eliminar-estudiante';
import { EditarEstudiante } from '../modales/editar-estudiante/editar-estudiante';
import { VerEstudiante } from '../modales/ver-estudiante/ver-estudiante';
import { QrEstudiante } from '../modales/qr-estudiante/qr-estudiante';
import { SolicitarDescuento, SolicitarDescuentoData } from '../modales/solicitar-descuento/solicitar-descuento';
import { StudentService } from '../../services/student';
import { AcademicoService } from '../../services/academico';
import { AccesoService } from '../../services/acceso';

import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorCarga } from '../../shared/notificar-error';
import { Hermano, nombreHermano, ubicacionHermano } from '../../models/hermano.model';
import { CatalogoGrado, CatalogoNivel } from '../../models/academico.model';
import { OpcionGrado, opcionesDeGrado } from '../grados-por-nivel';
import { ordenDeNivel } from '../../gradosSecciones/estructura';
interface Estudiante {
  id: number;
  codigo: string;
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  nivel: string;
  idGrado: number | null;
  idNivel: number | null;
  estado: 'Activo' | 'Inactivo';
  contacto: string;
  foto: string;
}

@Component({
  selector: 'app-lista-estudiantes',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDialogModule, Paginador, EstadoGrilla],
  templateUrl: './lista-estudiantes.html',
  styleUrl: './lista-estudiantes.css'
})
export class ListaEstudiantes implements OnInit {

  // Paginación de la tabla (solo visual; ver shared/paginacion.ts)
  pag = new Paginacion();
  
  constructor(
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private studentService: StudentService,
    private academicoService: AcademicoService,
    public accesoService: AccesoService
  ) {}

  // Filtros vinculados mediante ngModel
  searchQuery: string = '';
  /** Filtros por id: el nombre del grado se repite entre niveles («1°» de Primaria y de Secundaria). */
  selectedGrado: number | null = null;
  selectedNivel: number | null = null;
  selectedEstado: string = 'Todos';
  /** Filtro: todos o solo los que tienen hermanos en el colegio. */
  soloConHermanos = false;
  /** Hermanos de cada alumno (comparten apoderado o DNI de apoderado). */
  hermanosDe = new Map<number, Hermano[]>();

  /** Opciones del filtro de grado: solo las del nivel elegido (se recalcula al cambiar de nivel). */
  grados: OpcionGrado[] = [];
  niveles: CatalogoNivel[] = [];
  private gradosCatalogo: CatalogoGrado[] = [];
  estados: string[] = ['Activo', 'Inactivo'];

  // Datos de los alumnos reflejados en tu tabla
  estudiantes: Estudiante[] = [];
  cargando = true;
  error = '';

  ngOnInit(): void {
    this.obtenerEstudiantes();
    // Mientras carga, los botones quedan visibles por defecto (ver AccesoService); al
    // llegar la respuesta real se recorta si el usuario solo tiene permiso de ver.
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  // Getters para resolver las tarjetas de conteo superiores automáticamente
  get totalEstudiantes(): number {
    return this.estudiantes.length;
  }

  get estudiantesActivos(): number {
    return this.estudiantes.filter(e => e.estado === 'Activo').length;
  }

  get estudiantesInactivos(): number {
    return this.estudiantes.filter(e => e.estado === 'Inactivo').length;
  }

  // Filtrado de la lista en tiempo real para el *ngFor de la tabla
  get estudiantesFiltrados(): Estudiante[] {
    return this.estudiantes.filter(estudiante => {
      const matchQuery = estudiante.nombre.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
                         estudiante.codigo.toLowerCase().includes(this.searchQuery.toLowerCase());
      
      const matchGrado = this.selectedGrado == null || estudiante.idGrado === this.selectedGrado;
      const matchNivel = this.selectedNivel == null || estudiante.idNivel === this.selectedNivel;
      const matchEstado = this.selectedEstado === 'Todos' || estudiante.estado === this.selectedEstado;
      if (this.soloConHermanos && !this.hermanosDe.has(estudiante.id)) return false;

      return matchQuery && matchGrado && matchNivel && matchEstado;
    });
  }
  /** Al cambiar de nivel solo quedan sus grados; si el grado elegido era de otro nivel, se limpia. */
  cambiarNivel(idNivel: number | null): void {
    this.selectedNivel = idNivel;
    this.actualizarOpcionesDeGrado();
    if (this.selectedGrado != null && !this.grados.some(g => g.id === this.selectedGrado)) this.selectedGrado = null;
  }

  private actualizarOpcionesDeGrado(): void {
    this.grados = opcionesDeGrado(this.gradosCatalogo, this.niveles, this.selectedNivel);
  }

  agregarEstudiante(): void {
    const dialogRef = this.dialog.open(CrearEstudiante, {
      width: '1400px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      disableClose: true,
      autoFocus: false,
      panelClass: 'modal-estudiante'
    });

    dialogRef.afterClosed().subscribe((creado: boolean) => {
      if (creado) {
        // El estudiante ya quedó guardado en el backend: recargamos la lista real
        // en vez de intentar armar la fila a mano con datos que no tenemos completos.
        this.obtenerEstudiantes();

        // Limpiamos los filtros
        this.searchQuery = '';
        this.selectedGrado = null;
        this.selectedNivel = null;
        this.actualizarOpcionesDeGrado();
        this.selectedEstado = 'Todos';
      }
    });
  }

  /** "Hermano de: Quispe, Luis (3° "B")" para el título del indicador. */
  textoHermanos(estudiante: Estudiante): string {
    const lista = this.hermanosDe.get(estudiante.id) ?? [];
    return 'Hermanos: ' + lista.map(h => `${nombreHermano(h)} (${ubicacionHermano(h)})`).join('; ');
  }

  verEstudiante(estudiante: Estudiante): void {
  this.dialog.open(VerEstudiante, {
    width: '440px',
    data: { ...estudiante, hermanos: this.hermanosDe.get(estudiante.id) ?? [] },
    panelClass: 'custom-profile-modal' // Por si deseas añadir estilos globales de Material luego
  });
  }

  /** Usuarios no admin: piden un descuento especial; lo aprueba un administrador en Solicitudes. */
  solicitarDescuento(estudiante: Estudiante): void {
    this.dialog.open<SolicitarDescuento, SolicitarDescuentoData>(SolicitarDescuento, {
      width: '520px',
      maxWidth: '95vw',
      data: { idEstudiante: estudiante.id, nombre: estudiante.nombre },
    });
  }

  verQr(estudiante: Estudiante): void {
    this.dialog.open(QrEstudiante, {
      width: '440px',
      maxWidth: '95vw',
      autoFocus: false,
      panelClass: 'qr-dialog',
      backdropClass: 'qr-backdrop-blur',
      data: { codigo: estudiante.codigo, nombre: estudiante.nombre }
    });
  }

  editarEstudiante(estudiante: Estudiante): void {
  const dialogRef = this.dialog.open(EditarEstudiante, {
    width: '1400px',
    maxWidth: '95vw',
    maxHeight: '95vh',
    disableClose: true,
    autoFocus: false,
    panelClass: 'modal-estudiante',
    data: estudiante
  });

  dialogRef.afterClosed().subscribe((actualizado: boolean) => {
    if (actualizado) {
      // El cambio ya quedó guardado en el backend: recargamos la lista real
      this.obtenerEstudiantes();
    }
  });
  }

  eliminarEstudiante(estudiante: Estudiante): void {
    const dialogRef = this.dialog.open(EliminarEstudiante, {
      width: '460px',
      maxWidth: '95vw',
      disableClose: true,
      data: { id: estudiante.id, nombre: estudiante.nombre, codigo: estudiante.codigo } satisfies EliminarEstudianteData
    });

    dialogRef.afterClosed().subscribe((resultado: ResultadoEliminacion | null) => {
      if (!resultado) return;
      // Se recarga la lista real: con historial el alumno se dio de baja (y sus matrículas se retiraron).
      this.obtenerEstudiantes();
      Swal.fire({
        icon: 'success',
        title: 'Estudiante eliminado',
        text: resultado.modo === 'BAJA' ? resultado.mensaje : undefined,
        timer: resultado.modo === 'BAJA' ? undefined : 1800,
        showConfirmButton: resultado.modo === 'BAJA'
      });
    });
  }
  obtenerEstudiantes(): void {
    this.cargando = true;
    this.error = '';

    forkJoin({
      estudiantesRaw: this.studentService.getAllView(),
      grados: this.academicoService.getGrados(),
      niveles: this.academicoService.getNiveles(),
      // Si fallan los hermanos, la lista se muestra igual (solo sin el indicador).
      hermanos: this.studentService.hermanos().pipe(catchError(() => of({} as Record<string, Hermano[]>)))
    }).subscribe({

      next: ({ estudiantesRaw, grados, niveles, hermanos }) => {
        this.hermanosDe = new Map(Object.entries(hermanos ?? {}).map(([id, lista]) => [Number(id), lista]));

        this.gradosCatalogo = grados;
        this.niveles = [...niveles].sort((a, b) => ordenDeNivel(a.nombre) - ordenDeNivel(b.nombre));
        this.actualizarOpcionesDeGrado();

        // Nivel de cada alumno por el id de su grado (por nombre se confundía «1°» de Primaria con el de Secundaria).
        const nivelDeGrado = new Map(grados.map(g => [g.id, niveles.find(n => n.id === g.id_level)]));

        this.estudiantes = (estudiantesRaw ?? []).map((item: any) => ({
          id: item.id ?? item.id_estudiante,
          codigo: item.codigo,
          nombre: item.estudiante,
          email: item.email,
          grado: item.grado,
          seccion: item.seccion,
          idGrado: item.id_grado ?? null,
          idNivel: nivelDeGrado.get(item.id_grado)?.id ?? null,
          nivel: nivelDeGrado.get(item.id_grado)?.nombre ?? '—',
          estado: item.estado === 'ACTIVO' ? 'Activo' : 'Inactivo',
          contacto: item.telefono,
          foto: item.photo_url
        }));
        this.cargando = false;
        this.cdr.detectChanges();

      },

      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudieron cargar los estudiantes.');
        this.cdr.detectChanges();
      }

    });

  }

}
