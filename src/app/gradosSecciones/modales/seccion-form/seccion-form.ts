import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { ProfesoresService } from '../../../services/profesores';
import { Profesor } from '../../../models/profesor.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';
import { siguienteLetra } from '../../estructura';

export const CAPACIDAD_POR_DEFECTO = 30;

/** Sin id_seccion: crear en el grado. Con id_seccion: editar. */
export interface SeccionFormData {
  id_grado: number;
  gradoNombre: string;
  /** Nombres de las secciones que ya tiene el grado (sin la que se edita). */
  nombresUsados: string[];
  id_seccion?: number;
  nombre?: string;
  capacidad?: number;
  id_tutor?: number | null;
  /** Alumnos matriculados hoy en la sección: la capacidad no debería quedar por debajo. */
  matriculados?: number;
}

@Component({
  selector: 'app-seccion-form',
  standalone: true,
  imports: [FormsModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './seccion-form.html',
  styleUrl: '../modal.css'
})
export class SeccionForm implements OnInit {

  private academicoService = inject(AcademicoService);
  private profesoresService = inject(ProfesoresService);
  private dialogRef = inject(MatDialogRef<SeccionForm>);
  private cdr = inject(ChangeDetectorRef);
  data: SeccionFormData = inject(MAT_DIALOG_DATA);

  readonly edicion = this.data.id_seccion != null;
  guardando = false;
  errorMensaje = '';
  cargandoProfesores = true;
  errorProfesores = '';
  profesores: Profesor[] = [];

  seccion = {
    nombre: this.data.nombre ?? siguienteLetra(this.data.nombresUsados),
    capacidad: this.data.capacidad ?? CAPACIDAD_POR_DEFECTO,
    id_tutor: this.data.id_tutor ?? null as number | null
  };

  get datosListos(): boolean {
    return !this.cargandoProfesores && !this.errorProfesores;
  }

  ngOnInit(): void {
    this.cargarProfesores();
  }

  cargarProfesores(): void {
    this.cargandoProfesores = true;
    this.errorProfesores = '';
    this.cdr.markForCheck();
    this.profesoresService.getProfesores().subscribe({
      next: (profesores) => {
        this.profesores = [...profesores].sort((a, b) =>
          `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`, 'es'));
        this.cargandoProfesores = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.cargandoProfesores = false;
        this.errorProfesores = notificarErrorCarga(err, 'No se pudo cargar la lista de profesores para el tutor.');
        this.cdr.markForCheck();
      }
    });
  }

  cancelar(): void {
    if (!this.guardando) this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos || !this.validar()) return;
    this.guardando = true;
    this.errorMensaje = '';
    const payload = { nombre: this.seccion.nombre.trim().toUpperCase(), capacidad: this.seccion.capacidad, id_tutor: this.seccion.id_tutor };
    const peticion = this.edicion
      ? this.academicoService.actualizarSeccion(this.data.id_seccion!, payload)
      : this.academicoService.crearSeccion({ id_grado: this.data.id_grado, ...payload });
    peticion.subscribe({
      next: () => this.dialogRef.close(true),
      error: (err) => {
        this.guardando = false;
        this.errorMensaje = mensajeErrorHttp(err, `No se pudo ${this.edicion ? 'actualizar' : 'crear'} la sección. Intenta de nuevo.`);
        this.cdr.markForCheck();
      }
    });
  }

  private validar(): boolean {
    const nombre = this.seccion.nombre.trim().toUpperCase();
    const usados = this.data.nombresUsados.map(n => n.trim().toUpperCase());
    if (!nombre) this.errorMensaje = 'El nombre de la sección es obligatorio.';
    else if (usados.includes(nombre)) this.errorMensaje = `${this.data.gradoNombre} ya tiene una sección "${nombre}".`;
    else if (!this.seccion.capacidad || this.seccion.capacidad < 1) this.errorMensaje = 'La capacidad debe ser un número mayor a 0.';
    else if (this.seccion.capacidad < (this.data.matriculados ?? 0)) {
      this.errorMensaje = `La sección ya tiene ${this.data.matriculados} alumnos matriculados; la capacidad no puede ser menor.`;
    } else this.errorMensaje = '';
    return !this.errorMensaje;
  }
}
