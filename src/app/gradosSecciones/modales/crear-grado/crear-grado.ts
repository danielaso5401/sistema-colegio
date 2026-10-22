import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { CatalogoNivel } from '../../../models/academico.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

@Component({
  selector: 'app-crear-grado',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './crear-grado.html',
  styleUrl: './crear-grado.css'
})
export class CrearGrado implements OnInit {

  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  loading = false;
  errorMensaje = '';

  cargandoNiveles = true;
  errorNiveles = '';

  /** Sin el catálogo de niveles el formulario queda incompleto: no se permite guardar. */
  get datosListos(): boolean {
    return !this.cargandoNiveles && !this.errorNiveles;
  }
  niveles: CatalogoNivel[] = [];

  grado = {
    nombre: '',
    id_level: null as number | null
  };

  constructor(private dialogRef: MatDialogRef<CrearGrado>) {}

  ngOnInit(): void {
    this.cargarNiveles();
  }

  cargarNiveles(): void {
    this.cargandoNiveles = true;
    this.errorNiveles = '';
    this.errorMensaje = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    this.academicoService.getNiveles().subscribe({
      next: (niveles) => {
        this.niveles = niveles;
        this.cargandoNiveles = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoNiveles = false;
        this.errorNiveles = notificarErrorCarga(err, 'No se pudo cargar el catálogo de niveles.');
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.datosListos || !this.validarFormulario()) return;

    this.loading = true;
    this.errorMensaje = '';

    this.academicoService.crearGrado({
      nombre: this.grado.nombre.trim(),
      id_level: this.grado.id_level!
    }).subscribe({
      next: () => {
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al crear el grado. Intenta de nuevo.');
        console.error(err);
      }
    });
  }

  private validarFormulario(): boolean {
    if (!this.grado.nombre.trim()) {
      this.errorMensaje = 'El nombre del grado es obligatorio.';
      return false;
    }
    if (!this.grado.id_level) {
      this.errorMensaje = 'Selecciona el nivel al que pertenece el grado.';
      return false;
    }

    this.errorMensaje = '';
    return true;
  }
}
