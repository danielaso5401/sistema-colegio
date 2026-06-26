import { Component, EventEmitter, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-edita-grado',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './edita-grado.html',
  styleUrls: ['./edita-grado.css']
})
export class EditaGrado implements OnInit {
  @Input() gradoDataInput: any;
  @Output() statusModal = new EventEmitter<boolean>();
  @Output() gradoActualizado = new EventEmitter<any>();

  grado = { id: null, nombre: '', nivel: '' };

  ngOnInit() {
    if (this.gradoDataInput) {
      this.grado = { ...this.gradoDataInput };
    }
  }

  closeModal() {
    this.statusModal.emit(false);
  }

  onSubmit() {
    if (this.grado.nombre && this.grado.nivel) {
      this.gradoActualizado.emit(this.grado);
      this.closeModal();
    }
  }
}