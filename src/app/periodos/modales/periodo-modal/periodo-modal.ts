import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PeriodoService } from '../../../services/periodo';
import { PeriodoAcademico, PeriodoPayload } from '../../../models/periodo.model';

export interface PeriodoModalData {
  periodo: PeriodoAcademico | null;   // null = crear
  periodos: PeriodoAcademico[];       // todos los existentes, para validar año y cruces
}

// Año escolar típico en Perú: inicia en marzo y termina en diciembre. Solo es la sugerencia
// inicial; el usuario puede cambiar las fechas.
const INICIO_SUGERIDO = '03-01';
const FIN_SUGERIDO = '12-20';

@Component({
  selector: 'app-periodo-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule],
  templateUrl: './periodo-modal.html',
  styleUrl: './periodo-modal.css'
})
export class PeriodoModal {

  private periodoService = inject(PeriodoService);

  readonly esEdicion: boolean;
  loading = false;
  errorMensaje = '';

  form: PeriodoPayload;

  // Mientras el usuario no toque la descripción o las fechas, se recalculan al cambiar el año.
  private descripcionManual = false;
  private fechasManuales = false;

  constructor(
    private dialogRef: MatDialogRef<PeriodoModal, boolean | PeriodoAcademico>,
    @Inject(MAT_DIALOG_DATA) public data: PeriodoModalData
  ) {
    this.esEdicion = !!data.periodo;

    if (data.periodo) {
      const p = data.periodo;
      this.form = {
        anio: p.anio,
        descripcion: p.descripcion ?? '',
        fecha_inicio: p.fecha_inicio,
        fecha_fin: p.fecha_fin
      };
      this.descripcionManual = this.fechasManuales = true;
    } else {
      const anio = this.anioSugerido();
      this.form = {
        anio,
        descripcion: `Año Escolar ${anio}`,
        fecha_inicio: `${anio}-${INICIO_SUGERIDO}`,
        fecha_fin: `${anio}-${FIN_SUGERIDO}`
      };
    }
  }

  /** El año siguiente al último registrado; si no hay ninguno, el año actual. */
  private anioSugerido(): number {
    const anios = this.data.periodos.map(p => p.anio).filter(a => !!a);
    return anios.length ? Math.max(...anios) + 1 : new Date().getFullYear();
  }

  onAnioCambiado(): void {
    const anio = this.form.anio;
    if (!anio || anio < 2000 || anio > 2100) return;
    if (!this.descripcionManual) this.form.descripcion = `Año Escolar ${anio}`;
    if (!this.fechasManuales) {
      this.form.fecha_inicio = `${anio}-${INICIO_SUGERIDO}`;
      this.form.fecha_fin = `${anio}-${FIN_SUGERIDO}`;
    }
  }

  onDescripcionEditada(): void {
    this.descripcionManual = true;
  }

  onFechaEditada(): void {
    this.fechasManuales = true;
  }

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.validarFormulario()) return;

    const payload: PeriodoPayload = {
      anio: Number(this.form.anio),
      descripcion: this.form.descripcion.trim(),
      fecha_inicio: this.form.fecha_inicio,
      fecha_fin: this.form.fecha_fin
    };

    this.loading = true;
    this.errorMensaje = '';

    const peticion = this.esEdicion
      ? this.periodoService.actualizar(this.data.periodo!.id_periodo, payload)
      : this.periodoService.crear(payload);

    peticion.subscribe({
      // Cierra con el período guardado: al crear uno, la lista ofrece promover a los alumnos.
      next: (resp) => {
        this.loading = false;
        this.dialogRef.close(resp?.data ?? true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = this.periodoService.mensajeError(err, 'Ocurrió un error al guardar el período. Intenta de nuevo.');
      }
    });
  }

  // Las mismas reglas que valida el backend (AcademicPeriodService), para avisar antes de enviar.
  private validarFormulario(): boolean {
    const { anio, fecha_inicio, fecha_fin } = this.form;
    const otros = this.data.periodos.filter(p => p.id_periodo !== this.data.periodo?.id_periodo);

    if (!anio || anio < 2000 || anio > 2100) {
      this.errorMensaje = 'Ingresa un año válido.';
      return false;
    }
    if (!fecha_inicio || !fecha_fin) {
      this.errorMensaje = 'Las fechas de inicio y fin son obligatorias.';
      return false;
    }
    if (fecha_fin < fecha_inicio) {
      this.errorMensaje = 'La fecha de fin no puede ser anterior a la fecha de inicio.';
      return false;
    }
    if (Number(fecha_inicio.slice(0, 4)) !== Number(anio)) {
      this.errorMensaje = `La fecha de inicio debe estar dentro del año ${anio}.`;
      return false;
    }
    if (otros.some(p => p.anio === Number(anio))) {
      this.errorMensaje = `Ya existe un período para el año ${anio}.`;
      return false;
    }
    const cruce = otros.find(p => p.fecha_inicio <= fecha_fin && p.fecha_fin >= fecha_inicio);
    if (cruce) {
      this.errorMensaje = `Las fechas se cruzan con el período «${cruce.descripcion || cruce.anio}».`;
      return false;
    }

    this.errorMensaje = '';
    return true;
  }
}
