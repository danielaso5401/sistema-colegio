import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import Swal from 'sweetalert2';

import { NotaService } from '../../../services/nota';
import { Bimestre, ConfiguracionEvaluacion } from '../../../models/nota.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

export interface ConfigurarEvaluacionesData {
  idCurso: number;
  nombreCurso: string;
  bimestre: Bimestre;
  nombreBimestre: string;
}

interface FilaEvaluacion {
  codigo: string;
  nombre: string;
  peso: number | null;
}

const CODIGO_VALIDO = /^[A-Z0-9_]{1,20}$/;

@Component({
  selector: 'app-configurar-evaluaciones',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './configurar-evaluaciones.html',
  styleUrl: './configurar-evaluaciones.css'
})
export class ConfigurarEvaluaciones implements OnInit {

  private notaService = inject(NotaService);
  private cdr = inject(ChangeDetectorRef);

  cargando = true;
  // Si no se pudo leer la configuración actual no se permite guardar (se pisarían los pesos reales).
  errorCarga = '';
  guardando = false;
  errorMensaje = '';

  filas: FilaEvaluacion[] = [];

  constructor(
    private dialogRef: MatDialogRef<ConfigurarEvaluaciones, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: ConfigurarEvaluacionesData
  ) {}

  ngOnInit(): void {
    this.cargarConfiguracion();
  }

  cargarConfiguracion(): void {
    this.cargando = true;
    this.errorCarga = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    this.notaService.obtenerConfiguracion(this.data.idCurso, this.data.bimestre).subscribe({
      next: (resp) => {
        const existentes = resp.data ?? [];
        this.filas = existentes.length > 0
          ? existentes.map(c => ({ codigo: c.codigo, nombre: c.nombre, peso: Number(c.peso) }))
          : [
              { codigo: 'EC1', nombre: 'Evaluación continua 1', peso: 20 },
              { codigo: 'EC2', nombre: 'Evaluación continua 2', peso: 20 },
              { codigo: 'EXAMEN', nombre: 'Examen bimestral', peso: 60 }
            ];
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.errorCarga = notificarErrorCarga(err, 'No se pudo cargar la configuración de evaluaciones.');
        this.cdr.detectChanges();
      }
    });
  }

  get total(): number {
    return this.filas.reduce((acc, f) => acc + (Number(f.peso) || 0), 0);
  }

  get totalValido(): boolean {
    return Math.abs(this.total - 100) < 0.001;
  }

  get puedeGuardar(): boolean {
    return !this.guardando && !this.errorCarga && this.filas.length > 0 && this.totalValido && this.filas.every(f => this.codigoValido(f.codigo) && (Number(f.peso) || 0) > 0);
  }

  codigoValido(codigo: string): boolean {
    return CODIGO_VALIDO.test((codigo ?? '').trim().toUpperCase());
  }

  agregarFila(): void {
    const siguiente = this.filas.filter(f => /^EC\d+$/.test(f.codigo)).length + 1;
    const codigo = this.filas.some(f => f.codigo === 'EXAMEN') ? `EC${siguiente}` : 'EXAMEN';
    this.filas.push({
      codigo,
      nombre: codigo === 'EXAMEN' ? 'Examen bimestral' : `Evaluación continua ${siguiente}`,
      peso: null
    });
  }

  quitarFila(index: number): void {
    this.filas.splice(index, 1);
  }

  repartirEquitativo(): void {
    if (this.filas.length === 0) return;
    const base = Math.floor((100 / this.filas.length) * 100) / 100;
    this.filas.forEach((f, i) => {
      f.peso = i === this.filas.length - 1 ? Math.round((100 - base * (this.filas.length - 1)) * 100) / 100 : base;
    });
  }

  guardar(): void {
    if (!this.puedeGuardar) return;

    this.guardando = true;
    this.errorMensaje = '';

    this.notaService.guardarConfiguracion({
      id_curso: this.data.idCurso,
      bimestre: this.data.bimestre,
      componentes: this.filas.map(f => ({
        codigo: f.codigo.trim().toUpperCase(),
        nombre: f.nombre.trim() || f.codigo.trim().toUpperCase(),
        peso: Number(f.peso)
      }))
    }).subscribe({
      next: () => {
        this.guardando = false;
        Swal.fire({ icon: 'success', title: 'Evaluaciones guardadas', timer: 1500, showConfirmButton: false });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando = false;
        const errores = err?.error?.errors;
        this.errorMensaje = (errores && (errores.componentes?.[0] ?? Object.values(errores)[0]))
          || err?.error?.message
          || 'No se pudo guardar la configuración.';
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    if (this.guardando) return;
    this.dialogRef.close(false);
  }
}
