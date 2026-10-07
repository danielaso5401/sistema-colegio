import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  Asignacion,
  Aula,
  AulaPayload,
  HorarioPayload,
  HorarioRaw,
  Recreo,
  RecreoPayload
} from '../models/horario.model';

@Injectable({
  providedIn: 'root'
})
export class HorarioService {

  private http = inject(HttpClient);

  private apiHorarios = `${environment.apiUrl}/academic/schedules/`;
  private apiAulas = `${environment.apiUrl}/academic/classrooms/`;
  private apiAsignaciones = `${environment.apiUrl}/academic/teacher-assignments/`;
  private apiRecesos = `${environment.apiUrl}/academic/recesses/`;

  listar(): Observable<ApiResponse<HorarioRaw[]>> {
    return this.http.get<ApiResponse<HorarioRaw[]>>(this.apiHorarios);
  }

  crear(payload: HorarioPayload): Observable<ApiResponse<HorarioRaw>> {
    return this.http.post<ApiResponse<HorarioRaw>>(this.apiHorarios, payload);
  }

  actualizar(id: number, payload: Partial<HorarioPayload>): Observable<ApiResponse<HorarioRaw>> {
    return this.http.put<ApiResponse<HorarioRaw>>(`${this.apiHorarios}${id}/`, payload);
  }

  eliminar(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.apiHorarios}${id}/`);
  }

  listarAulas(): Observable<ApiResponse<Aula[]>> {
    return this.http.get<ApiResponse<Aula[]>>(this.apiAulas);
  }

  crearAula(payload: AulaPayload): Observable<ApiResponse<Aula>> {
    return this.http.post<ApiResponse<Aula>>(this.apiAulas, payload);
  }

  // GET /academic/teacher-assignments/ -> vista ya aplanada (vw_teacher_assignments);
  // responde un arreglo plano, sin el envoltorio {success,message,data} de los demás endpoints.
  listarAsignaciones(): Observable<Asignacion[]> {
    return this.http.get<Asignacion[]>(this.apiAsignaciones);
  }

  listarRecesos(): Observable<ApiResponse<Recreo[]>> {
    return this.http.get<ApiResponse<Recreo[]>>(this.apiRecesos);
  }

  crearReceso(payload: RecreoPayload): Observable<ApiResponse<Recreo>> {
    return this.http.post<ApiResponse<Recreo>>(this.apiRecesos, payload);
  }

  eliminarReceso(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.apiRecesos}${id}/`);
  }
}
