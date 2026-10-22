import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { CobrosAnulados, EstadoMatricula, MatriculaEdicionPayload, MatriculaPayload, ResumenCobros } from '../models/enrollment.model';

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

  // PUT /academic/enrollments/{id}/ -> cambia grado/sección/estado. Si pasa a MATRICULADO, el
  // backend le genera sus cobros (data.cobros_generados).
  actualizar(idMatricula: number, payload: MatriculaEdicionPayload): Observable<any> {
    return this.http.put(`${this.api}${idMatricula}/`, payload);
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

/**
 * Texto para avisar qué pasó con los cobros al guardar la matrícula (respuesta de crear/actualizar):
 * los que se generaron al quedar MATRICULADO o los que se anularon al retirarlo o trasladarlo.
 * null si la operación no tocó cobros.
 */
export function avisoCobrosGenerados(resp: any): { texto: string; sinPlan: boolean } | null {
  const generados: ResumenCobros | null | undefined = resp?.data?.cobros_generados;
  if (generados) return { texto: generados.mensaje, sinPlan: generados.sin_plan };
  const anulados: CobrosAnulados | null | undefined = resp?.data?.cobros_anulados;
  if (anulados) return { texto: anulados.mensaje, sinPlan: false };
  return null;
}
