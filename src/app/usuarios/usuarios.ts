import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CrearUsuario } from './crear-usuario/crear-usuario';
import { ActualizarUsuario } from './actualizar-usuario/actualizar-usuario';
import { UsuariosService } from '../services/usuarios';
import { Usuario } from '../models/usuario.model';
import { MatIconModule } from '@angular/material/icon';
import { VerUsuario } from './ver-usuario/ver-usuario';
import { MatDialog } from '@angular/material/dialog';
import { EliminarUsuario } from './eliminar-usuario/eliminar-usuario';

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, CrearUsuario, ActualizarUsuario, VerUsuario],
  templateUrl: './usuarios.html',
  styleUrls: ['./usuarios.css']
})

export class Usuarios implements OnInit {
  usuarios: Usuario[] = [];
  usuariosFiltrados: Usuario[] = [];
  mostrarModalVer = false;

  busqueda = '';
  filtroRol = '';
  filtroEstado = '';

  mostrarModalCrear = false;
  mostrarModalEditar = false;
  usuarioSeleccionado: Usuario | null = null;

  constructor(private usuariosService: UsuariosService, private cdr: ChangeDetectorRef, private dialog: MatDialog) { }

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.usuariosService.getUsuarios().subscribe({
      next: (data) => {
        this.usuarios = data;
        this.usuariosFiltrados = data;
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
        this.usuarios = this.usuarios.filter(u => u.id_user !== usuario.id_user);
        this.usuariosFiltrados = this.usuariosFiltrados.filter(u => u.id_user !== usuario.id_user);
        console.log('Registro eliminado correctamente.');
        this.cdr.detectChanges();
      }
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