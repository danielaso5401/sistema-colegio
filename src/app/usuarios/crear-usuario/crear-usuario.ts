import { Component, EventEmitter, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { UsuariosService } from '../../services/usuarios';
import { PermisoService } from '../../services/permiso';
import { PermisosGrid } from '../permisos-grid/permisos-grid';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-crear-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, PermisosGrid],
  templateUrl: './crear-usuario.html',
  styleUrls: ['./crear-usuario.css']
})
export class CrearUsuario {
  @Output() cerrar = new EventEmitter<void>();
  @Output() usuarioCreado = new EventEmitter<void>();
  @ViewChild(PermisosGrid) permisosGrid?: PermisosGrid;

  mostrarPassword = false;
  enviando = false;
  errorMensaje = '';
  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private usuariosService: UsuariosService,
    private permisoService: PermisoService,
    private authService: AuthService
  ) {
    this.form = this.fb.group({
      first_name: [''],
      last_name: [''],
      email: ['', [Validators.required, Validators.email]],
      username: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(8)]],
      role: ['USER', Validators.required],
      status: ['ACTIVO', Validators.required]
    });
  }

  get payload() {
    const v = this.form.value;
    return {
      first_name: v.first_name,
      last_name: v.last_name,
      email: v.email,
      username: v.username,
      password: v.password,
      role: v.role,
      status: v.status,
      // No es un campo del formulario: el usuario nuevo siempre queda en la misma
      // organización del admin que lo está creando (nunca se pide ni se muestra).
      id_organization: this.authService.getUser()?.id_organization
    };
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
    this.usuariosService.crearUsuario(this.payload as any).subscribe({
      next: (usuarioCreado) => {
        // El usuario ya quedó creado; si eligió permisos personalizados, se guardan
        // en un segundo paso (no hay forma de mandarlos en el mismo POST de creación).
        const idUsuario = usuarioCreado?.id_user;
        const permisos = this.permisosGrid?.obtenerValor() ?? [];

        if (idUsuario && permisos.length > 0) {
          this.permisoService.guardarPermisosUsuario(idUsuario, permisos).subscribe({
            next: () => { this.enviando = false; this.usuarioCreado.emit(); },
            error: (err) => {
              this.enviando = false;
              console.error('El usuario se creó, pero no se pudieron guardar sus permisos', err);
              this.usuarioCreado.emit(); // el usuario sí se creó; no se bloquea el flujo por esto
            }
          });
        } else {
          this.enviando = false;
          this.usuarioCreado.emit();
        }
      },
      error: (err) => {
        this.enviando = false;
        this.errorMensaje = 'Ocurrió un error al crear el usuario.';
        console.error(err);
      }
    });
  }
}