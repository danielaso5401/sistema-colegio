import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-crear-grado',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './crear-grado.html',
  styleUrls: ['./crear-grado.css']
})
export class CrearGrado {
  @Output() statusModal = new EventEmitter<boolean>();
  @Output() gradoCreado = new EventEmitter<{ nombre: string, nivel: string }>();

  grado = {
    nombre: '',
    nivel: ''
  };

  closeModal() {
    this.statusModal.emit(false);
  }

  onSubmit() {
    if (this.grado.nombre && this.grado.nivel) {
      this.gradoCreado.emit(this.grado);
      this.closeModal();
    }
  }
}