import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';

import { PeriodoService } from '../../services/periodo';
import { AccesoService } from '../../services/acceso';
import { EstadoPeriodo, PeriodoAcademico } from '../../models/periodo.model';
import { PeriodoModal, PeriodoModalData } from '../modales/periodo-modal/periodo-modal';

import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';
const ETIQUETA_ESTADO: Record<EstadoPeriodo, string> = {
  vigente: 'Vigente',
  proximo: 'Próximo',
  finalizado: 'Finalizado',
};

@Component({
  selector: 'app-lista-periodos',
  standalone: true,
  imports: [CommonModule, MatIconModule, Paginador, EstadoGrilla],
  templateUrl: './lista-periodos.html',
  styleUrl: './lista-periodos.css'
})
export class ListaPeriodos implements OnInit {

  // Paginación de la tabla (solo visual; ver shared/paginacion.ts)
  pag = new Paginacion();

  private periodoService = inject(PeriodoService);
  private dialog = inject(MatDialog);
  private cdr = inject(ChangeDetectorRef);
  accesoService = inject(AccesoService);

  cargando = true;
  error = '';
  periodos: PeriodoAcademico[] = [];

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.periodoService.listar().subscribe({
      next: (periodos) => {
        this.periodos = [...periodos].sort((a, b) => b.anio - a.anio);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudieron cargar los períodos.');
        this.cdr.detectChanges();
      }
    });
  }

  get periodoVigente(): PeriodoAcademico | undefined {
    return this.periodos.find(p => this.estado(p) === 'vigente');
  }

  get proximoPeriodo(): PeriodoAcademico | undefined {
    return [...this.periodos]
      .filter(p => this.estado(p) === 'proximo')
      .sort((a, b) => a.fecha_inicio.localeCompare(b.fecha_inicio))[0];
  }

  estado(p: PeriodoAcademico): EstadoPeriodo {
    return this.periodoService.estado(p);
  }

  etiquetaEstado(p: PeriodoAcademico): string {
    return ETIQUETA_ESTADO[this.estado(p)];
  }

  /** Semanas entre inicio y fin (incluidos), redondeado. */
  semanas(p: PeriodoAcademico): number {
    const dias = (Date.parse(p.fecha_fin) - Date.parse(p.fecha_inicio)) / 86_400_000 + 1;
    return Math.round(dias / 7);
  }

  /** % transcurrido del período vigente, para la barra de avance. */
  avance(p: PeriodoAcademico): number {
    const inicio = Date.parse(p.fecha_inicio);
    const fin = Date.parse(p.fecha_fin);
    const hoy = Date.parse(PeriodoService.hoyIso());
    if (fin <= inicio) return 100;
    return Math.min(100, Math.max(0, Math.round((hoy - inicio) / (fin - inicio) * 100)));
  }

  nuevo(): void {
    this.abrirModal(null);
  }

  editar(p: PeriodoAcademico): void {
    this.abrirModal(p);
  }

  private abrirModal(periodo: PeriodoAcademico | null): void {
    const ref = this.dialog.open<PeriodoModal, PeriodoModalData, boolean>(PeriodoModal, {
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
      data: { periodo, periodos: this.periodos }
    });

    ref.afterClosed().subscribe(guardado => {
      if (!guardado) return;
      Swal.fire({
        icon: 'success',
        title: periodo ? 'Período actualizado' : 'Período creado',
        showConfirmButton: false,
        timer: 1500
      });
      this.cargar();
    });
  }

  eliminar(p: PeriodoAcademico): void {
    Swal.fire({
      title: '¿Eliminar período?',
      text: `Se eliminará «${p.descripcion || p.anio}». Solo es posible si aún no tiene matrículas ni asignaciones docentes.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#dc2626'
    }).then(resultado => {
      if (!resultado.isConfirmed) return;

      this.periodoService.eliminar(p.id_periodo).subscribe({
        next: () => {
          Swal.fire({ icon: 'success', title: 'Período eliminado', showConfirmButton: false, timer: 1500 });
          this.cargar();
        },
        error: (err) => {
          notificarErrorAccion(err, 'No se pudo eliminar', 'Ocurrió un error al eliminar el período.');
        }
      });
    });
  }
}
