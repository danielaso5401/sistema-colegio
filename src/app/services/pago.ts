import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  ApiResponse,
  FiltrosGrupoPagos,
  PagoGenerarGrupoPayload,
  PagoGrupoBulkPayload,
  PagoItemPayload,
  PagoRaw,
  RegistrarPagoPayload,
  RegistroPagoGrupo,
  ResumenPagos
} from '../models/pago.model';

@Injectable({
  providedIn: 'root'
})
export class PagoService {

  private http = inject(HttpClient);

  private api = `${environment.apiUrl}/academic/payments/`;

  private paramsDeGrupo(filtros: FiltrosGrupoPagos): HttpParams {
    let params = new HttpParams()
      .set('period_id', filtros.period_id)
      .set('level_id', filtros.level_id)
      .set('grade_id', filtros.grade_id)
      .set('section_id', filtros.section_id)
      .set('tipo', filtros.tipo);

    if (filtros.mes) params = params.set('mes', filtros.mes);

    return params;
  }

  // GET /payments/ (sin parámetros obligatorios) -> todos los cobros de la organización, sin
  // acotar a un grado/sección. Para mostrarlos se cruzan con /academic/student-list/ por
  // id_matricula (ver ListaPagos.cargarPagos()).
  listarTodos(): Observable<ApiResponse<PagoRaw[]>> {
    return this.http.get<ApiResponse<PagoRaw[]>>(this.api);
  }

  // GET /group/ -> matriculados del grado/sección + su cobro de ese tipo/mes (si ya existe)
  obtenerGrupo(filtros: FiltrosGrupoPagos): Observable<ApiResponse<RegistroPagoGrupo[]>> {
    return this.http.get<ApiResponse<RegistroPagoGrupo[]>>(`${this.api}group/`, {
      params: this.paramsDeGrupo(filtros)
    });
  }

  // POST /group/generate/ -> asegura (idempotente) un cobro PENDIENTE por cada matriculado
  // del grupo que aún no lo tenga, y devuelve el grupo ya armado
  generarGrupo(
    filtros: Pick<FiltrosGrupoPagos, 'period_id' | 'level_id' | 'grade_id' | 'section_id'>,
    payload: PagoGenerarGrupoPayload
  ): Observable<ApiResponse<{ total_matriculados: number; cobros_creados: number; grupo: RegistroPagoGrupo[] }>> {
    const params = new HttpParams()
      .set('period_id', filtros.period_id)
      .set('level_id', filtros.level_id)
      .set('grade_id', filtros.grade_id)
      .set('section_id', filtros.section_id);

    return this.http.post<ApiResponse<{ total_matriculados: number; cobros_creados: number; grupo: RegistroPagoGrupo[] }>>(
      `${this.api}group/generate/`, payload, { params }
    );
  }

  // POST /bulk/ -> guarda el grupo completo devuelto por /group/: crea o actualiza cada
  // fila según traiga o no id_pago (solo aplica a cobros aún PENDIENTES)
  guardarGrupo(payload: PagoGrupoBulkPayload): Observable<ApiResponse<RegistroPagoGrupo[]>> {
    return this.http.post<ApiResponse<RegistroPagoGrupo[]>>(`${this.api}bulk/`, payload);
  }

  crear(payload: PagoItemPayload): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(this.api, payload);
  }

  actualizar(id: number, payload: Partial<PagoItemPayload>): Observable<ApiResponse<any>> {
    return this.http.put<ApiResponse<any>>(`${this.api}${id}/`, payload);
  }

  // POST /{id}/pagar/ -> marca un cobro PENDIENTE como PAGADO (con o sin comprobante)
  registrarPago(id: number, payload: RegistrarPagoPayload): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.api}${id}/pagar/`, payload);
  }

  // POST /{id}/anular/ -> anula un cobro (PENDIENTE o PAGADO)
  anular(id: number): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.api}${id}/anular/`, {});
  }

  eliminar(id: number): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.api}${id}/`);
  }

  // GET /summary/ -> monto recaudado/pendiente, conteo por estado, vencidos
  obtenerResumen(filtros: Partial<{ tipo: string; id_matricula: number; estado: string }>): Observable<ApiResponse<ResumenPagos>> {
    let params = new HttpParams();
    if (filtros.tipo) params = params.set('tipo', filtros.tipo);
    if (filtros.estado) params = params.set('estado', filtros.estado);
    if (filtros.id_matricula) params = params.set('id_matricula', filtros.id_matricula);

    return this.http.get<ApiResponse<ResumenPagos>>(`${this.api}summary/`, { params });
  }
}
