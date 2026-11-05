import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin } from 'rxjs';

import { ProfesoresService } from '../../../services/profesores';
import { AcademicoService } from '../../../services/academico';
import { CatalogoCurso, CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../../models/academico.model';
import { AsignacionPayload, CrearProfesorPayload, Profesor } from '../../../models/profesor.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

import { errorDeDni, errorDeFechaNacimiento, limitesFechaNacimiento, limpiarDni } from '../../validar-docente';
@Component({
  selector: 'app-editar-profesor',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule, MatIconModule, EstadoFormulario],
  templateUrl: './editar-profesor.html',
  styleUrl: './editar-profesor.css',
})
export class EditarProfesor implements OnInit {

  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  // Período que toman por defecto las filas de asignación nuevas (las existentes no se tocan).
  private periodoActualId = 0;

  cargandoDatos = true;
  // Si fallan el catálogo o las asignaciones actuales no se muestra el formulario: guardarlo
  // así borraría las asignaciones reales del profesor.
  errorDatos = '';

  get datosListos(): boolean {
    return !this.cargandoDatos && !this.errorDatos;
  }
  guardando = false;
  errorMensaje = '';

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

  assignments: AsignacionPayload[] = [];
  nivelesPorFila: (number | null)[] = [];

  constructor(
    private dialogRef: MatDialogRef<EditarProfesor>,
    private profesoresService: ProfesoresService,
    @Inject(MAT_DIALOG_DATA) public data: Profesor
  ) {}

  ngOnInit(): void {
    this.teacher = {
      nombres: this.data.nombres ?? '',
      apellidos: this.data.apellidos ?? '',
      dni: this.data.dni ?? '',
      fecha_nacimiento: this.data.fecha_nacimiento ?? '',
      telefono: this.data.telefono ?? '',
      email: this.data.email ?? '',
      especialidad: this.data.especialidad ?? '',
      organization_id: this.data.organization_id ?? 1
    };

    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargandoDatos = true;
    this.errorDatos = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      cursos: this.academicoService.getCursos(),
      asignaciones: this.profesoresService.getAsignacionesDelProfesor(this.data.id_docente)
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones, cursos, asignaciones }) => {
        this.niveles = niveles;
        this.periodos = periodos;
        this.gradosRaw = grados;
        this.seccionesRaw = secciones;
        this.cursos = cursos;
        this.periodoActualId = this.academicoService.periodoActual(periodos)?.id ?? 0;

        const lista = Array.isArray(asignaciones) ? asignaciones : [];
        if (lista.length === 0) {
          this.assignments = [{ curso: 0, grado: 0, seccion: 0, periodo: this.periodoActualId }];
          this.nivelesPorFila = [null];
        } else {
          this.assignments = lista.map(a => ({
            curso: a.id_curso,
            grado: a.id_grado,
            seccion: a.id_seccion,
            periodo: a.id_periodo
          }));
          this.nivelesPorFila = lista.map(a => a.id_level ?? null);
        }

        this.cargandoDatos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoDatos = false;
        this.errorDatos = notificarErrorCarga(err, 'No se pudieron cargar los datos del profesor.');
        this.cdr.detectChanges();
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
    if (this.assignments.length === 1) return;
    this.assignments.splice(index, 1);
    this.nivelesPorFila.splice(index, 1);
  }

  cancelar(): void {
    if (this.guardando) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos) return;
    if (!this.validarFormulario()) return;

    this.guardando = true;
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

    this.profesoresService.actualizarProfesor(this.data.id_docente, payload).subscribe({
      next: () => {
        this.guardando = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando = false;
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al actualizar el profesor. Intenta de nuevo.');
        console.error(err);
        this.cdr.detectChanges();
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
