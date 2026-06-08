import { Component } from '@angular/core';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import { Dashboard } from '../../dashboard/dashboard';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    CommonModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatSidenavModule,
    Dashboard,
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {

  isOpen = false;
  selected = 'inicio';

  constructor(private router: Router) {}

  menuItems = [
    { id: 'inicio', label: 'Inicio', icon: 'home' },
    { id: 'estudiantes', label: 'Estudiantes', icon: 'school' },
    { id: 'profesores', label: 'Profesores', icon: 'groups' },
    { id: 'cursos', label: 'Cursos', icon: 'menu_book' },
    { id: 'horarios', label: 'Horarios', icon: 'schedule' },
    { id: 'asistencia', label: 'Asistencia', icon: 'fact_check' },
    { id: 'notas', label: 'Notas', icon: 'grade' },
    { id: 'pagos', label: 'Pagos', icon: 'payments' },
    { id: 'reportes', label: 'Reportes', icon: 'bar_chart' },
    { id: 'eventos', label: 'Eventos', icon: 'event' },
    { id: 'mensajes', label: 'Mensajes', icon: 'mail' },
    { id: 'configuracion', label: 'Configuración', icon: 'settings' },
    { id: 'usuarios', label: 'Usuarios', icon: 'people' }
  ];

  toggleMenu() {
    this.isOpen = !this.isOpen;
  }

  selectItem(item: string) {
    this.selected = item;
  }

  logout() {
    Swal.fire({
      title: '¿Cerrar sesión?',
      text: 'Tu sesión se cerrará',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, salir',
      cancelButtonText: 'Cancelar'
    }).then((result) => {

      if (result.isConfirmed) {

        // 🧹 limpiar sesión
        localStorage.removeItem('token');

        // 🔁 redirigir al login
        this.router.navigate(['/login']);

        Swal.fire({
          icon: 'success',
          title: 'Sesión cerrada',
          showConfirmButton: false,
          timer: 1500
        });

      }
    });
  }
}