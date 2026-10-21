import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApoderadoPorDni, Hermano } from '../models/hermano.model';

@Injectable({
  providedIn: 'root'
})
export class StudentService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/students/`;
  private apiView = `${environment.apiUrl}/academic/student-list/`;

  getAll(): Observable<any> {
    return this.http.get(this.api);
  }

  getById(id: number): Observable<any> {
    return this.http.get(`${this.api}${id}/`);
  }

  create(student: any): Observable<any> {
    return this.http.post(this.api, student);
  }

  update(id: number, student: any): Observable<any> {
    return this.http.put(`${this.api}${id}/`, student);
  }

  delete(id: number): Observable<any> {
    return this.http.delete(`${this.api}${id}/`);
  }

  getAllView(): Observable<any> {
    return this.http.get(this.apiView);
  }
  getByIdView(id: number): Observable<any> {
    return this.http.get(`${this.apiView}${id}/`);
  }

  // POST /academic/students/with-guardians/ -> crea el estudiante junto con sus apoderados (mismo patrón que teachers/with-assignments/)
  crearConApoderados(payload: any): Observable<any> {
    return this.http.post(`${this.api}with-guardians/`, payload);
  }

  // GET /academic/students/siblings/ -> {id_estudiante: hermanos}: alumnos que comparten apoderado
  // (o DNI de apoderado). Solo vienen los que tienen hermanos.
  hermanos(): Observable<Record<string, Hermano[]>> {
    return this.http.get<Record<string, Hermano[]>>(`${this.api}siblings/`);
  }

  // GET /academic/students/guardian-by-dni/?dni= -> si ese DNI ya es de un apoderado: sus datos y alumnos
  apoderadoPorDni(dni: string): Observable<ApoderadoPorDni> {
    return this.http.get<ApoderadoPorDni>(`${this.api}guardian-by-dni/`, { params: { dni } });
  }

  // GET /academic/students/{id}/guardians/ -> apoderados de un estudiante ya creado
  getGuardians(id: number): Observable<any> {
    return this.http.get(`${this.api}${id}/guardians/`);
  }

  // PUT /academic/students/{id}/guardians/ -> reemplaza la lista de apoderados del estudiante.
  // El backend solo confirmó el GET de esta ruta; el verbo/formato de escritura es un supuesto
  // razonable (mismo path, distinto verbo). Ajustar aquí si el backend espera otra cosa.
  actualizarGuardians(id: number, guardians: any[]): Observable<any> {
    return this.http.put(`${this.api}${id}/guardians/`, { guardians });
  }

}