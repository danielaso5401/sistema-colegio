import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-eliminar-estudiante',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './eliminar-estudiante.html',
  styleUrl: './eliminar-estudiante.css'
})
export class EliminarEstudiante {
  constructor(
    public dialogRef: MatDialogRef<EliminarEstudiante>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  confirmar(): void {
    this.dialogRef.close(true); // Retorna verdadero para autorizar el borrado
  }

  cancelar(): void {
    this.dialogRef.close(false);
  }
}