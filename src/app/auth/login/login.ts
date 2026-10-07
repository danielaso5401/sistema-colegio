import { Component, ViewEncapsulation, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CommonModule } from '@angular/common';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
  encapsulation: ViewEncapsulation.None
})
export class Login implements OnInit {

  username = '';
  password = '';
  mostrarPassword = false;
  cargando = false;

  constructor(
    private auth: AuthService,
    private router: Router
  ) { }

  // 🔐 VALIDACIÓN AL ENTRAR AL LOGIN
  ngOnInit(): void {
    const isLogged = this.auth.isLogged?.()
      ?? localStorage.getItem('token');

    if (isLogged) {
      this.router.navigate(['/app']);
    }
  }

  login(): void {
    if (this.cargando) return;

    if (!this.username.trim() || !this.password.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Completa tus datos',
        text: 'Ingresa usuario y contraseña para continuar.'
      });
      return;
    }

    this.cargando = true;

    const request = {
      username: this.username.trim(),
      password: this.password
    };

    this.auth.login(request).subscribe({
      next: (resp) => {
        this.router.navigate(['/app']).then(() => {
          this.cargando = false;
        });
      },
      error: (err) => {
        this.cargando = false;
        Swal.fire({
          icon: 'error',
          title: 'No se pudo iniciar sesión',
          text: err?.error?.message || 'Usuario o contraseña incorrectos.'
        });
      }
    });
  }

  irRecuperar(): void {
    this.router.navigate(['/recuperar']);
  }
}
