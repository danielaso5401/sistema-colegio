import { ChangeDetectorRef, Component, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, skip } from 'rxjs';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router'; // <-- MODIFICADO: Añadidos RouterLink y RouterLinkActive
import { AuthService } from '../../services/auth';
import { AccesoService } from '../../services/acceso';
import { ConfiguracionService } from '../../services/configuracion';
import { nombreRol } from '../../models/usuario.model';
import { MatDialog } from '@angular/material/dialog';
import Swal from 'sweetalert2';
import { CambiarPassword } from '../cambiar-password/cambiar-password';
import { MENU_ITEMS } from '../menu-items';
import { SolicitudService } from '../../services/solicitud';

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
    private destroyRef: DestroyRef,
    private configuracionService: ConfiguracionService,
    private dialog: MatDialog,
    private solicitudService: SolicitudService
  ) {}

  /** Solicitudes por resolver (solo ADMIN): contador junto a «Solicitudes» en el menú. */
  solicitudesPendientes = 0;

  // ===== Usuario en sesión (tarjeta arriba del menú) =====
  nombreUsuario = '';
  username = '';
  rolUsuario = '';

  get iniciales(): string {
    const fuente = this.nombreUsuario || this.username;
    const partes = fuente.trim().split(/\s+/).filter(Boolean);
    return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase() || '?';
  }

  private cargarUsuario(): void {
    // Si el almacenamiento no está disponible o el JSON guardado está dañado, el menú sigue
    // funcionando: simplemente no muestra el nombre.
    let user: any = {};
    try { user = this.authService.getUser() ?? {}; } catch { user = {}; }
    this.username = user.username ?? '';
    this.rolUsuario = nombreRol(user.role);
    this.nombreUsuario = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();

    // Sesiones iniciadas antes de que el login devolviera el nombre: se pide a "Mi cuenta" y se
    // guarda, para no volver a pedirlo. Si falla, se queda mostrando solo el usuario.
    if (!this.nombreUsuario && this.username) {
      this.configuracionService.obtenerMiCuenta().subscribe({
        next: (resp) => {
          const cuenta = resp.data;
          if (!cuenta) return;
          this.nombreUsuario = `${cuenta.first_name ?? ''} ${cuenta.last_name ?? ''}`.trim();
          try {
            localStorage.setItem('user', JSON.stringify({ ...user, first_name: cuenta.first_name, last_name: cuenta.last_name }));
          } catch { /* sin almacenamiento: se vuelve a pedir en la próxima carga */ }
          this.cdr.markForCheck();
        },
        error: (err) => console.error('No se pudo obtener el nombre del usuario para el menú', err)
      });
    }
  }

  ngOnInit(): void {
    this.cargarUsuario();

    // Cambio de pantalla (no la primera carga): el foco pasa al contenido nuevo.
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), skip(1), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        setTimeout(() => this.enfocarContenido());
        if (this.accesoService.esAdmin) this.solicitudService.actualizarPendientes();
      });

    this.solicitudService.pendientes$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(n => {
      this.solicitudesPendientes = n;
      this.cdr.markForCheck();
    });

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
        if (this.accesoService.esAdmin) this.solicitudService.actualizarPendientes();
      },
      error: (err) => console.error('No se pudieron cargar los permisos del menú', err)
    });
  }

  // Módulos vetados aunque el usuario esté "sin restricciones" (la parte económica para no-ADMIN).
  private modulosBloqueados: string[] = [];

  /** "Inicio" lleva al dashboard solo al ADMIN; el resto va a su página de inicio. */
  get rutaInicio(): string {
    return this.accesoService.esAdmin ? '/app/dashboard' : '/app/inicio';
  }

  get menuItemsVisibles() {
    const items = this.menuItems.filter(item => !this.modulosBloqueados.includes(item.id));
    if (this.modulosPermitidos === null) return items; // sin restricciones (o aún cargando)
    return items.filter(item => item.id === 'inicio' || this.modulosPermitidos!.includes(item.id));
  }

  // ACOPLE: Todas las opciones con sus respectivas rutas absolutas bajo la base '/app/'
  menuItems = MENU_ITEMS;

  // ===== Accesibilidad (WCAG 2.4.1 / 2.4.3) =====

  /** "Saltar al contenido principal": lleva el foco al contenido sin recorrer todo el menú. */
  irAlContenido(evento: Event): void {
    evento.preventDefault();
    this.enfocarContenido();
  }

  /** Al cambiar de pantalla, el foco va al contenido (si no, queda en el menú o se pierde). */
  private enfocarContenido(): void {
    document.getElementById('contenido-principal')?.focus({ preventScroll: false });
  }

  /** Cualquier usuario puede cambiar su contraseña, sin importar sus permisos de módulos. */
  cambiarPassword(): void {
    this.cerrarSiMovil();
    this.dialog.open(CambiarPassword, { width: '440px', maxWidth: '95vw', autoFocus: 'first-tabbable' });
  }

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