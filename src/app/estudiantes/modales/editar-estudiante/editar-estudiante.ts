import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-editar-estudiante',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './editar-estudiante.html',
  styleUrl: './editar-estudiante.css'
})
export class EditarEstudiante {
  grados: string[] = ['3ro', '4to', '5to'];
  secciones: string[] = ['A', 'B', 'C'];
  estados: string[] = ['Activo', 'Inactivo'];
  
  estudianteEditado: any;

  constructor(
    public dialogRef: MatDialogRef<EditarEstudiante>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    // Clonamos el objeto recibido para no alterar la fila de la tabla directamente antes de guardar
    this.estudianteEditado = { ...this.data };
  }

  guardar(): void {
    this.dialogRef.close(this.estudianteEditado);
  }

  cancelar(): void {
    this.dialogRef.close();
  }
}