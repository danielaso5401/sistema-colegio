import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Usuario, nombreRol } from '../../models/usuario.model';
import { DialogoAccesible } from '../../shared/dialogo-accesible/dialogo-accesible';

@Component({
  selector: 'app-ver-usuario',
  standalone: true,
  imports: [CommonModule, MatIconModule, DialogoAccesible],
  templateUrl: './ver-usuario.html',
  styleUrls: ['./ver-usuario.css']
})
export class VerUsuario {
  readonly nombreRol = nombreRol;
  @Input() usuario!: Usuario;
  @Output() cerrar = new EventEmitter<void>();

  get nombreCompleto(): string {
    const nombre = `${this.usuario.first_name} ${this.usuario.last_name}`.trim();
    return nombre || this.usuario.username;
  }

  get iniciales(): string {
    const inicial1 = this.usuario.first_name?.charAt(0) || this.usuario.username.charAt(0);
    const inicial2 = this.usuario.last_name?.charAt(0) || '';
    return (inicial1 + inicial2).toUpperCase();
  }

  cerrarModal(): void {
    this.cerrar.emit();
  }
}