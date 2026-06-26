import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-ver-estudiante',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './ver-estudiante.html',
  styleUrl: './ver-estudiante.css'
})
export class VerEstudiante {
  constructor(
    public dialogRef: MatDialogRef<VerEstudiante>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  cerrar(): void {
    this.dialogRef.close();
  }
}