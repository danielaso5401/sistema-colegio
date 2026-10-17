import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

import { LibretaAlumnoView } from '../../libreta-alumno/libreta-alumno';
import { Bimestre, LibretaAlumno } from '../../../models/nota.model';

export interface NotasAlumnoData {
  idMatricula: number;
  nombre: string;
  // Curso/bimestre que se está viendo en la grilla, para resaltarlos en la libreta.
  idCurso?: number | null;
  bimestre?: Bimestre | null;
}

@Component({
  selector: 'app-notas-alumno',
  standalone: true,
  imports: [CommonModule, LibretaAlumnoView],
  templateUrl: './notas-alumno.html',
  styleUrl: './notas-alumno.css'
})
export class NotasAlumno {

  // La llena la libreta al cargar, para mostrar código, grado y sección en la cabecera.
  libreta: LibretaAlumno | null = null;

  constructor(
    private dialogRef: MatDialogRef<NotasAlumno>,
    @Inject(MAT_DIALOG_DATA) public data: NotasAlumnoData
  ) {}

  cerrar(): void {
    this.dialogRef.close();
  }
}
