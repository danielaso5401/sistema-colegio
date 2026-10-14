import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { MensajesService } from '../../services/mensajes';
import { StudentService } from '../../services/student';
import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import {
  AlumnoVista,
  FrecuenciaAsistencia,
  MessageLog,
  PagoRecordatorio,
  ProgramacionAsistencia,
  TipoMensaje
} from '../../models/mensaje.model';

type Pestana = 'recordatorios' | 'carnet' | 'asistencia' | 'programacion' | 'historial';

const TIPO_LABELS: Record<string, string> = {
  PENSION: 'Pensión',
  MATRICULA: 'Matrícula',
  OTRO: 'Otro',
};

const TIPO_MENSAJE_LABELS: Record<TipoMensaje, string> = {
  RECORDATORIO_PENDIENTE: 'Recordatorio (pendiente)',
  RECORDATORIO_VENCIDO: 'Recordatorio (vencido)',
  CARNET: 'Carné',
  ASISTENCIA_MENSUAL: 'Asistencia mensual',
  ASISTENCIA_DIARIA: 'Asistencia diaria',
  ASISTENCIA_SEMANAL: 'Asistencia semanal',
};

const DIAS_SEMANA = [
  { value: 0, label: 'Lunes' }, { value: 1, label: 'Martes' }, { value: 2, label: 'Miércoles' },
  { value: 3, label: 'Jueves' }, { value: 4, label: 'Viernes' }, { value: 5, label: 'Sábado' },
  { value: 6, label: 'Domingo' },
];

const MESES = [
  { value: 1, label: 'Enero' }, { value: 2, label: 'Febrero' }, { value: 3, label: 'Marzo' },
  { value: 4, label: 'Abril' }, { value: 5, label: 'Mayo' }, { value: 6, label: 'Junio' },
  { value: 7, label: 'Julio' }, { value: 8, label: 'Agosto' }, { value: 9, label: 'Septiembre' },
  { value: 10, label: 'Octubre' }, { value: 11, label: 'Noviembre' }, { value: 12, label: 'Diciembre' },
];

@Component({
  selector: 'app-lista-mensajes',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, Paginador],
  templateUrl: './lista-mensajes.html',
  styleUrl: './lista-mensajes.css'
})
export class ListaMensajes implements OnInit {

  // Paginación de las tablas (solo visual; ver shared/paginacion.ts). "Seleccionar todos"
  // sigue marcando la lista completa, no solo la página visible.
  pagVencidos = new Paginacion();
  pagPendientes = new Paginacion();
  pagAlumnos = new Paginacion(); // carné y asistencia mensual (misma lista, nunca visibles a la vez)
  pagLogs = new Paginacion();

  private mensajesService = inject(MensajesService);
  private studentService = inject(StudentService);
  private cdr = inject(ChangeDetectorRef);

  readonly meses = MESES;
  readonly diasSemana = DIAS_SEMANA;
  readonly tipoLabels = TIPO_LABELS;
  readonly tipoMensajeLabels = TIPO_MENSAJE_LABELS;

  pestanaActiva: Pestana = 'recordatorios';
  cargando = true;

  cambiarPestana(p: Pestana): void {
    this.pestanaActiva = p;
    if (p === 'historial' && this.logs.length === 0) this.cargarLogs();
    if (p === 'programacion' && !this.programacionCargada) this.cargarProgramacion();
  }

  // ===== Programación automática de asistencia =====
  programacionCargada = false;
  programacionGuardando = false;
  programacionUltimoEnvio: string | null = null;
  programacionProximoEnvio: string | null = null;

  programacion: {
    activo: boolean;
    frecuencia: FrecuenciaAsistencia;
    dia_semana: number;
    dia_mes: number;
    hora: string;
  } = { activo: false, frecuencia: 'MENSUAL', dia_semana: 0, dia_mes: 1, hora: '07:00' };

  get programacionValida(): boolean {
    if (!this.programacion.hora) return false;
    if (this.programacion.frecuencia === 'SEMANAL') return this.programacion.dia_semana >= 0 && this.programacion.dia_semana <= 6;
    if (this.programacion.frecuencia === 'MENSUAL') return this.programacion.dia_mes >= 1 && this.programacion.dia_mes <= 28;
    return true;
  }

  get textoFrecuencia(): string {
    switch (this.programacion.frecuencia) {
      case 'DIARIO': return `Todos los días a las ${this.programacion.hora}`;
      case 'SEMANAL': return `Cada ${this.diasSemana[this.programacion.dia_semana].label.toLowerCase()} a las ${this.programacion.hora}`;
      case 'MENSUAL': return `El día ${this.programacion.dia_mes} de cada mes a las ${this.programacion.hora}`;
    }
  }

  cargarProgramacion(): void {
    this.mensajesService.getProgramacionAsistencia().subscribe({
      next: (resp) => {
        const p = resp.data;
        this.programacionCargada = true;
        if (p) {
          this.programacion = {
            activo: p.activo,
            frecuencia: p.frecuencia,
            dia_semana: p.dia_semana ?? 0,
            dia_mes: p.dia_mes ?? 1,
            hora: p.hora,
          };
          this.programacionUltimoEnvio = p.ultimo_envio_at;
          this.programacionProximoEnvio = p.proximo_envio;
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        Swal.fire({ icon: 'error', title: 'No se pudo cargar la programación', text: err?.error?.message || '' });
      }
    });
  }

  guardarProgramacion(): void {
    if (!this.programacionValida) {
      Swal.fire({ icon: 'warning', title: 'Revisa el día y la hora de envío' });
      return;
    }

    const cuerpo = {
      activo: this.programacion.activo,
      frecuencia: this.programacion.frecuencia,
      dia_semana: this.programacion.frecuencia === 'SEMANAL' ? this.programacion.dia_semana : null,
      dia_mes: this.programacion.frecuencia === 'MENSUAL' ? this.programacion.dia_mes : null,
      hora: this.programacion.hora,
    };

    this.programacionGuardando = true;
    this.mensajesService.guardarProgramacionAsistencia(cuerpo).subscribe({
      next: (resp) => {
        this.programacionGuardando = false;
        this.programacionUltimoEnvio = resp.data?.ultimo_envio_at ?? null;
        this.programacionProximoEnvio = resp.data?.proximo_envio ?? null;
        Swal.fire({
          icon: 'success',
          title: 'Programación guardada',
          text: this.programacion.activo ? 'Los reportes se enviarán automáticamente.' : 'La programación está desactivada.',
          timer: 2000,
          showConfirmButton: false
        });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.programacionGuardando = false;
        const errores = err?.error?.errors;
        Swal.fire({
          icon: 'error',
          title: 'No se pudo guardar',
          text: (errores && Object.values(errores)[0] as string) || err?.error?.message || 'Intenta nuevamente.'
        });
        this.cdr.detectChanges();
      }
    });
  }

  formatearFechaHora(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  }

  // ===== Recordatorios de pago =====
  pendientes: PagoRecordatorio[] = [];
  vencidos: PagoRecordatorio[] = [];
  seleccionados = new Set<number>();
  enviandoRecordatorios = false;

  toggleSeleccion(idPago: number): void {
    if (this.seleccionados.has(idPago)) this.seleccionados.delete(idPago);
    else this.seleccionados.add(idPago);
  }

  toggleSeleccionarTodos(lista: PagoRecordatorio[]): void {
    const todosSeleccionados = lista.every(p => this.seleccionados.has(p.id_pago));
    lista.forEach(p => {
      if (todosSeleccionados) this.seleccionados.delete(p.id_pago);
      else this.seleccionados.add(p.id_pago);
    });
  }

  enviarSeleccionados(): void {
    const ids = Array.from(this.seleccionados);
    if (ids.length === 0) {
      Swal.fire({ icon: 'info', title: 'Selecciona al menos un pago', timer: 1800, showConfirmButton: false });
      return;
    }
    this.confirmarYEnviarRecordatorios(ids);
  }

  enviarUno(pago: PagoRecordatorio): void {
    this.confirmarYEnviarRecordatorios([pago.id_pago]);
  }

  private confirmarYEnviarRecordatorios(ids: number[]): void {
    Swal.fire({
      icon: 'question',
      title: `¿Enviar ${ids.length} recordatorio(s) por correo?`,
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;

      this.enviandoRecordatorios = true;
      this.mensajesService.enviarRecordatorios(ids).subscribe({
        next: (resp) => {
          this.enviandoRecordatorios = false;
          const resultados = resp.data?.resultados ?? [];
          const exitosos = resultados.filter(r => r.ok).length;
          const fallidos = resultados.filter(r => !r.ok);

          this.seleccionados.clear();
          this.cargarPagosPendientes();

          if (fallidos.length === 0) {
            Swal.fire({ icon: 'success', title: `${exitosos} recordatorio(s) enviado(s)`, timer: 1800, showConfirmButton: false });
          } else {
            Swal.fire({
              icon: 'warning',
              title: `${exitosos} enviado(s), ${fallidos.length} con error`,
              html: fallidos.map(f => `• ${f.error}`).join('<br>')
            });
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.enviandoRecordatorios = false;
          Swal.fire({ icon: 'error', title: 'No se pudieron enviar los recordatorios', text: err?.error?.message || '' });
          this.cdr.detectChanges();
        }
      });
    });
  }

  // ===== Alumnos (para Carné y Asistencia) =====
  alumnos: AlumnoVista[] = [];
  busquedaAlumno = '';

  get alumnosFiltrados(): AlumnoVista[] {
    const q = this.busquedaAlumno.trim().toLowerCase();
    if (!q) return this.alumnos;
    return this.alumnos.filter(a =>
      a.estudiante.toLowerCase().includes(q) || a.codigo.toLowerCase().includes(q)
    );
  }

  // ===== Carné =====
  enviandoCarnetId: number | null = null;

  enviarCarnet(alumno: AlumnoVista): void {
    if (!alumno.email) {
      Swal.fire({ icon: 'warning', title: 'Este estudiante no tiene correo registrado', timer: 2200, showConfirmButton: false });
      return;
    }

    this.enviandoCarnetId = alumno.id_estudiante;
    this.mensajesService.enviarCarnet(alumno.id_estudiante).subscribe({
      next: () => {
        this.enviandoCarnetId = null;
        Swal.fire({ icon: 'success', title: 'Carné enviado', text: `Se envió a ${alumno.email}`, timer: 2000, showConfirmButton: false });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.enviandoCarnetId = null;
        Swal.fire({ icon: 'error', title: 'No se pudo enviar el carné', text: err?.error?.message || 'Intenta nuevamente.' });
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Asistencia mensual =====
  asistenciaAlumno: AlumnoVista | null = null;
  asistenciaAnio = new Date().getFullYear();
  asistenciaMes = new Date().getMonth() + 1; // mes actual por defecto (normalmente querrán el mes recién cerrado)
  enviandoAsistencia = false;

  seleccionarAlumnoAsistencia(alumno: AlumnoVista): void {
    this.asistenciaAlumno = alumno;
  }

  enviarAsistencia(): void {
    if (!this.asistenciaAlumno) {
      Swal.fire({ icon: 'info', title: 'Selecciona un estudiante primero', timer: 1800, showConfirmButton: false });
      return;
    }
    if (!this.asistenciaAlumno.email) {
      Swal.fire({ icon: 'warning', title: 'Este estudiante no tiene correo registrado', timer: 2200, showConfirmButton: false });
      return;
    }

    this.enviandoAsistencia = true;
    this.mensajesService.enviarAsistencia(this.asistenciaAlumno.id_estudiante, this.asistenciaAnio, this.asistenciaMes).subscribe({
      next: (resp) => {
        this.enviandoAsistencia = false;
        const r = resp.data;
        Swal.fire({
          icon: 'success',
          title: 'Reporte enviado',
          html: r ? `Asistencia: <strong>${r.porcentaje_asistencia}%</strong> (${r.total_asistio} asistencias, ${r.total_falta} faltas)` : '',
        });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.enviandoAsistencia = false;
        Swal.fire({ icon: 'error', title: 'No se pudo enviar el reporte', text: err?.error?.message || 'Intenta nuevamente.' });
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Historial =====
  logs: MessageLog[] = [];
  cargandoLogs = false;
  filtroTipoLog: TipoMensaje | '' = '';

  cargarLogs(): void {
    this.cargandoLogs = true;
    this.mensajesService.getLogs(this.filtroTipoLog ? { tipo: this.filtroTipoLog } : undefined).subscribe({
      next: (resp) => {
        this.logs = resp.data ?? [];
        this.cargandoLogs = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargandoLogs = false;
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Carga inicial =====
  ngOnInit(): void {
    this.cargando = true;

    forkJoin({
      pagos: this.mensajesService.getPagosPendientes(),
      alumnos: this.studentService.getAllView()
    }).subscribe({
      next: ({ pagos, alumnos }) => {
        this.pendientes = pagos?.data?.pendientes ?? [];
        this.vencidos = pagos?.data?.vencidos ?? [];
        // /academic/student-list/ responde un arreglo plano (sin el envoltorio
        // {success,message,data} que sí usan los endpoints más nuevos) — se maneja
        // defensivamente ambas formas, igual que en el módulo de Pagos.
        this.alumnos = Array.isArray(alumnos)
          ? alumnos
          : (Array.isArray((alumnos as any)?.data) ? (alumnos as any).data : []);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el módulo de mensajes', err);
        this.cargando = false;
        Swal.fire({ icon: 'error', title: 'No se pudo cargar el módulo', text: err?.error?.message || '' });
        this.cdr.detectChanges();
      }
    });
  }

  private cargarPagosPendientes(): void {
    this.mensajesService.getPagosPendientes().subscribe({
      next: (resp) => {
        this.pendientes = resp.data?.pendientes ?? [];
        this.vencidos = resp.data?.vencidos ?? [];
        this.cdr.detectChanges();
      }
    });
  }

  formatearFecha(f: string): string {
    if (!f) return '—';
    const [a, m, d] = f.split('-');
    return `${d}/${m}/${a}`;
  }
}
