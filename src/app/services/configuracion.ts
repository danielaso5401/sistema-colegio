import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  CambiarPasswordPayload,
  EstadoCorreo,
  MiCuenta,
  MiCuentaPayload,
  Organizacion,
  OrganizacionPayload,
  ParametrosAcademicos,
  ParametrosAcademicosPayload,
  ResultadoCorreoPrueba
} from '../models/configuracion.model';

@Injectable({
  providedIn: 'root'
})
export class ConfiguracionService {

  private http = inject(HttpClient);
  private apiAcademic = `${environment.apiUrl}/academic`;
  private apiConfig = `${environment.apiUrl}/configuracion`;
  private apiMessaging = `${environment.apiUrl}/messaging`;
  private apiSecurity = `${environment.apiUrl}/security`;

  // ===== Institución =====
  obtenerOrganizacion(): Observable<ApiResponse<Organizacion>> {
    return this.http.get<ApiResponse<Organizacion>>(`${this.apiAcademic}/organizacion/`);
  }

  guardarOrganizacion(payload: OrganizacionPayload): Observable<ApiResponse<Organizacion>> {
    return this.http.put<ApiResponse<Organizacion>>(`${this.apiAcademic}/organizacion/`, payload);
  }

  // ===== Parámetros académicos =====
  obtenerParametros(): Observable<ApiResponse<ParametrosAcademicos>> {
    return this.http.get<ApiResponse<ParametrosAcademicos>>(`${this.apiConfig}/parametros-academicos/`);
  }

  guardarParametros(payload: ParametrosAcademicosPayload): Observable<ApiResponse<ParametrosAcademicos>> {
    return this.http.put<ApiResponse<ParametrosAcademicos>>(`${this.apiConfig}/parametros-academicos/`, payload);
  }

  // ===== Estado del correo =====
  obtenerEstadoCorreo(): Observable<ApiResponse<EstadoCorreo>> {
    return this.http.get<ApiResponse<EstadoCorreo>>(`${this.apiMessaging}/configuracion/correo/`);
  }

  /** Envía un correo de prueba al administrador con el método activo (API de Gmail o SMTP). */
  enviarCorreoPrueba(): Observable<ApiResponse<ResultadoCorreoPrueba>> {
    return this.http.post<ApiResponse<ResultadoCorreoPrueba>>(`${this.apiMessaging}/configuracion/correo/prueba/`, {});
  }

  // ===== Mi cuenta =====
  obtenerMiCuenta(): Observable<ApiResponse<MiCuenta>> {
    return this.http.get<ApiResponse<MiCuenta>>(`${this.apiSecurity}/cuenta/`);
  }

  guardarMiCuenta(payload: MiCuentaPayload): Observable<ApiResponse<MiCuenta>> {
    return this.http.put<ApiResponse<MiCuenta>>(`${this.apiSecurity}/cuenta/`, payload);
  }

  cambiarPassword(payload: CambiarPasswordPayload): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.apiSecurity}/cuenta/cambiar-password/`, payload);
  }
}
