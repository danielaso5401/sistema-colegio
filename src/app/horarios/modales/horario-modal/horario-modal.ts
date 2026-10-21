import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { HorarioService } from '../../../services/horario';
import { ProfesoresService } from '../../../services/profesores';
import { Asignacion, Aula, DiaSemana, HorarioPayload } from '../../../models/horario.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

export interface HorarioModalData {
  idHorario?: number;
  idAsignacion?: number | null;
  idAula?: number | null;
  diaSemana?: DiaSemana | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  periodoFiltro?: number | null;
  idSeccionFiltro?: number | null;
  idDocenteFiltro?: number | null;
}

@Component({
  selector: 'app-horario-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './horario-modal.html',
  styleUrl: './horario-modal.css'
})
export class HorarioModal implements OnInit {

  private horarioService = inject(HorarioService);
  private profesoresService = inject(ProfesoresService);
  private cdr = inject(ChangeDetectorRef);

  readonly esEdicion: boolean;

  readonly diasDisponibles: { value: DiaSemana; label: string }[] = [
    { value: 'LUNES', label: 'Lunes' },
    { value: 'MARTES', label: 'Martes' },
    { value: 'MIERCOLES', label: 'Miércoles' },
    { value: 'JUEVES', label: 'Jueves' },
    { value: 'VIERNES', label: 'Viernes' },
    { value: 'SABADO', label: 'Sábado' }
  ];

  cargando = true;
  // Asignaciones / aulas / profesores de los selects: sin ellos no se permite guardar.
  errorCatalogo = '';

  get datosListos(): boolean {
    return !this.cargando && !this.errorCatalogo;
  }
  guardando = false;
  eliminando = false;
  errorMensaje = '';

  asignaciones: Asignacion[] = [];
  aulas: Aula[] = [];

  mostrarNuevaAula = false;
  nuevaAula = { nombre: '', capacidad: null as number | null, ubicacion: '' };

  form = {
    id_asignacion: null as number | null,
    id_aula: null as number | null,
    dia_semana: null as DiaSemana | null,
    hora_inicio: '',
    hora_fin: ''
  };

  constructor(
    private dialogRef: MatDialogRef<HorarioModal>,
    @Inject(MAT_DIALOG_DATA) public data: HorarioModalData
  ) {
    this.esEdicion = !!data.idHorario;
    this.form.id_asignacion = data.idAsignacion ?? null;
    this.form.id_aula = data.idAula ?? null;
    this.form.dia_semana = data.diaSemana ?? null;
    this.form.hora_inicio = data.horaInicio ?? '';
    this.form.hora_fin = data.horaFin ?? '';
  }

  ngOnInit(): void {
    this.cargarCatalogo();
  }

  cargarCatalogo(): void {
    this.cargando = true;
    this.errorCatalogo = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    forkJoin({
      asignaciones: this.horarioService.listarAsignaciones(),
      aulas: this.horarioService.listarAulas(),
      profesores: this.profesoresService.getProfesores()
    }).subscribe({
      next: ({ asignaciones, aulas, profesores }) => {
        const todas = asignaciones ?? [];

        // Solo asignaciones activas cuyo docente también esté activo (una asignación puede
        // haber quedado ACTIVA aunque el profesor ya no lo esté).
        const docentesActivos = new Set(
          (profesores ?? []).filter(p => p.status === 'ACTIVO').map(p => p.id_docente)
        );

        let filtradas = todas
          .filter(a => a.status !== 'INACTIVO')
          .filter(a => docentesActivos.has(a.id_docente))
          .filter(a => !this.data.periodoFiltro || a.id_periodo === this.data.periodoFiltro)
          // Solo docentes/asignaciones relacionados al nivel+grado+sección o al profesor
          // que se está viendo actualmente en el tablero.
          .filter(a => !this.data.idSeccionFiltro || a.id_seccion === this.data.idSeccionFiltro)
          .filter(a => !this.data.idDocenteFiltro || a.id_docente === this.data.idDocenteFiltro);

        // La vista vw_teacher_assignments trae filas duplicadas (misma combinación
        // docente+curso+grado+sección+periodo repetida). Se deduplica dejando la primera.
        const vistos = new Set<string>();
        filtradas = filtradas.filter(a => {
          const clave = `${a.id_docente}-${a.id_curso}-${a.id_grado}-${a.id_seccion}-${a.id_periodo}`;
          if (vistos.has(clave)) return false;
          vistos.add(clave);
          return true;
        });

        // Si estamos editando un horario cuya asignación ya no cumple los filtros de arriba
        // (quedó inactiva, el docente se desactivó, etc.), la agregamos igual para que el
        // combo no se vea vacío y se pueda seguir editando/eliminando ese horario.
        if (this.data.idAsignacion && !filtradas.some(a => a.id_asignacion === this.data.idAsignacion)) {
          const actual = todas.find(a => a.id_asignacion === this.data.idAsignacion);
          if (actual) filtradas = [actual, ...filtradas];
        }

        this.asignaciones = filtradas;
        this.aulas = aulas?.data ?? [];

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo de asignaciones y aulas.');
        this.cdr.detectChanges();
      }
    });
  }

  etiquetaAsignacion(a: Asignacion): string {
    return `${a.curso} — ${a.docente} — ${a.grado} "${a.seccion}"`;
  }

  toggleNuevaAula(): void {
    this.mostrarNuevaAula = !this.mostrarNuevaAula;
    this.errorMensaje = '';
  }

  crearAulaRapida(): void {
    if (!this.nuevaAula.nombre.trim()) {
      this.errorMensaje = 'Ingresa el nombre del aula nueva.';
      return;
    }

    this.guardando = true;
    this.errorMensaje = '';

    this.horarioService.crearAula({
      nombre: this.nuevaAula.nombre.trim(),
      capacidad: this.nuevaAula.capacidad ?? undefined,
      ubicacion: this.nuevaAula.ubicacion.trim() || undefined
    }).subscribe({
      next: (resp) => {
        this.guardando = false;
        const aula = resp.data;
        this.aulas = [...this.aulas, aula];
        this.form.id_aula = aula.id_aula;
        this.mostrarNuevaAula = false;
        this.nuevaAula = { nombre: '', capacidad: null, ubicacion: '' };
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardando = false;
        this.errorMensaje = this.extraerError(err) || 'No se pudo crear el aula.';
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    if (this.guardando || this.eliminando) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos || !this.validar()) return;

    this.guardando = true;
    this.errorMensaje = '';

    const payload: HorarioPayload = {
      id_asignacion: this.form.id_asignacion!,
      id_aula: this.form.id_aula!,
      dia_semana: this.form.dia_semana!,
      hora_inicio: this.form.hora_inicio,
      hora_fin: this.form.hora_fin
    };

    const accion = this.esEdicion
      ? this.horarioService.actualizar(this.data.idHorario!, payload)
      : this.horarioService.crear(payload);

    accion.subscribe({
      next: () => {
        this.guardando = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando = false;
        this.errorMensaje = this.extraerError(err) || 'Ocurrió un error al guardar. Intenta de nuevo.';
        console.error(err);
        this.cdr.detectChanges();
      }
    });
  }

  eliminar(): void {
    Swal.fire({
      icon: 'question',
      title: '¿Eliminar este horario?',
      text: 'Esta acción no se puede deshacer.',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;

      this.eliminando = true;
      this.horarioService.eliminar(this.data.idHorario!).subscribe({
        next: () => {
          this.eliminando = false;
          this.dialogRef.close(true);
        },
        error: (err) => {
          this.eliminando = false;
          this.errorMensaje = this.extraerError(err) || 'No se pudo eliminar el horario.';
          this.cdr.detectChanges();
        }
      });
    });
  }

  private extraerError(err: any): string {
    if (typeof err?.error?.errors === 'string') return err.error.errors;
    return mensajeErrorHttp(err, '');
  }

  private validar(): boolean {
    if (!this.form.id_asignacion) {
      this.errorMensaje = 'Selecciona la asignación (curso, docente y sección).';
      return false;
    }
    if (!this.form.id_aula) {
      this.errorMensaje = 'Selecciona el aula.';
      return false;
    }
    if (!this.form.dia_semana) {
      this.errorMensaje = 'Selecciona el día.';
      return false;
    }
    if (!this.form.hora_inicio || !this.form.hora_fin) {
      this.errorMensaje = 'Completa la hora de inicio y de fin.';
      return false;
    }
    if (this.form.hora_fin <= this.form.hora_inicio) {
      this.errorMensaje = 'La hora de fin debe ser posterior a la hora de inicio.';
      return false;
    }

    this.errorMensaje = '';
    return true;
  }
}
