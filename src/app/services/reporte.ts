import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  FiltrosAsistenciaReporte,
  FiltrosNotasReporte,
  FiltrosPagosReporte,
  ReporteAsistenciaData,
  ReporteNotasData,
  ReportePagosData
} from '../models/reporte.model';

@Injectable({
  providedIn: 'root'
})
export class ReporteService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/reportes`;

  private limpiarParams(obj: Record<string, any>): HttpParams {
    let params = new HttpParams();
    Object.entries(obj).forEach(([clave, valor]) => {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(clave, String(valor));
      }
    });
    return params;
  }

  // ===== Asistencia =====

  obtenerAsistencia(filtros: FiltrosAsistenciaReporte): Observable<ApiResponse<ReporteAsistenciaData>> {
    return this.http.get<ApiResponse<ReporteAsistenciaData>>(`${this.api}/asistencia/`, {
      params: this.limpiarParams(filtros)
    });
  }

  exportarAsistencia(filtros: FiltrosAsistenciaReporte): Observable<Blob> {
    return this.http.get(`${this.api}/asistencia/`, {
      params: this.limpiarParams({ ...filtros, formato: 'xlsx' }),
      responseType: 'blob'
    });
  }

  // ===== Pagos =====

  obtenerPagos(filtros: FiltrosPagosReporte): Observable<ApiResponse<ReportePagosData>> {
    return this.http.get<ApiResponse<ReportePagosData>>(`${this.api}/pagos/`, {
      params: this.limpiarParams(filtros)
    });
  }

  exportarPagos(filtros: FiltrosPagosReporte): Observable<Blob> {
    return this.http.get(`${this.api}/pagos/`, {
      params: this.limpiarParams({ ...filtros, formato: 'xlsx' }),
      responseType: 'blob'
    });
  }

  // ===== Notas =====

  obtenerNotas(filtros: FiltrosNotasReporte): Observable<ApiResponse<ReporteNotasData>> {
    return this.http.get<ApiResponse<ReporteNotasData>>(`${this.api}/notas/`, {
      params: this.limpiarParams(filtros)
    });
  }

  exportarNotas(filtros: FiltrosNotasReporte): Observable<Blob> {
    return this.http.get(`${this.api}/notas/`, {
      params: this.limpiarParams({ ...filtros, formato: 'xlsx' }),
      responseType: 'blob'
    });
  }

  // Descarga un Blob como archivo, igual que el acta en PDF del módulo de Notas.
  descargar(blob: Blob, nombreArchivo: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
