import { ChangeDetectorRef, Component, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router'; // <-- MODIFICADO: Añadidos RouterLink y RouterLinkActive
import { AuthService } from '../../services/auth';
import { AccesoService } from '../../services/acceso';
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
    RouterOutlet,     // Para inyectar el contenido dinámico
    RouterLink,       // Para usar [routerLink] en el HTML
    RouterLinkActive  // Para usar routerLinkActive="active"
  ],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar implements OnInit {

  isOpen = false;

  // Tablet y celular: el menú se abre encima del contenido (modo "over") y se cierra al
  // elegir una opción; en escritorio empuja el contenido (modo "side"), como siempre.
  esMovil = false;

  // null mientras carga: de entrada se muestra todo el menú (nunca parpadea vacío) y se
  // recorta en cuanto llega la respuesta, si el usuario tiene restricciones configuradas.
  private modulosPermitidos: string[] | null = null;

  constructor(
    private router: Router,
    private authService: AuthService,
    private accesoService: AccesoService,
    private breakpointObserver: BreakpointObserver,
    private cdr: ChangeDetectorRef,
    private destroyRef: DestroyRef
  ) {}

  ngOnInit(): void {
    this.breakpointObserver.observe('(max-width: 1023.98px)')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(estado => {
        this.esMovil = estado.matches;
        if (this.esMovil) this.isOpen = false;
        this.cdr.markForCheck();
      });

    this.accesoService.cargar().subscribe({
      next: (data) => {
        this.modulosPermitidos = data.sin_restricciones ? null : (data.modulos_permitidos ?? []);
        this.modulosBloqueados = data.modulos_bloqueados ?? [];
      },
      error: (err) => console.error('No se pudieron cargar los permisos del menú', err)
    });
  }

  // Módulos vetados aunque el usuario esté "sin restricciones" (la parte económica para no-ADMIN).
  private modulosBloqueados: string[] = [];

  get menuItemsVisibles() {
    const items = this.menuItems.filter(item => !this.modulosBloqueados.includes(item.id));
    if (this.modulosPermitidos === null) return items; // sin restricciones (o aún cargando)
    return items.filter(item => item.id === 'inicio' || this.modulosPermitidos!.includes(item.id));
  }

  // ACOPLE: Todas las opciones con sus respectivas rutas absolutas bajo la base '/app/'
  menuItems = [
    { id: 'inicio', label: 'Inicio', icon: 'home', route: '/app/dashboard' },
    { id: 'estudiantes', label: 'Estudiantes', icon: 'school', route: '/app/estudiantes' },
    { id: 'profesores', label: 'Profesores', icon: 'groups', route: '/app/profesores' },
    { id: 'periodos', label: 'Períodos Académicos', icon: 'event', route: '/app/periodos' },
    { id: 'gradosSecciones', label: 'Grados y Secciones', icon: 'layers', route: '/app/grados-secciones' },
    { id: 'cursos', label: 'Cursos', icon: 'menu_book', route: '/app/cursos' },
    { id: 'horarios', label: 'Horarios', icon: 'schedule', route: '/app/horarios' },
    { id: 'asistencia', label: 'Asistencia', icon: 'fact_check', route: '/app/asistencia' },
    { id: 'notas', label: 'Notas', icon: 'grade', route: '/app/notas' },
    { id: 'pagos', label: 'Pagos', icon: 'payments', route: '/app/pagos' },
    { id: 'reportes', label: 'Reportes', icon: 'bar_chart', route: '/app/reportes' },
    { id: 'mensajes', label: 'Mensajes', icon: 'mail', route: '/app/mensajes' },
    { id: 'configuracion', label: 'Configuración', icon: 'settings', route: '/app/configuracion' },
    { id: 'usuarios', label: 'Usuarios', icon: 'people', route: '/app/usuarios' }
  ];

  toggleMenu() {
    this.isOpen = !this.isOpen;
  }

  cerrarSiMovil() {
    if (this.esMovil) this.isOpen = false;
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
        // 🧹 Limpiar sesión
        this.authService.logout(); // <-- Asegúrate de tener un método para limpiar la sesión en tu AuthService

        // 🔁 Redirigir al login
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