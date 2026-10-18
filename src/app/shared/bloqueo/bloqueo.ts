import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/**
 * Marca una petición para que NO bloquee la pantalla (p. ej. un POST que en realidad es una
 * carga de datos con su propio indicador):
 *   this.http.post(url, body, { context: new HttpContext().set(SIN_BLOQUEO, true) })
 */
export const SIN_BLOQUEO = new HttpContextToken<boolean>(() => false);

/** Cuenta las operaciones en curso (crear / editar / eliminar) que bloquean la pantalla. */
@Injectable({ providedIn: 'root' })
export class BloqueoService {
  private pendientes = signal(0);
  readonly activo = computed(() => this.pendientes() > 0);

  iniciar(): void {
    this.pendientes.update(n => n + 1);
  }

  terminar(): void {
    this.pendientes.update(n => Math.max(0, n - 1));
  }
}

const METODOS_QUE_BLOQUEAN = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Toda petición que crea, edita o elimina bloquea la pantalla hasta que responde (bien o mal). */
export const bloqueoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!METODOS_QUE_BLOQUEAN.has(req.method) || req.context.get(SIN_BLOQUEO)) {
    return next(req);
  }
  const bloqueo = inject(BloqueoService);
  bloqueo.iniciar();
  return next(req).pipe(finalize(() => bloqueo.terminar()));
};

/**
 * Capa sobre toda la app (incluidos los modales) mientras hay una operación en curso: impide
 * hacer clic en cualquier opción. El spinner aparece tras una breve espera para que las
 * operaciones rápidas no parpadeen.
 */
@Component({
  selector: 'app-bloqueo-overlay',
  standalone: true,
  imports: [MatProgressSpinnerModule],
  template: `
    @if (bloqueo.activo()) {
      <div class="bloqueo" role="alert" aria-busy="true" aria-live="assertive">
        <div class="caja">
          <mat-spinner diameter="40"></mat-spinner>
          <span>Procesando, espera un momento...</span>
        </div>
      </div>
    }
  `,
  styles: [`
    .bloqueo {
      position: fixed;
      inset: 0;
      z-index: 2000; /* sobre los diálogos de Material (cdk-overlay: 1000) */
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: progress;
      animation: aparecer 0.2s ease 0.15s both;
    }
    .caja {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      padding: 24px 32px;
      border-radius: 14px;
      background: white;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.2);
      color: #334155;
      font-size: 14px;
    }
    @keyframes aparecer {
      from { background: rgba(15, 23, 42, 0); opacity: 0; }
      to { background: rgba(15, 23, 42, 0.35); opacity: 1; }
    }
  `]
})
export class BloqueoOverlay {
  bloqueo = inject(BloqueoService);
}
