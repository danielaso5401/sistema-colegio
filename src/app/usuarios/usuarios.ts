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
import { EstadoGrilla } from '../shared/estado-grilla/estado-grilla';
import { notificarErrorAccion, notificarErrorCarga } from '../shared/notificar-error';
@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, CrearUsuario, ActualizarUsuario, VerUsuario, Paginador, EstadoGrilla],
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
  cargando = true;
  error = '';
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

  /** `silencioso`: refresca sin mostrar el loader de la tabla (después de un cambio ya visible). */
  cargarUsuarios(silencioso = false): void {
    if (!silencioso) {
      this.cargando = true;
      this.error = '';
    }
    this.usuariosService.getUsuarios().subscribe({
      next: (data) => {
        this.usuarios = data;
        this.aplicarFiltros();
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        if (silencioso) return; // la fila ya muestra el cambio; no se reemplaza la tabla por un error
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudieron cargar los usuarios.');
        this.cdr.detectChanges();
      }
    });
  }

  get totalUsuarios(): number { return this.usuarios.length; }
  get totalActivos(): number { return this.usuarios.filter(u => u.status === 'ACTIVO').length; }
  get totalInactivos(): number { return this.usuarios.filter(u => u.status === 'INACTIVO').length; }
  get totalAdministradores(): number { return this.usuarios.filter(u => u.role === 'ADMIN').length; }

  // Fila resaltada un momento después de un cambio (p. ej. al desactivar), para ubicarla.
  filaResaltada: number | null = null;
  private resaltarFila(id: number): void {
    this.filaResaltada = id;
    this.cdr.detectChanges();
    setTimeout(() => {
      if (this.filaResaltada === id) {
        this.filaResaltada = null;
        this.cdr.detectChanges();
      }
    }, 2500);
  }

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
        // "Eliminar" en realidad desactiva al usuario (status -> INACTIVO), no lo borra.
        // El backend ya lo confirmó: se marca INACTIVO al instante en la fila (resaltada un
        // momento) y luego se refresca la lista en segundo plano, sin el loader de la tabla.
        this.usuarios = this.usuarios.map(u => u.id_user === usuario.id_user ? { ...u, status: 'INACTIVO' } : u);
        this.aplicarFiltros();
        this.resaltarFila(usuario.id_user!);
        Swal.fire({
          toast: true, position: 'top-end', icon: 'success', showConfirmButton: false, timer: 2500,
          title: `@${usuario.username} quedó desactivado`
        });
        this.cargarUsuarios(true);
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
          notificarErrorAccion(err, 'No se pudo restablecer la contraseña.');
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