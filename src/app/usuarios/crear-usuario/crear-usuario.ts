import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { UsuariosService } from '../../services/usuarios';

@Component({
  selector: 'app-crear-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './crear-usuario.html',
  styleUrls: ['./crear-usuario.css']
})
export class CrearUsuario {
  @Output() cerrar = new EventEmitter<void>();
  @Output() usuarioCreado = new EventEmitter<void>();

  mostrarPassword = false;
  enviando = false;
  errorMensaje = '';
  form: FormGroup;

  constructor(private fb: FormBuilder, private usuariosService: UsuariosService) {
    this.form = this.fb.group({
      first_name: [''],
      last_name: [''],
      email: ['', [Validators.required, Validators.email]],
      username: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(8)]],
      role: ['USER', Validators.required],
      status: ['ACTIVO', Validators.required],
      id_organization: [1, Validators.required]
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
      id_organization: v.id_organization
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
      next: () => {
        this.enviando = false;
        this.usuarioCreado.emit();
      },
      error: (err) => {
        this.enviando = false;
        this.errorMensaje = 'Ocurrió un error al crear el usuario.';
        console.error(err);
      }
    });
  }
}