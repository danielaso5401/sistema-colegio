import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  CuentaAlumno,
  CuentaDetalle,
  DetallePago,
  GrupoCobro,
  PagoGenerarGrupoPayload,
  PagoItemPayload,
  RegistrarPagoPayload,
} from '../models/pago.model';

/**
 * Pagos (solo ADMIN). Los cobros de matrícula y pensiones los crea el backend al matricular
 * según el plan de costos; aquí se consulta el estado de cuenta de cada alumno y se cobra,
 * anula, aplica el descuento especial o se agrega un cobro suelto.
 */
@Injectable({
  providedIn: 'root'
})
export class PagoService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/payments/`;

  // ===== Estado de cuenta por alumno =====

  // GET /accounts/?id_periodo=&id_grado=&id_seccion= -> una fila por alumno con sus totales
  cuentas(filtros: { id_periodo: number; id_grado?: number | null; id_seccion?: number | null }): Observable<ApiResponse<CuentaAlumno[]>> {
    let params = new HttpParams().set('id_periodo', filtros.id_periodo);
    if (filtros.id_grado) params = params.set('id_grado', filtros.id_grado);
    if (filtros.id_seccion) params = params.set('id_seccion', filtros.id_seccion);
    return this.http.get<ApiResponse<CuentaAlumno[]>>(`${this.api}accounts/`, { params });
  }

  // GET /accounts/{id_matricula}/ -> la cuenta con sus cobros y el plan de costos de su nivel
  cuenta(idMatricula: number): Observable<ApiResponse<CuentaDetalle>> {
    return this.http.get<ApiResponse<CuentaDetalle>>(`${this.api}accounts/${idMatricula}/`);
  }

  // POST /accounts/{id_matricula}/discount/ -> descuento especial (%) en las pensiones pendientes; 0 lo quita
  aplicarDescuento(idMatricula: number, porcentaje: number): Observable<ApiResponse<CuentaDetalle>> {
    return this.http.post<ApiResponse<CuentaDetalle>>(`${this.api}accounts/${idMatricula}/discount/`, { porcentaje });
  }

  // POST /accounts/{id_matricula}/pay-all/ -> pago total: todos los pendientes (o ids_pago) con un
  // solo comprobante, todo o nada. Devuelve la cuenta ya actualizada.
  pagoTotal(idMatricula: number, payload: RegistrarPagoPayload & { ids_pago?: number[] }): Observable<ApiResponse<CuentaDetalle>> {
    return this.http.post<ApiResponse<CuentaDetalle>>(`${this.api}accounts/${idMatricula}/pay-all/`, payload);
  }

  // ===== Un cobro =====

  // GET /{id}/detail/ -> concepto, fechas, comprobante, quién lo registró y los demás cobros del comprobante
  detalle(id: number): Observable<ApiResponse<DetallePago>> {
    return this.http.get<ApiResponse<DetallePago>>(`${this.api}${id}/detail/`);
  }

  // POST / -> cobro suelto de una matrícula (p. ej. tipo OTRO)
  crear(payload: PagoItemPayload): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(this.api, payload);
  }

  // POST /{id}/pagar/ -> marca un cobro PENDIENTE como PAGADO (con o sin comprobante)
  registrarPago(id: number, payload: RegistrarPagoPayload): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.api}${id}/pagar/`, payload);
  }

  // POST /{id}/anular/ -> anula un cobro (PENDIENTE o PAGADO)
  anular(id: number): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.api}${id}/anular/`, {});
  }

  // ===== Por grupo =====

  // POST /group/generate/ -> asegura (idempotente) un mismo cobro PENDIENTE para cada matriculado
  // del grado/sección que aún no lo tenga
  generarGrupo(grupo: GrupoCobro, payload: PagoGenerarGrupoPayload): Observable<ApiResponse<{ total_matriculados: number; cobros_creados: number }>> {
    const params = new HttpParams()
      .set('period_id', grupo.period_id)
      .set('level_id', grupo.level_id)
      .set('grade_id', grupo.grade_id)
      .set('section_id', grupo.section_id);
    return this.http.post<ApiResponse<{ total_matriculados: number; cobros_creados: number }>>(
      `${this.api}group/generate/`, payload, { params }
    );
  }
}
