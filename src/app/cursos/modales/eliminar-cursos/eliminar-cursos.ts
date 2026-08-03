import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-eliminar-cursos',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule
  ],
  templateUrl: './eliminar-cursos.html',
  styleUrl: './eliminar-cursos.css'
})
export class EliminarCursos {

  constructor(
    public dialogRef: MatDialogRef<EliminarCursos>,
    @Inject(MAT_DIALOG_DATA) public curso: any
  ) {}

  cancelar(): void {
    this.dialogRef.close();
  }

  confirmar(): void {
    this.dialogRef.close(true);
  }

}