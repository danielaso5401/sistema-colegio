import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, from, map, switchMap, throwError } from 'rxjs';

import { environment } from '../../environments/environment';

export interface FiltrosCarnets {
  id_periodo: number;
  id_grado?: number | null;
  id_seccion?: number | null;
}

export interface AlumnoCarnet {
  id_estudiante: number;
  codigo: string;
  apellidos: string;
  nombres: string;
  grado: string;
  seccion: string;
}

/** Impresión de carnets (9 x 6 cm, 8 por hoja A4): GET /api/reportes/carnets/. */
@Injectable({ providedIn: 'root' })
export class CarnetsService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/reportes/carnets/`;

  /** Quiénes saldrían en el PDF (sin generarlo). */
  alumnos(filtros: FiltrosCarnets): Observable<AlumnoCarnet[]> {
    return this.http.get<{ data: AlumnoCarnet[] }>(this.api, { params: this.params({ ...filtros, vista: 'lista' }) })
      .pipe(map(r => r.data ?? []));
  }

  /** El PDF con todos los carnets. Si falla, convierte el cuerpo (un Blob) en el JSON de error
   * para que el mensaje del backend llegue a la pantalla. */
  pdf(filtros: FiltrosCarnets): Observable<Blob> {
    return this.http.get(this.api, { params: this.params(filtros), responseType: 'blob' }).pipe(
      catchError((err: HttpErrorResponse) => {
        if (!(err.error instanceof Blob)) return throwError(() => err);
        return from(err.error.text()).pipe(switchMap(texto => {
          let cuerpo: unknown = texto;
          try { cuerpo = JSON.parse(texto); } catch { /* no era JSON */ }
          return throwError(() => new HttpErrorResponse({ error: cuerpo, status: err.status, statusText: err.statusText, url: err.url ?? undefined }));
        }));
      })
    );
  }

  private params(filtros: object): HttpParams {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== undefined && valor !== '') params = params.set(clave, String(valor));
    }
    return params;
  }
}
