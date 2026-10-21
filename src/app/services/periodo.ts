import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse, EstadoPeriodo, PeriodoAcademico, PeriodoPayload, PlanCostos, PlanCostosPayload, ResultadoPromocion,
  VistaPreviaPromocion
} from '../models/periodo.model';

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

  // ===== Plan de costos anual (solo ADMIN) =====

  obtenerPlanCostos(idPeriodo: number): Observable<PlanCostos[]> {
    return this.http.get<ApiResponse<PlanCostos[]>>(`${this.api}${idPeriodo}/plan-costos/`).pipe(map(resp => resp.data ?? []));
  }

  guardarPlanNivel(idPeriodo: number, idNivel: number, payload: PlanCostosPayload): Observable<ApiResponse<PlanCostos>> {
    return this.http.put<ApiResponse<PlanCostos>>(`${this.api}${idPeriodo}/plan-costos/${idNivel}/`, payload);
  }

  eliminarPlanNivel(idPeriodo: number, idNivel: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.api}${idPeriodo}/plan-costos/${idNivel}/`);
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

  // ===== Promoción de alumnos =====

  // GET /{id}/promotion/?desde= -> vista previa: cada alumno del período anterior al grado siguiente, misma sección
  vistaPreviaPromocion(idPeriodo: number, desde?: number | null): Observable<VistaPreviaPromocion> {
    const params: Record<string, number> = desde ? { desde } : {};
    return this.http.get<ApiResponse<VistaPreviaPromocion>>(`${this.api}${idPeriodo}/promotion/`, { params }).pipe(map(r => r.data));
  }

  // POST /{id}/promotion/ -> matricula a los que pasan (y a los que repiten) en este período; todo o nada
  // `alumnos`: un lote (con muchos alumnos se envían de a pocos); repetir un lote no duplica nada.
  promover(idPeriodo: number, payload: { desde?: number | null; repiten: number[]; no_continuan: number[]; alumnos?: number[] }): Observable<ResultadoPromocion> {
    return this.http.post<ApiResponse<ResultadoPromocion>>(`${this.api}${idPeriodo}/promotion/`, payload).pipe(map(r => r.data));
  }
}
