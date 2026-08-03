import { Component, ViewEncapsulation, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
  encapsulation: ViewEncapsulation.None
})
export class Login implements OnInit {

  username = '';
  password = '';
  mostrarPassword = false;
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

  login() {

    const request = {
      username: this.username,
      password: this.password
    };

    this.auth.login(request).subscribe({
      next: (resp) => {
        Swal.fire({
          icon: 'success',
          title: 'Bienvenido',
          text: resp.data.user.username
        });
        this.router.navigate(['/app']);
      },
      error: (err) => {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: err.error.message
        });
      }
    });
  }

  irRecuperar() {
    this.router.navigate(['/recuperar']);
  }
}