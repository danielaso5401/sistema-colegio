import { ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { StudentService } from '../../../services/student';
import { Hermano, nombreHermano, ubicacionHermano } from '../../../models/hermano.model';

@Component({
  selector: 'app-ver-estudiante',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatTabsModule, MatProgressSpinnerModule],
  templateUrl: './ver-estudiante.html',
  styleUrl: './ver-estudiante.css'
})
export class VerEstudiante implements OnInit {

  private studentService = inject(StudentService);
  private cdr = inject(ChangeDetectorRef);

  apoderados: any[] = [];
  readonly nombreHermano = nombreHermano;
  readonly ubicacionHermano = ubicacionHermano;

  /** Hermanos que ya resolvió la lista (comparten apoderado). */
  get hermanos(): Hermano[] {
    return this.data?.hermanos ?? [];
  }
  cargandoApoderados = false;
  errorApoderados = '';

  constructor(
    public dialogRef: MatDialogRef<VerEstudiante>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    const id = this.data?.id ?? this.data?.id_estudiante;

    if (!id) {
      // Sin id no hay forma de pedir sus apoderados (p. ej. si el listado que abrió este
      // modal todavía no trae el id numérico del estudiante).
      this.errorApoderados = 'No se pudo identificar al estudiante para buscar sus apoderados.';
      return;
    }

    this.cargandoApoderados = true;
    this.studentService.getGuardians(id).subscribe({
      next: (resp) => {
        this.apoderados = resp?.data ?? [];
        this.cargandoApoderados = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar los apoderados del estudiante', err);
        this.errorApoderados = 'No se pudieron cargar los apoderados. Intenta nuevamente.';
        this.cargandoApoderados = false;
        this.cdr.detectChanges();
      }
    });
  }

  cerrar(): void {
    this.dialogRef.close();
  }
}
