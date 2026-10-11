import { Component, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Usuario } from '../../models/usuario.model';
import { UsuariosService } from '../../services/usuarios';
import { PermisoService } from '../../services/permiso';
import { PermisoModulo } from '../../models/permiso.model';
import { PermisosGrid } from '../permisos-grid/permisos-grid';

@Component({
  selector: 'app-actualizar-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, PermisosGrid],
  templateUrl: './actualizar-usuario.html',
  styleUrls: ['./actualizar-usuario.css']
})
export class ActualizarUsuario implements OnInit {
  @Input() usuario!: Usuario;
  @Output() cerrar = new EventEmitter<void>();
  @Output() usuarioActualizado = new EventEmitter<void>();
  @ViewChild(PermisosGrid) permisosGrid?: PermisosGrid;

  mostrarPassword = false;
  enviando = false;
  errorMensaje = '';
  form!: FormGroup;
  permisosGuardados: PermisoModulo[] = [];

  constructor(
    private fb: FormBuilder,
    private usuariosService: UsuariosService,
    private permisoService: PermisoService
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      first_name: [this.usuario.first_name],
      last_name: [this.usuario.last_name],
      email: [this.usuario.email, [Validators.required, Validators.email]],
      username: [this.usuario.username, Validators.required],
      // Contraseña opcional al actualizar
      password: ['', [Validators.minLength(8)]],
      role: [this.usuario.role, Validators.required],
      status: [this.usuario.status, Validators.required],
      id_organization: [this.usuario.id_organization, Validators.required]
    });

    if (this.usuario.id_user) {
      this.permisoService.obtenerPermisosUsuario(this.usuario.id_user).subscribe({
        next: (resp) => { this.permisosGuardados = resp.data?.permisos ?? []; },
        error: (err) => console.error('No se pudieron cargar los permisos actuales', err)
      });
    }
  }

  get payload() {
    const v = this.form.value;
    const data: any = {
      first_name: v.first_name,
      last_name: v.last_name,
      email: v.email,
      username: v.username,
      role: v.role,
      status: v.status,
      id_organization: v.id_organization
    };
    if (v.password) {
      data.password = v.password;
    }
    return data;
  }

  togglePassword(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }

  generarPassword(): void {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let generada = '';
    for (let i = 0; i < 10; i++) {
      generada += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    this.form.patchValue({ password: generada });
  }

  cerrarModal(): void {
    this.cerrar.emit();
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando = true;
    this.errorMensaje = '';
    this.usuariosService.actualizarUsuario(this.usuario.id_user!, this.payload).subscribe({
      next: () => {
        const idUsuario = this.usuario.id_user!;
        const permisos = this.form.value.role === 'ADMIN' ? [] : (this.permisosGrid?.obtenerValor() ?? []);

        this.permisoService.guardarPermisosUsuario(idUsuario, permisos).subscribe({
          next: () => { this.enviando = false; this.usuarioActualizado.emit(); },
          error: (err) => {
            this.enviando = false;
            console.error('El usuario se actualizó, pero no se pudieron guardar sus permisos', err);
            this.usuarioActualizado.emit();
          }
        });
      },
      error: (err) => {
        this.enviando = false;
        this.errorMensaje = 'Ocurrió un error al actualizar el usuario.';
        console.error(err);
      }
    });
  }
}
