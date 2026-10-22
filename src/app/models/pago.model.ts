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

// Grado/sección al que se le genera un mismo cobro (POST /payments/group/generate/)
export interface GrupoCobro {
  period_id: number;
  level_id: number;
  grade_id: number;
  section_id: number;
}

export interface PagoItemPayload {
  id_matricula: number;
  tipo: TipoPago;
  monto: number;
  fecha_pago: string;    // al crear: el vencimiento
  descripcion?: string;  // concepto; obligatorio en OTRO
}

export interface PagoGenerarGrupoPayload {
  tipo: TipoPago;
  monto: number;
  fecha_pago: string;
  descripcion?: string;  // concepto; obligatorio en OTRO
}

export interface RegistrarPagoPayload {
  fecha_pago?: string;
  id_voucher?: number;
  codigo_voucher?: string;
  codigo_validacion?: string;
  archivo_pdf?: string;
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
  descripcion?: string | null;
  monto: string | null; // el backend serializa el Decimal como string
  fecha_pago: string | null;
  fecha_vencimiento?: string | null;
  estado: EstadoPago;
  updated_at: string;
}

export interface EventoPagoCambiado {
  type: 'payment.changed';
  action: 'created' | 'updated';
  registros: RegistroPagoRealtime[];
}

// ===== Estado de cuenta por alumno (GET /payments/accounts/) =====

export type SituacionCuenta = 'CON_DEUDA' | 'AL_DIA' | 'SIN_COBROS';

export interface CuentaAlumno {
  id_matricula: number;
  id_estudiante: number;
  codigo: string | null;
  nombres: string | null;
  apellidos: string | null;
  foto: string | null;
  id_periodo: number;
  id_grado: number;
  id_seccion: number;
  estado_matricula: string;
  total: number;
  pagado: number;
  pendiente: number;
  vencido: number;
  cobros_vencidos: number;
  proximo: { tipo: TipoPago; monto: number; fecha_pago: string | null; descripcion?: string | null } | null;
  descuento: number | null; // % de descuento especial deducido de la pensión (null si no hay plan)
  situacion: SituacionCuenta;
  hermanos?: HermanoCuenta[]; // comparten apoderado
}

/** Hermano de un alumno en Pagos: id_matricula es su matrícula del mismo período (para abrir su cuenta). */
export interface HermanoCuenta {
  id_estudiante: number;
  nombre: string;
  codigo: string | null;
  grado_seccion: string | null;
  id_matricula: number | null;
}

export interface CobroCuenta {
  id_pago: number;
  tipo: TipoPago;
  descripcion: string | null;       // concepto ("Pensión de marzo 2026", "Uniforme")
  monto: number | null;
  fecha_vencimiento: string | null; // no cambia al pagar
  fecha_pago: string | null;        // pendiente: = vencimiento; pagado: fecha real del pago
  estado: EstadoPago;
  id_voucher: number | null;
  vencido: boolean;
}

// GET /payments/accounts/{id_matricula}/: la cuenta con el detalle de cobros y el plan de su nivel
export interface CuentaDetalle extends CuentaAlumno {
  plan: { monto_matricula: number; monto_pension: number; descuento_minimo: number; descuento_maximo: number } | null;
  cobros: CobroCuenta[];
  pensiones_actualizadas?: number;
  pagos_registrados?: number;   // pago total
  monto_registrado?: number;
}

// GET /payments/{id}/detail/
export interface DetallePago {
  id_pago: number;
  tipo: TipoPago;
  descripcion: string | null;
  estado: EstadoPago;
  monto: number | null;
  fecha_vencimiento: string | null;
  fecha_pago: string | null;          // solo si está pagado
  alumno: string | null;
  codigo_alumno: string | null;
  id_matricula: number;
  id_periodo: number | null;
  creado_por: string | null;
  creado_at: string | null;
  registrado_por: string | null;      // quien registró el pago
  anulado_por: string | null;
  actualizado_at: string | null;
  comprobante: { id_voucher: number; codigo_voucher: string | null; codigo_validacion: string | null;
                 fecha_emision: string | null; archivo_pdf: string | null } | null;
  mismo_comprobante: { id_pago: number; tipo: TipoPago; descripcion: string | null; monto: number; fecha_vencimiento: string | null }[];
}
