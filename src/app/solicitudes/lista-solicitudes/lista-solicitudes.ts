import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import Swal from 'sweetalert2';

import { SolicitudService } from '../../services/solicitud';
import { Solicitud, TipoSolicitud } from '../../models/solicitud.model';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';

type Bandeja = 'pendientes' | 'resueltas';

/**
 * Bandeja del ADMIN: pedidos de reabrir un acta de notas (los hace el docente del curso) y de
 * descuento especial para un alumno (cualquier usuario no admin). Aprobar ejecuta lo pedido.
 */
@Component({
  selector: 'app-lista-solicitudes',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule, EstadoGrilla],
  templateUrl: './lista-solicitudes.html',
  styleUrl: './lista-solicitudes.css',
})
export class ListaSolicitudes implements OnInit {
  private solicitudService = inject(SolicitudService);
  private cdr = inject(ChangeDetectorRef);

  readonly tipos: { value: TipoSolicitud | null; label: string }[] = [
    { value: null, label: 'Todas' },
    { value: 'REABRIR_ACTA', label: 'Reabrir acta' },
    { value: 'DESCUENTO', label: 'Descuentos' },
  ];

  solicitudes: Solicitud[] = [];
  bandeja: Bandeja = 'pendientes';
  tipo: TipoSolicitud | null = null;
  cargando = true;
  error = '';
  /** id de la solicitud que se está aprobando o rechazando. */
  procesando: number | null = null;

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    this.solicitudService.listar().subscribe({
      next: (resp) => {
        this.solicitudes = resp.data ?? [];
        this.cargando = false;
        this.solicitudService.pendientes$.next(this.solicitudes.filter(s => s.estado === 'PENDIENTE').length);
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudieron cargar las solicitudes.');
        this.cdr.detectChanges();
      },
    });
  }

  private deTipo(lista: Solicitud[]): Solicitud[] {
    return this.tipo ? lista.filter(s => s.tipo === this.tipo) : lista;
  }

  get pendientes(): Solicitud[] {
    // Las más antiguas primero: es el orden en que conviene atenderlas.
    return this.deTipo(this.solicitudes.filter(s => s.estado === 'PENDIENTE')).slice().reverse();
  }

  get resueltas(): Solicitud[] {
    return this.deTipo(this.solicitudes.filter(s => s.estado !== 'PENDIENTE'));
  }

  get visibles(): Solicitud[] {
    return this.bandeja === 'pendientes' ? this.pendientes : this.resueltas;
  }

  // ===== Presentación =====

  titulo(s: Solicitud): string {
    const d = s.detalle;
    return s.tipo === 'REABRIR_ACTA'
      ? `Reabrir acta de ${d.curso ?? 'curso'}`
      : `Descuento de ${d.porcentaje ?? s.datos['porcentaje']}% en pensiones`;
  }

  subtitulo(s: Solicitud): string {
    const d = s.detalle;
    if (s.tipo === 'REABRIR_ACTA') {
      return [d.grado_seccion, d.bimestre ? `Bimestre ${d.bimestre.replace(/\D/g, '') || d.bimestre}` : null, d.periodo]
        .filter(Boolean).join(' · ');
    }
    return [d.alumno, d.codigo, d.grado_seccion].filter(Boolean).join(' · ');
  }

  icono(s: Solicitud): string {
    return s.tipo === 'REABRIR_ACTA' ? 'lock_open' : 'percent';
  }

  etiquetaEstado(s: Solicitud): string {
    return { PENDIENTE: 'Pendiente', APROBADA: 'Aprobada', RECHAZADA: 'Rechazada', CANCELADA: 'Cancelada' }[s.estado];
  }

  efectoAlAprobar(s: Solicitud): string {
    return s.tipo === 'REABRIR_ACTA'
      ? 'El acta se reabre: el docente podrá corregir las notas y volver a cerrarla.'
      : 'El descuento se aplica a las pensiones pendientes del alumno (las pagadas no cambian).';
  }

  // ===== Resolver =====

  aprobar(s: Solicitud): void {
    Swal.fire({
      icon: 'question',
      title: `¿Aprobar? ${this.titulo(s)}`,
      text: this.efectoAlAprobar(s),
      input: 'textarea',
      inputLabel: 'Comentario para quien lo pidió (opcional)',
      inputAttributes: { maxlength: '500' },
      showCancelButton: true,
      confirmButtonText: 'Aprobar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#15803d',
    }).then(r => {
      if (!r.isConfirmed) return;
      this.resolver(s, this.solicitudService.aprobar(s.id_solicitud, r.value), 'Solicitud aprobada', 'No se pudo aprobar');
    });
  }

  rechazar(s: Solicitud): void {
    Swal.fire({
      icon: 'warning',
      title: `¿Rechazar? ${this.titulo(s)}`,
      input: 'textarea',
      inputLabel: 'Motivo del rechazo (lo verá quien lo pidió)',
      inputAttributes: { maxlength: '500' },
      inputValidator: (valor) => (valor ?? '').trim() ? null : 'Escribe el motivo del rechazo.',
      showCancelButton: true,
      confirmButtonText: 'Rechazar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#b91c1c',
    }).then(r => {
      if (!r.isConfirmed) return;
      this.resolver(s, this.solicitudService.rechazar(s.id_solicitud, r.value), 'Solicitud rechazada', 'No se pudo rechazar');
    });
  }

  private resolver(s: Solicitud, peticion: ReturnType<SolicitudService['aprobar']>, ok: string, error: string): void {
    this.procesando = s.id_solicitud;
    this.cdr.detectChanges();
    peticion.subscribe({
      next: (resp) => {
        this.procesando = null;
        this.solicitudes = this.solicitudes.map(x => x.id_solicitud === s.id_solicitud ? resp.data : x);
        this.cdr.detectChanges();
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: ok, showConfirmButton: false, timer: 2200 });
      },
      error: (err) => {
        this.procesando = null;
        this.cdr.detectChanges();
        notificarErrorAccion(err, error);
        this.cargar(); // pudo cambiar mientras tanto (otro admin la resolvió)
      },
    });
  }
}
