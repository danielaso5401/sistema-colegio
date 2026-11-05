import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import { ProfesoresService } from '../../../services/profesores';
import { AcademicoService } from '../../../services/academico';
import { CatalogoCurso, CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../../models/academico.model';
import { AsignacionPayload, CrearProfesorPayload } from '../../../models/profesor.model';
import { MatIconModule } from '@angular/material/icon';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';
import { errorDeDni, errorDeFechaNacimiento, limitesFechaNacimiento, limpiarDni } from '../../validar-docente';
@Component({
  selector: 'app-crear-profesor',
  templateUrl: './crear-profesor.html',
  styleUrls: ['./crear-profesor.css'],
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule, MatIconModule, EstadoFormulario],
})
export class CrearProfesor implements OnInit {

  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  // Período que toman por defecto las filas de asignación nuevas.
  private periodoActualId = 0;

  loading = false;
  errorMensaje = '';
  // Catálogo de las asignaciones (curso / grado / sección / período): sin él no se permite guardar.
  cargandoCatalogo = true;
  errorCatalogo = '';

  get datosListos(): boolean {
    return !this.cargandoCatalogo && !this.errorCatalogo;
  }

  // Catálogo cargado desde /academic/levels|academic-periods|grades|sections|course-list/
  niveles: CatalogoNivel[] = [];
  periodos: CatalogoPeriodo[] = [];
  cursos: CatalogoCurso[] = [];
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];

  teacher = {
    nombres: '',
    apellidos: '',
    dni: '',
    fecha_nacimiento: '',
    telefono: '',
    email: '',
    especialidad: '',
    organization_id: 1
  };

  assignments: AsignacionPayload[] = [
    { curso: 0, grado: 0, seccion: 0, periodo: 0 }
  ];

  // Nivel elegido por cada fila de asignación (solo para filtrar el select de Grado; no se envía al backend)
  nivelesPorFila: (number | null)[] = [null];

  constructor(
    private dialogRef: MatDialogRef<CrearProfesor>,
    private profesoresService: ProfesoresService
  ) {}

  ngOnInit(): void {
    this.cargarCatalogo();
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';
    this.cdr.markForCheck();
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      cursos: this.academicoService.getCursos()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones, cursos }) => {
        this.niveles = niveles;
        this.periodos = periodos;
        this.gradosRaw = grados;
        this.seccionesRaw = secciones;
        this.cursos = cursos;

        this.periodoActualId = this.academicoService.periodoActual(periodos)?.id ?? 0;
        this.assignments.forEach(a => { if (!a.periodo) a.periodo = this.periodoActualId; });
        this.cargandoCatalogo = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo académico.');
        this.cdr.markForCheck();
      }
    });
  }

  gradosPara(index: number): CatalogoGrado[] {
    const nivel = this.nivelesPorFila[index];
    return nivel == null ? [] : this.gradosRaw.filter(g => g.id_level === nivel);
  }

  seccionesPara(index: number): CatalogoSeccion[] {
    const grado = this.assignments[index]?.grado;
    return !grado ? [] : this.seccionesRaw.filter(s => s.id_grado === grado);
  }

  onNivelCambiado(index: number): void {
    this.assignments[index].grado = 0;
    this.assignments[index].seccion = 0;
  }

  onGradoCambiado(index: number): void {
    this.assignments[index].seccion = 0;
  }

  agregarAsignacion(): void {
    this.assignments.push({ curso: 0, grado: 0, seccion: 0, periodo: this.periodoActualId });
    this.nivelesPorFila.push(null);
  }

  eliminarAsignacion(index: number): void {
    if (this.assignments.length === 1) return; // al menos una asignación
    this.assignments.splice(index, 1);
    this.nivelesPorFila.splice(index, 1);
  }

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos || !this.validarFormulario()) return;

    this.loading = true;
    this.errorMensaje = '';

    // TODO: reemplazar por el id del usuario autenticado real
    const idUsuarioActual = 1;

    const payload: CrearProfesorPayload = {
      teacher: this.teacher,
      assignments: this.assignments,
      audit: {
        created_by: idUsuarioActual,
        updated_by: idUsuarioActual
      }
    };

    this.profesoresService.crearProfesor(payload).subscribe({
      next: () => {
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al crear el profesor. Intenta de nuevo.');
        console.error(err);
        this.cdr.markForCheck();
      }
    });
  }

  /** Rango del selector de fecha de nacimiento (18 a 100 años). */
  readonly limitesFecha = limitesFechaNacimiento();

  private validarFormulario(): boolean {
    if (!this.teacher.nombres || !this.teacher.apellidos || !this.teacher.dni || !this.teacher.email) {
      this.errorMensaje = 'Completa los campos obligatorios: nombres, apellidos, DNI y email.';
      return false;
    }

    const errorDni = errorDeDni(this.teacher.dni);
    if (errorDni) {
      this.errorMensaje = errorDni;
      return false;
    }
    this.teacher.dni = limpiarDni(this.teacher.dni);

    const errorFecha = errorDeFechaNacimiento(this.teacher.fecha_nacimiento);
    if (errorFecha) {
      this.errorMensaje = errorFecha;
      return false;
    }

    const asignacionesValidas = this.assignments.every(
      a => a.curso > 0 && a.grado > 0 && a.seccion > 0 && a.periodo > 0
    );

    if (!asignacionesValidas) {
      this.errorMensaje = 'Completa curso, grado, sección y período en todas las asignaciones.';
      return false;
    }

    return true;
  }
}