import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  FiltrosGrupoNotas,
  NotaBulkPayload,
  NotaGrupoBulkPayload,
  NotaItemPayload,
  RegistroNotaGrupo,
  ResumenNotas
} from '../models/nota.model';

@Injectable({
  providedIn: 'root'
})
export class NotaService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/student-grades/`;

  private paramsDeFiltros(filtros: FiltrosGrupoNotas): HttpParams {
    return new HttpParams()
      .set('period_id', filtros.period_id)
      .set('level_id', filtros.level_id)
      .set('grade_id', filtros.grade_id)
      .set('section_id', filtros.section_id)
      .set('course_id', filtros.course_id)
      .set('bimestre', filtros.bimestre);
  }

  // GET /group/ -> matriculados del grado/sección + sus 3 componentes de nota (EC1/EC2/EXAMEN)
  // en ese curso/bimestre (con nota=null si aún no existen)
  obtenerGrupo(filtros: FiltrosGrupoNotas): Observable<ApiResponse<RegistroNotaGrupo[]>> {
    return this.http.get<ApiResponse<RegistroNotaGrupo[]>>(`${this.api}group/`, {
      params: this.paramsDeFiltros(filtros)
    });
  }

  // POST /bulk/ (sin "registros") -> alta individual/masiva simple, por id_matricula
  guardarMasivo(payload: NotaBulkPayload): Observable<ApiResponse<RegistroNotaGrupo[]>> {
    return this.http.post<ApiResponse<RegistroNotaGrupo[]>>(`${this.api}bulk/`, payload);
  }

  // POST /bulk/ (con "registros") -> guarda el grupo completo devuelto por /group/:
  // crea o actualiza cada componente según traiga o no id_nota.
  guardarGrupo(payload: NotaGrupoBulkPayload): Observable<ApiResponse<RegistroNotaGrupo[]>> {
    return this.http.post<ApiResponse<RegistroNotaGrupo[]>>(`${this.api}bulk/`, payload);
  }

  crear(payload: NotaItemPayload): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(this.api, payload);
  }

  // PUT /{id}/ -> actualización individual (edición puntual de una nota ya guardada)
  actualizar(id: number, payload: Partial<NotaItemPayload>): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.api}${id}/`, payload);
  }

  eliminar(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.api}${id}/`);
  }

  // GET /summary/ -> promedio, nota máxima/mínima, aprobados/desaprobados
  obtenerResumen(filtros: Partial<FiltrosGrupoNotas>): Observable<ApiResponse<ResumenNotas>> {
    let params = new HttpParams();
    if (filtros.course_id) params = params.set('id_curso', filtros.course_id);
    if (filtros.bimestre) params = params.set('bimestre', filtros.bimestre);

    return this.http.get<ApiResponse<ResumenNotas>>(`${this.api}summary/`, { params });
  }
}
