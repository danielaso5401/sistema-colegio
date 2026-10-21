import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResponse } from '../models/pago.model';
import { ContextoDescuento, EstadoSolicitud, GrupoActa, Solicitud, TipoSolicitud } from '../models/solicitud.model';

/**
 * Solicitudes que resuelve el ADMIN (reabrir un acta de notas, descuento especial). Quien pide
 * usa solicitarReapertura / solicitarDescuento / mias / cancelar; el ADMIN la bandeja.
 */
@Injectable({ providedIn: 'root' })
export class SolicitudService {
  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/academic/requests/`;

  /** Pendientes por resolver (contador del menú del ADMIN). */
  readonly pendientes$ = new BehaviorSubject<number>(0);

  // ===== ADMIN =====

  listar(filtros: { estado?: EstadoSolicitud | null; tipo?: TipoSolicitud | null } = {}): Observable<ApiResponse<Solicitud[]>> {
    let params = new HttpParams();
    if (filtros.estado) params = params.set('estado', filtros.estado);
    if (filtros.tipo) params = params.set('tipo', filtros.tipo);
    return this.http.get<ApiResponse<Solicitud[]>>(this.api, { params });
  }

  /** Refresca el contador del menú (si falla, el contador se queda como estaba). */
  actualizarPendientes(): void {
    this.http.get<ApiResponse<{ pendientes: number }>>(`${this.api}pending-count/`)
      .subscribe({ next: r => this.pendientes$.next(r.data?.pendientes ?? 0), error: () => {} });
  }

  aprobar(id: number, respuesta?: string): Observable<ApiResponse<Solicitud>> {
    return this.http.post<ApiResponse<Solicitud>>(`${this.api}${id}/approve/`, { respuesta: respuesta ?? '' })
      .pipe(tap(() => this.actualizarPendientes()));
  }

  rechazar(id: number, respuesta: string): Observable<ApiResponse<Solicitud>> {
    return this.http.post<ApiResponse<Solicitud>>(`${this.api}${id}/reject/`, { respuesta })
      .pipe(tap(() => this.actualizarPendientes()));
  }

  // ===== Quien pide =====

  mias(filtros: { estado?: EstadoSolicitud; tipo?: TipoSolicitud } = {}): Observable<ApiResponse<Solicitud[]>> {
    let params = new HttpParams();
    if (filtros.estado) params = params.set('estado', filtros.estado);
    if (filtros.tipo) params = params.set('tipo', filtros.tipo);
    return this.http.get<ApiResponse<Solicitud[]>>(`${this.api}mine/`, { params });
  }

  cancelar(id: number): Observable<ApiResponse<Solicitud>> {
    return this.http.post<ApiResponse<Solicitud>>(`${this.api}${id}/cancel/`, {});
  }

  solicitarReapertura(grupo: GrupoActa, motivo: string): Observable<ApiResponse<Solicitud>> {
    return this.http.post<ApiResponse<Solicitud>>(`${this.api}acta/`, { ...grupo, motivo });
  }

  contextoDescuento(idEstudiante: number): Observable<ApiResponse<ContextoDescuento>> {
    return this.http.get<ApiResponse<ContextoDescuento>>(`${this.api}discount-context/`, { params: { id_estudiante: idEstudiante } });
  }

  solicitarDescuento(idMatricula: number, porcentaje: number, motivo: string): Observable<ApiResponse<Solicitud>> {
    return this.http.post<ApiResponse<Solicitud>>(`${this.api}discount/`, { id_matricula: idMatricula, porcentaje, motivo });
  }
}
