import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CrearUsuario } from './crear-usuario/crear-usuario';
import { ActualizarUsuario } from './actualizar-usuario/actualizar-usuario';
import { UsuariosService } from '../services/usuarios';
import { ROLES_USUARIO, Usuario, nombreRol } from '../models/usuario.model';
import { MatIconModule } from '@angular/material/icon';
import { VerUsuario } from './ver-usuario/ver-usuario';
import { MatDialog } from '@angular/material/dialog';
import { EliminarUsuario } from './eliminar-usuario/eliminar-usuario';
import { AuthService } from '../services/auth';
import { AccesoService } from '../services/acceso';
import Swal from 'sweetalert2';

import { Paginacion } from '../shared/paginacion';
import { Paginador } from '../shared/paginador/paginador';
@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, CrearUsuario, ActualizarUsuario, VerUsuario, Paginador],
  templateUrl: './usuarios.html',
  styleUrls: ['./usuarios.css']
})

export class Usuarios implements OnInit {

  readonly roles = ROLES_USUARIO;
  readonly nombreRol = nombreRol;

  // Paginación de la tabla (solo visual; ver shared/paginacion.ts)
  pag = new Paginacion();
  usuarios: Usuario[] = [];
  usuariosFiltrados: Usuario[] = [];
  mostrarModalVer = false;

  busqueda = '';
  filtroRol = '';
  filtroEstado = 'ACTIVO'; // por defecto solo los activos; "Todos los estados" muestra el resto

  mostrarModalCrear = false;
  mostrarModalEditar = false;
  usuarioSeleccionado: Usuario | null = null;

  constructor(
    private usuariosService: UsuariosService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private authService: AuthService,
    public accesoService: AccesoService,
  ) { }

  get esAdmin(): boolean {
    return this.authService.getUser()?.role === 'ADMIN';
  }

  ngOnInit(): void {
    this.cargarUsuarios();
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  cargarUsuarios(): void {
    this.usuariosService.getUsuarios().subscribe({
      next: (data) => {
        this.usuarios = data;
        this.aplicarFiltros();
        this.cdr.detectChanges();

      },
      error: (err) => console.error('Error al cargar usuarios', err)
    });
  }

  get totalUsuarios(): number { return this.usuarios.length; }
  get totalActivos(): number { return this.usuarios.filter(u => u.status === 'ACTIVO').length; }
  get totalInactivos(): number { return this.usuarios.filter(u => u.status === 'INACTIVO').length; }
  get totalAdministradores(): number { return this.usuarios.filter(u => u.role === 'ADMIN').length; }

  aplicarFiltros(): void {
    this.usuariosFiltrados = this.usuarios.filter(u => {
      const texto = this.busqueda.toLowerCase();
      const coincideBusqueda =
        u.first_name.toLowerCase().includes(texto) ||
        u.last_name.toLowerCase().includes(texto) ||
        u.username.toLowerCase().includes(texto) ||
        u.email.toLowerCase().includes(texto);

      const coincideRol = this.filtroRol ? u.role === this.filtroRol : true;
      const coincideEstado = this.filtroEstado
        ? (this.filtroEstado === 'ACTIVO' ? u.status === 'ACTIVO' : u.status === 'INACTIVO')
        : true;

      return coincideBusqueda && coincideRol && coincideEstado;
    });
  }

  // Modal Crear
  abrirModalCrear(): void {
    this.mostrarModalCrear = true;
  }

  cerrarModalCrear(): void {
    this.mostrarModalCrear = false;
  }

  onUsuarioCreado(): void {
    this.cerrarModalCrear();
    this.cargarUsuarios();
  }

  // Modal Editar
  abrirModalEditar(usuario: Usuario): void {
    this.usuarioSeleccionado = usuario;
    this.mostrarModalEditar = true;
  }

  cerrarModalEditar(): void {
    this.mostrarModalEditar = false;
    this.usuarioSeleccionado = null;
  }

  onUsuarioActualizado(): void {
    this.cerrarModalEditar();
    this.cargarUsuarios();
  }

  // Eliminar
  eliminarUsuario(usuario: Usuario): void {
    const dialogRef = this.dialog.open(EliminarUsuario, {
      width: '420px',
      data: usuario
    });

    dialogRef.afterClosed().subscribe((confirmado: boolean) => {
      if (confirmado) {
        // "Eliminar" en realidad desactiva al usuario (status -> INACTIVO), no lo borra
        // de verdad: por eso se recarga la lista desde el backend en vez de quitarlo del
        // arreglo local, así se ve de una vez marcado como INACTIVO (y no "desaparece y
        // vuelve" al refrescar la página más tarde).
        this.cargarUsuarios();
      }
    });
  }

  // Restablecer contraseña (solo ADMIN)
  restablecerPassword(usuario: Usuario): void {
    Swal.fire({
      title: '¿Restablecer contraseña?',
      html: `Se generará una contraseña nueva para <strong>${usuario.first_name} ${usuario.last_name}</strong> y se le enviará por correo a <strong>${usuario.email}</strong>.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, restablecer',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
    }).then((result) => {
      if (!result.isConfirmed || !usuario.id_user) return;

      this.usuariosService.restablecerPassword(usuario.id_user).subscribe({
        next: (res) => {
          if (res.success) {
            Swal.fire({
              title: 'Contraseña restablecida',
              html: `${res.message}${res.data ? `<br><br>Nueva contraseña: <code>${res.data.password_nueva}</code>` : ''}`,
              icon: 'success',
            });
          } else {
            Swal.fire({
              title: 'Contraseña restablecida, pero...',
              html: `${res.message}${res.data ? `<br><br>Nueva contraseña: <code>${res.data.password_nueva}</code>` : ''}`,
              icon: 'warning',
            });
          }
        },
        error: (err) => {
          Swal.fire('Error', err?.error?.message || 'No se pudo restablecer la contraseña.', 'error');
        },
      });
    });
  }

  verUsuario(usuario: Usuario): void {
    this.usuarioSeleccionado = usuario;
    this.mostrarModalVer = true;
  }
  cerrarModalVer(): void {
    this.mostrarModalVer = false;
    this.usuarioSeleccionado = null;
  }
}