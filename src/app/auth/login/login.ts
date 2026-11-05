import { ChangeDetectorRef, Component, ViewEncapsulation, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CommonModule } from '@angular/common';
import { TimeoutError, timeout } from 'rxjs';
import Swal from 'sweetalert2';
import { errorBaseDatos, mensajeErrorHttp, tituloErrorBaseDatos } from '../../shared/notificar-error';

/** Si el servidor no responde en este tiempo se deja de esperar y se ofrece reintentar. */
const TIEMPO_MAXIMO_LOGIN_MS = 20000;

/** Duración de la animación de salida al ingresar (ver .login-card.login-saliendo en login.css). */
export const SALIDA_MS = 450;

/** Útiles escolares que flotan en el fondo: posición horizontal, tamaño, duración y retraso
 * fijos (no aleatorios) para que la animación sea igual cada vez y no cambie en cada render. */
export const UTILES_FLOTANTES = [
  { icono: 'menu_book', izquierda: 6, tamano: 44, duracion: 19, retraso: 0 },
  { icono: 'school', izquierda: 16, tamano: 56, duracion: 23, retraso: 6 },
  { icono: 'edit', izquierda: 27, tamano: 34, duracion: 17, retraso: 11 },
  { icono: 'calculate', izquierda: 38, tamano: 40, duracion: 21, retraso: 3 },
  { icono: 'science', izquierda: 61, tamano: 46, duracion: 20, retraso: 8 },
  { icono: 'auto_stories', izquierda: 72, tamano: 38, duracion: 24, retraso: 1 },
  { icono: 'straighten', izquierda: 83, tamano: 42, duracion: 18, retraso: 13 },
  { icono: 'emoji_objects', izquierda: 92, tamano: 36, duracion: 22, retraso: 5 },
  { icono: 'public', izquierda: 50, tamano: 30, duracion: 26, retraso: 15 },
];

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
  /** Sacude la tarjeta cuando las credenciales no son válidas. */
  error = false;
  /** Animación de salida antes de abrir el sistema. */
  saliendo = false;
  readonly utiles = UTILES_FLOTANTES;

  // La app no usa zone.js: sin esto, al fallar el login la vista no se enteraba de que
  // `cargando` volvió a false y el botón se quedaba en "Ingresando..." para siempre.
  private cdr = inject(ChangeDetectorRef);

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
      this.sacudir();
      return;
    }

    this.cambiarCargando(true);

    const request = {
      username: this.username.trim(),
      password: this.password
    };

    this.auth.login(request).pipe(timeout(TIEMPO_MAXIMO_LOGIN_MS)).subscribe({
      next: () => {
        this.saliendo = true;
        this.cdr.detectChanges();
        setTimeout(() => this.abrirSistema(), this.sinMovimiento() ? 0 : SALIDA_MS);
      },
      error: (err) => {
        this.cambiarCargando(false);
        this.manejarError(err);
      }
    });
  }

  /** Abre el sistema; si la navegación falla, la tarjeta vuelve y se ofrece reintentar. */
  private abrirSistema(): void {
    this.router.navigate(['/app'])
      .then((navego) => {
        // Si navegó, este componente ya se destruyó: no hay nada que actualizar.
        if (navego) return;
        this.saliendo = false;
        this.cambiarCargando(false);
        this.notificarError('No se pudo abrir el sistema', 'Intenta ingresar nuevamente.', true);
      })
      .catch((err) => {
        // P. ej. no se pudo descargar el módulo de la app (conexión caída a mitad de camino).
        console.error('Error al navegar después del login', err);
        this.saliendo = false;
        this.cambiarCargando(false);
        this.notificarError('No se pudo abrir el sistema', 'Verifica tu conexión e intenta nuevamente.', true);
      });
  }

  /** Reinicia la animación de "sacudida" aunque se repita el error. */
  private sacudir(): void {
    this.error = false;
    this.cdr.detectChanges();
    requestAnimationFrame(() => {
      this.error = true;
      this.cdr.detectChanges();
    });
  }

  private sinMovimiento(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private cambiarCargando(valor: boolean): void {
    this.cargando = valor;
    this.cdr.detectChanges();
  }

  private manejarError(err: any): void {
    console.error('Error al iniciar sesión', err);

    if (err instanceof TimeoutError) {
      this.notificarError('El servidor no respondió', 'La solicitud tardó demasiado. Verifica tu conexión e intenta nuevamente.', true);
      return;
    }
    if (err?.status === 0) {
      this.notificarError('Sin conexión con el servidor', 'No se pudo contactar al servidor. Verifica tu conexión e intenta nuevamente.', true);
      return;
    }
    if (err?.status >= 500) {
      // Si el backend identificó un problema de la base de datos, explica cuál y si sirve reintentar.
      const bd = errorBaseDatos(err);
      this.notificarError(
        tituloErrorBaseDatos(err) ?? 'Error del servidor',
        mensajeErrorHttp(err, 'El servidor tuvo un problema. Intenta nuevamente en unos momentos.'),
        bd ? bd.reintentable : true
      );
      return;
    }
    // 400 / 401 / 403: credenciales incorrectas, usuario inactivo, etc. Reintentar con los mismos
    // datos no sirve: se limpia la contraseña para que la vuelva a escribir.
    this.password = '';
    this.sacudir();
    this.notificarError('No se pudo iniciar sesión', mensajeErrorHttp(err, 'Usuario o contraseña incorrectos.'), false);
  }

  /** Muestra el error; si `reintentable`, ofrece volver a intentar con los mismos datos. */
  private notificarError(titulo: string, texto: string, reintentable: boolean): void {
    Swal.fire({
      icon: 'error',
      title: titulo,
      text: texto,
      showCancelButton: reintentable,
      confirmButtonText: reintentable ? 'Reintentar' : 'Aceptar',
      cancelButtonText: 'Cerrar',
      confirmButtonColor: '#2563eb'
    }).then((r) => {
      if (reintentable && r.isConfirmed) this.login();
    });
  }

  irRecuperar(): void {
    this.router.navigate(['/recuperar']);
  }
}
