import { ChangeDetectorRef, Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Usuario } from '../../models/usuario.model';
import { UsuariosService } from '../../services/usuarios';
import { mensajeErrorHttp } from '../../shared/notificar-error';

@Component({
  selector: 'app-eliminar-usuario',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './eliminar-usuario.html',
  styleUrls: ['./eliminar-usuario.css']
})
export class EliminarUsuario {
  eliminando = false;
  errorMensaje = '';

  // La app no usa zone.js: sin esto, al fallar se quedaba en "Desactivando..." sin mostrar el error.
  private cdr = inject(ChangeDetectorRef);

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
    if (this.eliminando) return;
    this.eliminando = true;
    this.errorMensaje = '';
    // Mientras se desactiva no se puede cerrar el modal (ni con Esc ni haciendo clic afuera).
    this.dialogRef.disableClose = true;
    this.cdr.detectChanges();

    this.usuariosService.eliminarUsuario(this.usuario.id_user!).subscribe({
      next: () => {
        // Se cierra recién cuando el backend confirmó: la lista lo marca como INACTIVO al instante.
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.eliminando = false;
        this.dialogRef.disableClose = false;
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al desactivar el usuario. Intenta de nuevo.');
        console.error(err);
        this.cdr.detectChanges();
      }
    });
  }
}