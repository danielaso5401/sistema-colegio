import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { PeriodoService } from '../../../services/periodo';
import { AcademicoService } from '../../../services/academico';
import { MESES, PeriodoAcademico, PlanCostos, PlanCostosPayload } from '../../../models/periodo.model';
import { erroresDeCampo, mensajeErrorHttp, notificarErrorAccion, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

export interface PlanCostosModalData {
  periodo: PeriodoAcademico;
}

/** Un nivel con su plan (o vacío si aún no lo tiene) y el estado de su tarjeta. */
interface FilaNivel {
  id_nivel: number;
  nivel: string;
  existe: boolean;
  form: PlanCostosPayload;
  guardando: boolean;
  errores: Record<string, string>;
}

/**
 * Plan de costos anual del período, por nivel: matrícula, pensión mensual, meses de cobro y rango
 * del descuento especial. Solo lo usa el ADMIN (el backend también lo exige).
 */
@Component({
  selector: 'app-plan-costos-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './plan-costos-modal.html',
  styleUrl: './plan-costos-modal.css',
})
export class PlanCostosModal implements OnInit {
  private dialogRef = inject(MatDialogRef<PlanCostosModal>);
  readonly data = inject<PlanCostosModalData>(MAT_DIALOG_DATA);
  private periodoService = inject(PeriodoService);
  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  readonly MESES = MESES;
  filas: FilaNivel[] = [];
  cargando = true;
  error = '';
  /** Algo se guardó o quitó: la lista de períodos no cambia, pero se avisa al cerrar. */
  private huboCambios = false;

  /** Meses del período en los que se puede cobrar pensión (1..12). */
  get mesesDelPeriodo(): number[] {
    const inicio = new Date(this.data.periodo.fecha_inicio + 'T00:00:00');
    const fin = new Date(this.data.periodo.fecha_fin + 'T00:00:00');
    const ultimo = fin.getFullYear() === inicio.getFullYear() ? fin.getMonth() + 1 : 12;
    return Array.from({ length: ultimo - inicio.getMonth() }, (_, i) => inicio.getMonth() + 1 + i);
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      planes: this.periodoService.obtenerPlanCostos(this.data.periodo.id_periodo),
    }).subscribe({
      next: ({ niveles, planes }) => {
        const porNivel = new Map(planes.map(p => [p.id_nivel, p]));
        this.filas = (niveles ?? []).map(n => this.fila(n.id, n.nombre, porNivel.get(n.id)));
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudo cargar el plan de costos.');
        this.cdr.detectChanges();
      },
    });
  }

  private fila(id: number, nombre: string, plan?: PlanCostos): FilaNivel {
    const meses = this.mesesDelPeriodo;
    return {
      id_nivel: id,
      nivel: nombre,
      existe: !!plan,
      guardando: false,
      errores: {},
      form: plan ? {
        monto_matricula: Number(plan.monto_matricula), monto_pension: Number(plan.monto_pension),
        mes_primera_pension: plan.mes_primera_pension, mes_ultima_pension: plan.mes_ultima_pension,
        descuento_minimo: Number(plan.descuento_minimo), descuento_maximo: Number(plan.descuento_maximo),
      } : {
        // Sugerencia: pensiones durante todo el período, sin descuento definido aún.
        monto_matricula: null, monto_pension: null,
        mes_primera_pension: meses[0] ?? 3, mes_ultima_pension: meses[meses.length - 1] ?? 12,
        descuento_minimo: 0, descuento_maximo: 0,
      },
    };
  }

  // ===== Cálculos (se ven mientras se escribe) =====

  numeroPensiones(f: FilaNivel): number {
    const { mes_primera_pension: a, mes_ultima_pension: b } = f.form;
    return a && b && b >= a ? b - a + 1 : 0;
  }

  costoAnual(f: FilaNivel): number | null {
    const { monto_matricula: m, monto_pension: p } = f.form;
    if (m == null || p == null) return null;
    return Number(m) + Number(p) * this.numeroPensiones(f);
  }

  pensionConDescuento(f: FilaNivel, porcentaje: number | null): number | null {
    if (f.form.monto_pension == null || porcentaje == null) return null;
    return Math.round(Number(f.form.monto_pension) * (100 - Number(porcentaje))) / 100;
  }

  // ===== Acciones =====

  guardar(f: FilaNivel): void {
    if (f.guardando) return;
    f.guardando = true;
    f.errores = {};
    this.periodoService.guardarPlanNivel(this.data.periodo.id_periodo, f.id_nivel, f.form).subscribe({
      next: () => {
        f.guardando = false;
        f.existe = true;
        this.huboCambios = true;
        this.cdr.detectChanges();
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
                    title: `Plan de ${f.nivel} guardado` });
      },
      error: (err) => {
        f.guardando = false;
        f.errores = erroresDeCampo(err);
        if (!Object.keys(f.errores).length) f.errores = { general: mensajeErrorHttp(err, 'No se pudo guardar el plan.') };
        this.cdr.detectChanges();
      },
    });
  }

  quitar(f: FilaNivel): void {
    Swal.fire({
      icon: 'warning',
      title: `¿Quitar el plan de ${f.nivel}?`,
      text: 'Los cobros ya generados no cambian; solo dejará de sugerirse este monto al generar cobros nuevos.',
      showCancelButton: true,
      confirmButtonText: 'Sí, quitar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#b91c1c',
    }).then(r => {
      if (!r.isConfirmed) return;
      f.guardando = true;
      this.cdr.detectChanges();
      this.periodoService.eliminarPlanNivel(this.data.periodo.id_periodo, f.id_nivel).subscribe({
        next: () => {
          const vacia = this.fila(f.id_nivel, f.nivel);
          Object.assign(f, vacia);
          this.huboCambios = true;
          this.cdr.detectChanges();
        },
        error: (err) => {
          f.guardando = false;
          this.cdr.detectChanges();
          notificarErrorAccion(err, 'No se pudo quitar el plan');
        },
      });
    });
  }

  cerrar(): void {
    this.dialogRef.close(this.huboCambios);
  }
}
