import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResponse, EstadoPeriodo, PeriodoAcademico, PeriodoPayload } from '../models/periodo.model';

@Injectable({
  providedIn: 'root'
})
export class PeriodoService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/academic/academic-periods/`;

  listar(): Observable<PeriodoAcademico[]> {
    return this.http.get<ApiResponse<PeriodoAcademico[]>>(this.api).pipe(map(resp => resp.data ?? []));
  }

  crear(payload: PeriodoPayload): Observable<ApiResponse<PeriodoAcademico>> {
    return this.http.post<ApiResponse<PeriodoAcademico>>(this.api, payload);
  }

  actualizar(id: number, payload: PeriodoPayload): Observable<ApiResponse<PeriodoAcademico>> {
    return this.http.put<ApiResponse<PeriodoAcademico>>(`${this.api}${id}/`, payload);
  }

  eliminar(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.api}${id}/`);
  }

  /** Vigente si hoy cae dentro de sus fechas (mismo criterio que el backend para elegir el
   * período actual), próximo si aún no empieza, finalizado si ya terminó. */
  estado(periodo: PeriodoAcademico, hoy = PeriodoService.hoyIso()): EstadoPeriodo {
    if (hoy < periodo.fecha_inicio) return 'proximo';
    if (hoy > periodo.fecha_fin) return 'finalizado';
    return 'vigente';
  }

  /** Mensaje legible de un error del backend: el primer error de campo si lo hay
   * (ej. "Ya existe un período para el año 2027."), si no el mensaje general. */
  mensajeError(err: any, porDefecto: string): string {
    const errores = err?.error?.errors;
    if (errores && typeof errores === 'object') {
      const primero = Object.values(errores)[0];
      const texto = Array.isArray(primero) ? primero[0] : primero;
      if (texto) return String(texto);
    }
    return err?.error?.message || porDefecto;
  }

  static hoyIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
