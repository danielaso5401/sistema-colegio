import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AsignacionProfesor, Profesor } from '../models/profesor.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ProfesoresService {
  private apiUrl = environment.apiUrl + '/academic/';

  constructor(private http: HttpClient) {}

  getProfesoresAsignaciones(): Observable<AsignacionProfesor[]> {
    return this.http.get<AsignacionProfesor[]>(this.apiUrl + 'teacher-assignments/');
  }

  getAsignacionesDelProfesor(id_docente: number): Observable<AsignacionProfesor[]> {
    return this.http.get<AsignacionProfesor[]>(
      `${this.apiUrl}teacher-assignments/?id_docente=${id_docente}`,
    );
  }

  getProfesores(): Observable<Profesor[]> {
    return this.http.get<Profesor[]>(this.apiUrl + 'teachers/');
  }

  eliminarAsignacion(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}teacher-assignments/${id}`);
  }

  eliminarProfesor(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}teachers/with-assignments/${id}/`);
  }

  // POST /academic/teachers/with-assignments/ -> crea el docente junto con sus asignaciones
  // (mismo patrón que students/with-guardians/; antes apuntaba por error a 'teachers/' a secas)
  crearProfesor(payload: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}teachers/with-assignments/`, payload);
  }

  // PUT /academic/teachers/with-assignments/{id}/ -> actualiza el docente y reemplaza sus
  // asignaciones. Misma URL que el DELETE (arriba); no hay un contrato de edición confirmado
  // aparte, así que se infiere por convención REST (mismo recurso, distinto verbo).
  actualizarProfesor(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}teachers/with-assignments/${id}/`, payload);
  }
}
