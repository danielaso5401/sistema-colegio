import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { SIN_BLOQUEO } from '../shared/bloqueo/bloqueo';
import {
  ApiResponse,
  AsistenciaBulkPayload,
  FiltrosAsistencia,
  GeneracionDiaria,
  GrupoGenerado,
  RegistroAsistencia,
  ResumenAsistencia
} from '../models/asistencia.model';

@Injectable({
  providedIn: 'root'
})
export class AsistenciaService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/student-attendances/`;

  private paramsDeFiltros(filtros: FiltrosAsistencia): HttpParams {
    return new HttpParams()
      .set('period_id', filtros.period_id)
      .set('level_id', filtros.level_id)
      .set('grade_id', filtros.grade_id)
      .set('section_id', filtros.section_id)
      .set('date', filtros.date);
  }

  // GET /group/ -> matriculados del grado/sección + su estado en la fecha (si ya existe)
  obtenerGrupo(filtros: FiltrosAsistencia): Observable<ApiResponse<RegistroAsistencia[]>> {
    return this.http.get<ApiResponse<RegistroAsistencia[]>>(`${this.api}group/`, {
      params: this.paramsDeFiltros(filtros)
    });
  }

  // POST /bulk/ -> guardado masivo transaccional de toda la lista
  guardarMasivo(payload: AsistenciaBulkPayload): Observable<ApiResponse<RegistroAsistencia[]>> {
    return this.http.post<ApiResponse<RegistroAsistencia[]>>(`${this.api}bulk/`, payload);
  }

  // PUT /{id}/ -> actualización individual (edición puntual de un registro ya guardado)
  actualizar(id: number, payload: Partial<AsistenciaBulkPayload['registros'][number]>): Observable<ApiResponse<RegistroAsistencia>> {
    return this.http.put<ApiResponse<RegistroAsistencia>>(`${this.api}${id}/`, payload);
  }

  // GET /summary/ -> indicadores y porcentajes
  obtenerResumen(filtros: FiltrosAsistencia): Observable<ApiResponse<ResumenAsistencia>> {
    return this.http.get<ApiResponse<ResumenAsistencia>>(`${this.api}summary/`, {
      params: this.paramsDeFiltros(filtros)
    });
  }

  // POST /generate-daily/ -> crea la base de asistencia del día para TODA la organización
  // (ya no se usa desde el flujo normal de búsqueda; ver group/generate/ más abajo, que es
  // idempotente, a nivel de grupo y devuelve el grupo ya armado en una sola llamada).
  generarAsistenciaDiaria(fecha: string): Observable<ApiResponse<GeneracionDiaria>> {
    return this.http.post<ApiResponse<GeneracionDiaria>>(`${this.api}generate-daily/`, { fecha });
  }

  // POST /group/generate/ -> asegura (idempotente, a prueba de condiciones de carrera) la
  // asistencia base de ESE grupo (período/nivel/grado/sección) en esa fecha, y devuelve el
  // grupo ya armado (mismo formato que GET /group/, con id_asistencia real). Mismos query
  // params que GET /group/; el GET queda intacto y sin efectos secundarios.
  generarGrupo(filtros: FiltrosAsistencia): Observable<ApiResponse<GrupoGenerado>> {
    return this.http.post<ApiResponse<GrupoGenerado>>(`${this.api}group/generate/`, null, {
      params: this.paramsDeFiltros(filtros),
      // Es la carga de la grilla (tiene su propio indicador): no bloquea la pantalla.
      context: new HttpContext().set(SIN_BLOQUEO, true)
    });
  }
}
