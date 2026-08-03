import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Usuario } from '../../models/usuario.model';
import { UsuariosService } from '../../services/usuarios';

@Component({
  selector: 'app-actualizar-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './actualizar-usuario.html',
  styleUrls: ['./actualizar-usuario.css']
})
export class ActualizarUsuario implements OnInit {
  @Input() usuario!: Usuario;
  @Output() cerrar = new EventEmitter<void>();
  @Output() usuarioActualizado = new EventEmitter<void>();

  mostrarPassword = false;
  enviando = false;
  errorMensaje = '';
  form!: FormGroup;

  constructor(private fb: FormBuilder, private usuariosService: UsuariosService) {}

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
        this.enviando = false;
        this.usuarioActualizado.emit();
      },
      error: (err) => {
        this.enviando = false;
        this.errorMensaje = 'Ocurrió un error al actualizar el usuario.';
        console.error(err);
      }
    });
  }
}