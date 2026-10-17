import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  BoletasSeccion,
  FiltroBoletas,
  ResultadoEnvioBoleta,
  EstadoGmail,
  MessageLog,
  PagoRecordatorio,
  CatalogoProgramaciones,
  ProgramacionEnvio,
  ProgramacionPayload,
  ResultadoEnvio,
  ResumenAsistencia
} from '../models/mensaje.model';

@Injectable({
  providedIn: 'root'
})
export class MensajesService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/messaging`;

  getPagosPendientes(): Observable<ApiResponse<{ pendientes: PagoRecordatorio[]; vencidos: PagoRecordatorio[] }>> {
    return this.http.get<ApiResponse<{ pendientes: PagoRecordatorio[]; vencidos: PagoRecordatorio[] }>>(
      `${this.api}/pagos-pendientes/`
    );
  }

  enviarRecordatorios(idsPago: number[]): Observable<ApiResponse<{ resultados: ResultadoEnvio[] }>> {
    return this.http.post<ApiResponse<{ resultados: ResultadoEnvio[] }>>(
      `${this.api}/recordatorios/enviar/`, { ids_pago: idsPago }
    );
  }

  enviarCarnet(idEstudiante: number): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.api}/carnet/enviar/`, { id_estudiante: idEstudiante });
  }

  getBoletasNotas(filtro: FiltroBoletas): Observable<ApiResponse<BoletasSeccion>> {
    return this.http.get<ApiResponse<BoletasSeccion>>(`${this.api}/notas/`, {
      params: { ...filtro }
    });
  }

  enviarBoletasNotas(filtro: FiltroBoletas, idsEstudiante: number[]): Observable<ApiResponse<{ resultados: ResultadoEnvioBoleta[] }>> {
    return this.http.post<ApiResponse<{ resultados: ResultadoEnvioBoleta[] }>>(
      `${this.api}/notas/enviar/`, { ...filtro, ids_estudiante: idsEstudiante }
    );
  }

  enviarAsistencia(idEstudiante: number, anio: number, mes: number): Observable<ApiResponse<ResumenAsistencia>> {
    return this.http.post<ApiResponse<ResumenAsistencia>>(
      `${this.api}/asistencia/enviar/`, { id_estudiante: idEstudiante, anio, mes }
    );
  }

  getLogs(filtros?: { tipo?: string; id_estudiante?: number }): Observable<ApiResponse<MessageLog[]>> {
    const params: Record<string, string> = {};
    if (filtros?.tipo) params['tipo'] = filtros.tipo;
    if (filtros?.id_estudiante) params['id_estudiante'] = String(filtros.id_estudiante);

    return this.http.get<ApiResponse<MessageLog[]>>(`${this.api}/logs/`, { params });
  }

  // ===== Programaciones de envío automático =====

  getProgramaciones(): Observable<ApiResponse<CatalogoProgramaciones>> {
    return this.http.get<ApiResponse<CatalogoProgramaciones>>(`${this.api}/programaciones/`);
  }

  crearProgramacion(payload: ProgramacionPayload): Observable<ApiResponse<ProgramacionEnvio>> {
    return this.http.post<ApiResponse<ProgramacionEnvio>>(`${this.api}/programaciones/`, payload);
  }

  actualizarProgramacion(id: number, payload: ProgramacionPayload): Observable<ApiResponse<ProgramacionEnvio>> {
    return this.http.put<ApiResponse<ProgramacionEnvio>>(`${this.api}/programaciones/${id}/`, payload);
  }

  eliminarProgramacion(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.api}/programaciones/${id}/`);
  }
  // ===== Estado de la API de Gmail (solo ADMIN; el backend devuelve 403 a otros roles) =====

  getEstadoGmail(): Observable<ApiResponse<EstadoGmail>> {
    return this.http.get<ApiResponse<EstadoGmail>>(`${this.api}/gmail/estado/`);
  }

  // Renueva el token ante Google para comprobar la autorización; no envía correos.
  probarConexionGmail(): Observable<ApiResponse<{ token_expira: string | null }>> {
    return this.http.post<ApiResponse<{ token_expira: string | null }>>(`${this.api}/gmail/probar/`, {});
  }
}