import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  MessageLog,
  PagoRecordatorio,
  ProgramacionAsistencia,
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

  getProgramacionAsistencia(): Observable<ApiResponse<ProgramacionAsistencia>> {
    return this.http.get<ApiResponse<ProgramacionAsistencia>>(`${this.api}/programacion/asistencia/`);
  }

  guardarProgramacionAsistencia(payload: Omit<ProgramacionAsistencia, 'configurada' | 'ultimo_envio_at' | 'proximo_envio'>): Observable<ApiResponse<ProgramacionAsistencia>> {
    return this.http.put<ApiResponse<ProgramacionAsistencia>>(`${this.api}/programacion/asistencia/`, payload);
  }
}
