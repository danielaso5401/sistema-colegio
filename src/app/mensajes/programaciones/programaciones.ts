import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import Swal from 'sweetalert2';

import { MensajesService } from '../../services/mensajes';
import { AccesoService } from '../../services/acceso';
import {
  FrecuenciaProgramacion,
  ProgramacionEnvio,
  ProgramacionPayload,
  TipoProgramacion
} from '../../models/mensaje.model';

const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// Qué envía cada tipo, para ayudar a elegir en el formulario y leer la lista.
const AYUDA_TIPO: Record<TipoProgramacion, string> = {
  ASISTENCIA: 'Reporte de asistencia a cada apoderado. Diario: el día anterior; semanal: los 7 días previos; mensual o una vez: el mes anterior.',
  PAGOS_VENCIDOS: 'Recordatorio a los apoderados con pagos pendientes cuya fecha ya pasó (máximo uno por pago y por día).',
  PAGOS_POR_VENCER: 'Aviso anticipado a los apoderados con pagos que vencen dentro de los próximos días indicados.',
};

const ICONO_TIPO: Record<TipoProgramacion, string> = {
  ASISTENCIA: 'fact_check',
  PAGOS_VENCIDOS: 'error',
  PAGOS_POR_VENCER: 'schedule',
};

function hoyIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formularioVacio(): ProgramacionPayload {
  return {
    tipo: 'ASISTENCIA', frecuencia: 'MENSUAL', activo: true,
    fecha_envio: null, dia_semana: 0, dia_mes: 1, hora: '07:00',
    vigente_desde: null, vigente_hasta: null, dias_anticipacion: 3,
  };
}

@Component({
  selector: 'app-programaciones-envio',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './programaciones.html',
  styleUrl: './programaciones.css'
})
export class ProgramacionesEnvio implements OnInit {

  private mensajesService = inject(MensajesService);
  private cdr = inject(ChangeDetectorRef);
  accesoService = inject(AccesoService);

  readonly diasSemana = DIAS_SEMANA;
  readonly ayudaTipo = AYUDA_TIPO;
  readonly iconoTipo = ICONO_TIPO;
  readonly hoy = hoyIso();

  cargando = true;
  programaciones: ProgramacionEnvio[] = [];
  tipos: { valor: TipoProgramacion; nombre: string }[] = [];
  frecuencias: { valor: FrecuenciaProgramacion; nombre: string }[] = [];

  // Formulario (crear o editar). null = cerrado.
  editandoId: number | null = null;
  formularioAbierto = false;
  form: ProgramacionPayload = formularioVacio();
  conVigencia = false;
  guardando = false;
  errorFormulario = '';

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.mensajesService.getProgramaciones().subscribe({
      next: (resp) => {
        this.programaciones = resp.data?.programaciones ?? [];
        this.tipos = resp.data?.tipos ?? [];
        this.frecuencias = resp.data?.frecuencias ?? [];
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.cdr.detectChanges();
        Swal.fire({ icon: 'error', title: 'No se pudieron cargar las programaciones', text: err?.error?.message || '' });
      }
    });
  }

  // ===== Lectura de cada programación =====

  descripcion(p: ProgramacionPayload): string {
    switch (p.frecuencia) {
      case 'UNA_VEZ': return `Una sola vez, el ${this.fecha(p.fecha_envio)} a las ${p.hora}`;
      case 'DIARIO': return `Todos los días a las ${p.hora}`;
      case 'SEMANAL': return `Cada ${(DIAS_SEMANA[p.dia_semana ?? 0] ?? '').toLowerCase()} a las ${p.hora}`;
      case 'MENSUAL': return `El día ${p.dia_mes} de cada mes a las ${p.hora}`;
    }
  }

  vigencia(p: ProgramacionPayload): string | null {
    if (p.frecuencia === 'UNA_VEZ' || (!p.vigente_desde && !p.vigente_hasta)) return null;
    if (p.vigente_desde && p.vigente_hasta) return `Del ${this.fecha(p.vigente_desde)} al ${this.fecha(p.vigente_hasta)}`;
    return p.vigente_desde ? `Desde el ${this.fecha(p.vigente_desde)}` : `Hasta el ${this.fecha(p.vigente_hasta)}`;
  }

  /** YYYY-MM-DD -> dd/mm/yyyy sin pasar por Date (evita el corrimiento de zona horaria). */
  fecha(iso: string | null): string {
    if (!iso) return '—';
    const [a, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${a}`;
  }

  fechaHora(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  // ===== Formulario =====

  nueva(): void {
    this.editandoId = null;
    this.form = formularioVacio();
    this.conVigencia = false;
    this.errorFormulario = '';
    this.formularioAbierto = true;
  }

  editar(p: ProgramacionEnvio): void {
    this.editandoId = p.id_programacion;
    this.form = {
      tipo: p.tipo, frecuencia: p.frecuencia, activo: p.activo,
      fecha_envio: p.fecha_envio, dia_semana: p.dia_semana ?? 0, dia_mes: p.dia_mes ?? 1, hora: p.hora,
      vigente_desde: p.vigente_desde, vigente_hasta: p.vigente_hasta, dias_anticipacion: p.dias_anticipacion ?? 3,
    };
    this.conVigencia = !!(p.vigente_desde || p.vigente_hasta);
    this.errorFormulario = '';
    this.formularioAbierto = true;
  }

  cancelar(): void {
    this.formularioAbierto = false;
    this.editandoId = null;
  }

  private validar(): string {
    const f = this.form;
    if (!f.hora) return 'Indica la hora de envío.';
    if (f.frecuencia === 'UNA_VEZ') {
      if (!f.fecha_envio) return 'Indica la fecha del envío.';
      if (new Date(`${f.fecha_envio}T${f.hora}`) <= new Date()) return 'La fecha y hora del envío deben ser futuras.';
    }
    if (f.frecuencia === 'MENSUAL' && !(f.dia_mes! >= 1 && f.dia_mes! <= 28)) return 'El día del mes debe estar entre 1 y 28.';
    if (this.conVigencia && f.vigente_desde && f.vigente_hasta && f.vigente_hasta < f.vigente_desde) {
      return 'La vigencia «hasta» no puede ser anterior a «desde».';
    }
    if (f.tipo === 'PAGOS_POR_VENCER' && !(f.dias_anticipacion! >= 1 && f.dias_anticipacion! <= 30)) {
      return 'Los días de anticipación deben estar entre 1 y 30.';
    }
    return '';
  }

  guardar(): void {
    this.errorFormulario = this.validar();
    if (this.errorFormulario) return;

    const f = this.form;
    const payload: ProgramacionPayload = {
      ...f,
      fecha_envio: f.frecuencia === 'UNA_VEZ' ? f.fecha_envio : null,
      dia_semana: f.frecuencia === 'SEMANAL' ? f.dia_semana : null,
      dia_mes: f.frecuencia === 'MENSUAL' ? f.dia_mes : null,
      vigente_desde: this.conVigencia && f.frecuencia !== 'UNA_VEZ' ? f.vigente_desde : null,
      vigente_hasta: this.conVigencia && f.frecuencia !== 'UNA_VEZ' ? f.vigente_hasta : null,
      dias_anticipacion: f.tipo === 'PAGOS_POR_VENCER' ? f.dias_anticipacion : null,
    };

    this.guardando = true;
    const peticion = this.editandoId
      ? this.mensajesService.actualizarProgramacion(this.editandoId, payload)
      : this.mensajesService.crearProgramacion(payload);

    peticion.subscribe({
      next: () => {
        this.guardando = false;
        this.formularioAbierto = false;
        Swal.fire({ icon: 'success', title: 'Programación guardada', timer: 1500, showConfirmButton: false });
        this.cargar();
      },
      error: (err) => {
        this.guardando = false;
        const errores = err?.error?.errors;
        const primero = errores ? Object.values(errores)[0] : null;
        this.errorFormulario = (Array.isArray(primero) ? primero[0] : primero) as string
          || err?.error?.message || 'No se pudo guardar la programación.';
        this.cdr.detectChanges();
      }
    });
  }

  cambiarActivo(p: ProgramacionEnvio): void {
    const payload: ProgramacionPayload = { ...p, activo: !p.activo };
    this.mensajesService.actualizarProgramacion(p.id_programacion, payload).subscribe({
      next: () => this.cargar(),
      error: (err) => {
        const errores = err?.error?.errors;
        Swal.fire({
          icon: 'error', title: 'No se pudo cambiar el estado',
          text: (errores && Object.values(errores)[0] as string) || err?.error?.message || ''
        });
      }
    });
  }

  eliminar(p: ProgramacionEnvio): void {
    Swal.fire({
      title: '¿Eliminar programación?',
      text: `${p.tipo_label}: ${this.descripcion(p)}. Ya no se enviará automáticamente.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626'
    }).then(r => {
      if (!r.isConfirmed) return;
      this.mensajesService.eliminarProgramacion(p.id_programacion).subscribe({
        next: () => this.cargar(),
        error: (err) => Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: err?.error?.message || '' })
      });
    });
  }
}
