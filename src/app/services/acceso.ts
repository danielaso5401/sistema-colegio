import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, of, shareReplay, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResponse, MisPermisos } from '../models/permiso.model';

type Accion = 'ver' | 'crear' | 'editar' | 'eliminar';

/**
 * Permisos del usuario autenticado, cacheados en memoria para que los componentes de
 * cada módulo (estudiantes, cursos, pagos...) puedan preguntar de forma sincrónica si
 * se muestra el botón de crear/editar/eliminar, sin volver a pedirlo al backend cada vez.
 * El guard de rutas (modulo-guard.ts) sigue usando PermisoService directamente porque
 * solo necesita el chequeo una vez por navegación.
 */
@Injectable({
  providedIn: 'root'
})
export class AccesoService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/security`;

  private cache$: Observable<MisPermisos> | null = null;
  private snapshot: MisPermisos | null = null;

  cargar(): Observable<MisPermisos> {
    if (!this.cache$) {
      this.cache$ = this.http.get<ApiResponse<MisPermisos>>(`${this.api}/cuenta/permisos/`).pipe(
        map(resp => resp.data),
        tap(data => this.snapshot = data),
        shareReplay(1),
      );
    }
    return this.cache$;
  }

  // Se llama al iniciar/cerrar sesión para que el próximo usuario no herede el caché
  // del anterior dentro de la misma pestaña.
  invalidar(): void {
    this.cache$ = null;
    this.snapshot = null;
  }

  /** True si puede realizar `accion` sobre `modulo`. Mientras el caché no haya cargado
   * (o si falló) se permite por defecto, igual que el guard de rutas: el backend es la
   * protección real, esto es solo para no mostrar botones que luego fallarían. */
  puede(modulo: string, accion: Accion): boolean {
    if (!this.snapshot || this.snapshot.sin_restricciones) return true;

    const fila = this.snapshot.permisos.find(p => p.modulo === modulo);
    if (!fila) return false;

    return accion === 'ver' ? fila.puede_ver
      : accion === 'crear' ? fila.puede_crear
      : accion === 'editar' ? fila.puede_editar
      : fila.puede_eliminar;
  }

  puedeCrear(modulo: string): boolean { return this.puede(modulo, 'crear'); }
  puedeEditar(modulo: string): boolean { return this.puede(modulo, 'editar'); }
  puedeEliminar(modulo: string): boolean { return this.puede(modulo, 'eliminar'); }
}
