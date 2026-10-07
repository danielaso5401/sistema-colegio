import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AcademicoService } from '../../../services/academico';
import { CatalogoNivel } from '../../../models/academico.model';

export interface EditaGradoData {
  id_grado: number;
  nombre: string;
  id_level: number;
}

@Component({
  selector: 'app-edita-grado',
  standalone: true,
  imports: [CommonModule, FormsModule, MatProgressSpinnerModule],
  templateUrl: './edita-grado.html',
  styleUrl: './edita-grado.css'
})
export class EditaGrado implements OnInit {

  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  loading = false;
  errorMensaje = '';

  cargandoNiveles = true;
  niveles: CatalogoNivel[] = [];

  grado = {
    nombre: '',
    id_level: null as number | null
  };

  constructor(
    private dialogRef: MatDialogRef<EditaGrado>,
    @Inject(MAT_DIALOG_DATA) public data: EditaGradoData
  ) {}

  ngOnInit(): void {
    this.grado = { nombre: this.data.nombre, id_level: this.data.id_level };

    this.academicoService.getNiveles().subscribe({
      next: (niveles) => {
        this.niveles = niveles;
        this.cargandoNiveles = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el catálogo de niveles', err);
        this.cargandoNiveles = false;
        this.errorMensaje = 'No se pudo cargar el catálogo de niveles. Cierra e intenta de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    if (this.loading) return;
    this.dialogRef.close(false);
  }

  guardar(): void {
    if (!this.validarFormulario()) return;

    this.loading = true;
    this.errorMensaje = '';

    this.academicoService.actualizarGrado(this.data.id_grado, {
      nombre: this.grado.nombre.trim(),
      id_level: this.grado.id_level!
    }).subscribe({
      next: () => {
        this.loading = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.loading = false;
        this.errorMensaje = err?.error?.message || 'Ocurrió un error al actualizar el grado. Intenta de nuevo.';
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
