import { Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Usuario } from '../../models/usuario.model';
import { UsuariosService } from '../../services/usuarios';

@Component({
  selector: 'app-eliminar-usuario',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './eliminar-usuario.html',
  styleUrls: ['./eliminar-usuario.css']
})
export class EliminarUsuario {
  eliminando = false;
  errorMensaje = '';

  constructor(
    private dialogRef: MatDialogRef<EliminarUsuario>,
    @Inject(MAT_DIALOG_DATA) public usuario: Usuario,
    private usuariosService: UsuariosService
  ) {}

  get nombreCompleto(): string {
    const nombre = `${this.usuario.first_name} ${this.usuario.last_name}`.trim();
    return nombre || this.usuario.username;
  }

  cerrarModal(): void {
    if (this.eliminando) return;
    this.dialogRef.close(false);
  }

  confirmarEliminacion(): void {
    this.eliminando = true;
    this.errorMensaje = '';
    this.usuariosService.eliminarUsuario(this.usuario.id_user!).subscribe({
      next: () => {
        this.eliminando = false;
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.eliminando = false;
        this.errorMensaje = 'Ocurrió un error al eliminar el usuario. Intenta de nuevo.';
        console.error(err);
      }
    });
  }
}