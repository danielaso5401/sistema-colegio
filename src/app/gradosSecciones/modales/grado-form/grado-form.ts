import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { CatalogoNivel } from '../../../models/academico.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';
import { gradosFaltantes } from '../../estructura';

/** Sin id_grado: crear (opcionalmente con el nivel ya elegido). Con id_grado: editar. */
export interface GradoFormData {
  id_grado?: number;
  nombre?: string;
  id_level?: number | null;
  /** Nombres de los grados que ya existen por nivel, para sugerir los que faltan. */
  gradosPorNivel?: Record<number, string[]>;
}

@Component({
  selector: 'app-grado-form',
  standalone: true,
  imports: [FormsModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './grado-form.html',
  styleUrl: '../modal.css'
})
export class GradoForm implements OnInit {

  private academicoService = inject(AcademicoService);
  private dialogRef = inject(MatDialogRef<GradoForm>);
  private cdr = inject(ChangeDetectorRef);
  data: GradoFormData = inject(MAT_DIALOG_DATA, { optional: true }) ?? {};

  readonly edicion = this.data.id_grado != null;
  guardando = false;
  errorMensaje = '';
  cargandoNiveles = true;
  errorNiveles = '';
  niveles: CatalogoNivel[] = [];
  /** Grados de la estructura que el nivel elegido aún no tiene (solo al crear). */
  sugerencias: string[] = [];

  grado = { nombre: this.data.nombre ?? '', id_level: this.data.id_level ?? null as number | null };

  get datosListos(): boolean {
    return !this.cargandoNiveles && !this.errorNiveles;
  }

  ngOnInit(): void {
    this.cargarNiveles();
  }

  cargarNiveles(): void {
    this.cargandoNiveles = true;
    this.errorNiveles = '';
    this.cdr.markForCheck();
    this.academicoService.getNiveles().subscribe({
      next: (niveles) => {
        this.niveles = niveles;
        this.cargandoNiveles = false;
        this.actualizarSugerencias();
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.cargandoNiveles = false;
        this.errorNiveles = notificarErrorCarga(err, 'No se pudo cargar el catálogo de niveles.');
        this.cdr.markForCheck();
      }
    });
  }

  actualizarSugerencias(): void {
    const nivel = this.niveles.find(n => n.id === this.grado.id_level);
    this.sugerencias = !this.edicion && nivel
      ? gradosFaltantes(nivel.nombre, this.data.gradosPorNivel?.[nivel.id] ?? [])
      : [];
  }

  usarSugerencia(nombre: string): void {
    this.grado.nombre = nombre;
  }

  cancelar(): void {
    if (!this.guardando) this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos || !this.validar()) return;
    this.guardando = true;
    this.errorMensaje = '';
    const payload = { nombre: this.grado.nombre.trim(), id_level: this.grado.id_level! };
    const peticion = this.edicion
      ? this.academicoService.actualizarGrado(this.data.id_grado!, payload)
      : this.academicoService.crearGrado(payload);
    peticion.subscribe({
      next: () => this.dialogRef.close(true),
      error: (err) => {
        this.guardando = false;
        this.errorMensaje = mensajeErrorHttp(err, `No se pudo ${this.edicion ? 'actualizar' : 'crear'} el grado. Intenta de nuevo.`);
        this.cdr.markForCheck();
      }
    });
  }

  private validar(): boolean {
    if (!this.grado.nombre.trim()) this.errorMensaje = 'El nombre del grado es obligatorio.';
    else if (!this.grado.id_level) this.errorMensaje = 'Selecciona el nivel al que pertenece el grado.';
    else this.errorMensaje = '';
    return !this.errorMensaje;
  }
}
