import { Component, ViewEncapsulation, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css'],
  encapsulation: ViewEncapsulation.None
})
export class Login implements OnInit {

  username = '';
  password = '';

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
    const success = this.auth.login(this.username, this.password);

    if (success) {
      this.router.navigate(['/app']);
    } else {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'Credenciales incorrectas',
        customClass: {
          popup: 'mi-popup',
          title: 'mi-title',
          confirmButton: 'mi-btn'
        }
      });
    }
  }

  irRecuperar() {
    this.router.navigate(['/recuperar']);
  }
}