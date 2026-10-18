import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  ConfiguracionBulkPayload,
  ConfiguracionEvaluacion,
  EstadoActa,
  FiltrosGrupoNotas,
  LibretaAlumno,
  NotaBulkPayload,
  NotaGrupoBulkPayload,
  NotaItemPayload,
  ParametrosActa,
  RegistroNotaGrupo,
  ResumenNotas
} from '../models/nota.model';

@Injectable({
  providedIn: 'root'
})
export class NotaService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/student-grades/`;
  private apiConfig = `${environment.apiUrl}/academic/evaluation-configs/`;
  private apiActas = `${environment.apiUrl}/academic/actas/`;

  private paramsDeFiltros(filtros: FiltrosGrupoNotas): HttpParams {
    return new HttpParams()
      .set('period_id', filtros.period_id)
      .set('level_id', filtros.level_id)
      .set('grade_id', filtros.grade_id)
      .set('section_id', filtros.section_id)
      .set('course_id', filtros.course_id)
      .set('bimestre', filtros.bimestre);
  }

  private paramsDeActa(p: ParametrosActa): HttpParams {
    return new HttpParams()
      .set('id_curso', p.id_curso)
      .set('id_periodo', p.id_periodo)
      .set('id_grado', p.id_grado)
      .set('id_seccion', p.id_seccion)
      .set('bimestre', p.bimestre);
  }

  // GET /group/ -> matriculados del grado/sección + sus componentes de nota en ese curso/bimestre
  obtenerGrupo(filtros: FiltrosGrupoNotas): Observable<ApiResponse<RegistroNotaGrupo[]>> {
    return this.http.get<ApiResponse<RegistroNotaGrupo[]>>(`${this.api}group/`, {
      params: this.paramsDeFiltros(filtros)
    });
  }

  // GET /alumno/ -> libreta de una matrícula: todos sus cursos con nota en los cuatro bimestres
  obtenerLibreta(idMatricula: number): Observable<ApiResponse<LibretaAlumno>> {
    return this.http.get<ApiResponse<LibretaAlumno>>(`${this.api}alumno/`, {
      params: { id_matricula: idMatricula }
    });
  }

  // POST /bulk/ (sin "registros") -> alta individual/masiva simple, por id_matricula
  guardarMasivo(payload: NotaBulkPayload): Observable<ApiResponse<RegistroNotaGrupo[]>> {
    return this.http.post<ApiResponse<RegistroNotaGrupo[]>>(`${this.api}bulk/`, payload);
  }

  // POST /bulk/ (con "registros") -> guarda el grupo completo devuelto por /group/
  guardarGrupo(payload: NotaGrupoBulkPayload): Observable<ApiResponse<RegistroNotaGrupo[]>> {
    return this.http.post<ApiResponse<RegistroNotaGrupo[]>>(`${this.api}bulk/`, payload);
  }

  crear(payload: NotaItemPayload): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(this.api, payload);
  }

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

  // ===== Evaluaciones y pesos (por curso y bimestre) =====

  obtenerConfiguracion(idCurso: number, bimestre: string): Observable<ApiResponse<ConfiguracionEvaluacion[]>> {
    const params = new HttpParams().set('id_curso', idCurso).set('bimestre', bimestre);
    return this.http.get<ApiResponse<ConfiguracionEvaluacion[]>>(this.apiConfig, { params });
  }

  guardarConfiguracion(payload: ConfiguracionBulkPayload): Observable<ApiResponse<ConfiguracionEvaluacion[]>> {
    return this.http.post<ApiResponse<ConfiguracionEvaluacion[]>>(this.apiConfig, payload);
  }

  // ===== Acta =====

  obtenerEstadoActa(p: ParametrosActa): Observable<ApiResponse<EstadoActa>> {
    return this.http.get<ApiResponse<EstadoActa>>(`${this.apiActas}estado/`, { params: this.paramsDeActa(p) });
  }

  cerrarActa(p: ParametrosActa): Observable<ApiResponse<EstadoActa>> {
    return this.http.post<ApiResponse<EstadoActa>>(`${this.apiActas}cerrar/`, p);
  }

  // Devuelve el PDF del acta como Blob (el interceptor agrega el token igual que al resto)
  descargarActaPdf(p: ParametrosActa): Observable<Blob> {
    return this.http.get(`${this.apiActas}pdf/`, { params: this.paramsDeActa(p), responseType: 'blob' });
  }
}
