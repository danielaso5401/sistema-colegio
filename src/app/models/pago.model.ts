// Envoltorio estándar de respuesta del backend: { success, message, data }
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CatalogoItem {
  id: number;
  nombre: string;
}

export type TipoPago = 'PENSION' | 'MATRICULA' | 'OTRO';
export type EstadoPago = 'PENDIENTE' | 'PAGADO' | 'ANULADO';

export interface FiltrosGrupoPagos {
  period_id: number;
  level_id: number;
  grade_id: number;
  section_id: number;
  tipo: TipoPago;
  // 'YYYY-MM'; obligatorio solo para PENSION (distingue el mes cobrado)
  mes?: string;
}

// Fila devuelta por GET /payments/group/: el alumno matriculado + su cobro de ese tipo
// (y mes, si es PENSION), si ya existe
export interface RegistroPagoGrupo {
  id_estudiante: number;
  codigo: string;
  nombres: string;
  apellidos: string;
  foto: string | null;
  id_matricula: number;
  id_grado?: number;
  id_seccion?: number;
  id_periodo?: number;
  tipo: TipoPago;
  id_pago: number | null;
  id_voucher: number | null;
  monto: number | null;
  // Mientras PENDIENTE: fecha en que corresponde cobrarlo. En PAGADO: fecha real de pago.
  fecha_pago: string | null;
  estado: EstadoPago | null;
  vencido: boolean;
}

// Fila cruda devuelta por GET /payments/ (sin cruzar con datos del alumno; eso lo arma el
// frontend uniendo por id_matricula con /academic/student-list/, ver ListaPagos.cargarPagos()).
export interface PagoRaw {
  id_pago: number;
  id_estudiante: number;
  id_matricula: number;
  id_voucher: number | null;
  fecha_pago: string | null;
  monto: number | null;
  tipo: TipoPago;
  estado: EstadoPago;
}

export interface PagoItemPayload {
  id_matricula: number;
  tipo: TipoPago;
  monto: number;
  fecha_pago: string;
}

// Fila que se reenvía tras editar /group/: con id_pago es update, sin id_pago es alta
export interface PagoGrupoItemPayload {
  id_pago: number | null;
  id_matricula: number;
  monto?: number;
  fecha_pago?: string;
}

export interface PagoGrupoBulkPayload {
  tipo: TipoPago;
  id_periodo?: number;
  id_grado?: number;
  id_seccion?: number;
  registros: PagoGrupoItemPayload[];
}

export interface PagoGenerarGrupoPayload {
  tipo: TipoPago;
  monto: number;
  fecha_pago: string;
}

export interface RegistrarPagoPayload {
  fecha_pago?: string;
  id_voucher?: number;
  codigo_voucher?: string;
  codigo_validacion?: string;
  archivo_pdf?: string;
}

export interface ResumenPagos {
  total: number;
  monto_recaudado: number;
  monto_pendiente: number;
  conteo: { PENDIENTE: number; PAGADO: number; ANULADO: number };
  vencidos: number;
}

// Evento WebSocket (ws/payments/) emitido por el backend cuando cambian pagos de la organización
export interface RegistroPagoRealtime {
  id_pago: number;
  id_matricula: number;
  id_estudiante: number | null;
  id_periodo: number | null;
  id_grado: number | null;
  id_seccion: number | null;
  id_voucher: number | null;
  tipo: TipoPago;
  monto: string | null; // el backend serializa el Decimal como string
  fecha_pago: string | null;
  estado: EstadoPago;
  updated_at: string;
}

export interface EventoPagoCambiado {
  type: 'payment.changed';
  action: 'created' | 'updated';
  registros: RegistroPagoRealtime[];
}
