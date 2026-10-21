import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import Swal from 'sweetalert2';

import { PeriodoService } from '../../services/periodo';
import { AccesoService } from '../../services/acceso';
import { EstadoPeriodo, PeriodoAcademico } from '../../models/periodo.model';
import { PeriodoModal, PeriodoModalData } from '../modales/periodo-modal/periodo-modal';
import { PlanCostosModal, PlanCostosModalData } from '../modales/plan-costos-modal/plan-costos-modal';
import { PromoverAlumnos, PromoverAlumnosData } from '../modales/promover-alumnos/promover-alumnos';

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

  /** Plan de costos anual del período (matrícula, pensión y descuento especial por nivel). Solo ADMIN. */
  planCostos(p: PeriodoAcademico): void {
    this.dialog.open<PlanCostosModal, PlanCostosModalData, boolean>(PlanCostosModal, {
      width: '760px',
      maxWidth: '95vw',
      data: { periodo: p },
    });
  }

  private abrirModal(periodo: PeriodoAcademico | null): void {
    const ref = this.dialog.open<PeriodoModal, PeriodoModalData, boolean | PeriodoAcademico>(PeriodoModal, {
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
      data: { periodo, periodos: this.periodos }
    });

    ref.afterClosed().subscribe(guardado => {
      if (!guardado) return;
      this.cargar();
      const creado = !periodo && typeof guardado === 'object' ? guardado : null;
      // Período nuevo con uno anterior: se ofrece pasar a los alumnos al grado siguiente.
      if (creado && this.puedePromover && this.periodos.some(p => p.fecha_inicio < creado.fecha_inicio)) {
        Swal.fire({
          icon: 'success',
          title: 'Período creado',
          text: `¿Quieres pasar ahora a los alumnos al siguiente grado en ${creado.anio}, conservando su sección? Podrás revisar la lista antes de confirmar.`,
          showCancelButton: true,
          confirmButtonText: 'Sí, promover alumnos',
          cancelButtonText: 'Más tarde',
        }).then(r => { if (r.isConfirmed) this.promover(creado); });
        return;
      }
      Swal.fire({
        icon: 'success',
        title: periodo ? 'Período actualizado' : 'Período creado',
        showConfirmButton: false,
        timer: 1500
      });
    });
  }

  tieneAnterior(p: PeriodoAcademico): boolean {
    return this.periodos.some(x => x.fecha_inicio < p.fecha_inicio);
  }

  /** Promover crea matrículas: hace falta poder crear períodos y alumnos (el ADMIN siempre puede). */
  get puedePromover(): boolean {
    return this.accesoService.esAdmin
      || (this.accesoService.puedeCrear('periodos') && this.accesoService.puedeCrear('estudiantes'));
  }

  /** Pasa a los alumnos del período anterior al grado siguiente de este período (misma sección). */
  promover(p: PeriodoAcademico): void {
    this.dialog.open<PromoverAlumnos, PromoverAlumnosData>(PromoverAlumnos, {
      width: '860px',
      maxWidth: '96vw',
      disableClose: true,
      data: { periodo: p, periodos: this.periodos },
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
