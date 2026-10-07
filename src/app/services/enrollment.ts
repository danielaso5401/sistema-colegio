import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { EstadoMatricula, MatriculaPayload } from '../models/enrollment.model';

export interface FiltrosMatricula {
  id_estudiante?: number;
  id_grado?: number;
  id_seccion?: number;
  id_periodo?: number;
  estado?: EstadoMatricula;
}

@Injectable({
  providedIn: 'root'
})
export class EnrollmentService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/academic/enrollments/`;

  // POST /academic/enrollments/ -> matricula a un estudiante ya creado en un grado/sección/período
  crear(payload: MatriculaPayload): Observable<any> {
    return this.http.post(this.api, payload);
  }

  // GET /academic/enrollments/?id_estudiante=&id_grado=&id_seccion=&id_periodo=&estado=
  listar(filtros: FiltrosMatricula = {}): Observable<any> {
    let params = new HttpParams();
    Object.entries(filtros).forEach(([clave, valor]) => {
      if (valor !== undefined && valor !== null && valor !== '') {
        params = params.set(clave, valor as string | number);
      }
    });
    return this.http.get(this.api, { params });
  }
}
