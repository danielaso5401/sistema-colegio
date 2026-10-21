export type TipoSolicitud = 'REABRIR_ACTA' | 'DESCUENTO';
export type EstadoSolicitud = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'CANCELADA';

/** Nombres ya resueltos por el backend para mostrar la solicitud. */
export interface DetalleSolicitud {
  solicitante: string;
  resuelto_por_nombre: string | null;
  // REABRIR_ACTA
  curso?: string;
  periodo?: number | null;
  bimestre?: string;
  // DESCUENTO
  alumno?: string;
  codigo?: string | null;
  porcentaje?: number;
  // ambos
  grado_seccion?: string;
}

export interface Solicitud {
  id_solicitud: number;
  tipo: TipoSolicitud;
  estado: EstadoSolicitud;
  motivo: string;
  datos: Record<string, any>;
  solicitado_por: number | null;
  respuesta: string | null;
  resuelto_por: number | null;
  resuelto_at: string | null;
  created_at: string;
  detalle: DetalleSolicitud;
}

export interface GrupoActa {
  id_curso: number;
  id_periodo: number;
  id_grado: number;
  id_seccion: number;
  bimestre: string;
}

/** GET /requests/discount-context/: lo necesario para pedir un descuento (sin la cuenta completa). */
export interface ContextoDescuento {
  id_matricula: number;
  id_periodo: number;
  plan: { monto_pension: number; descuento_minimo: number; descuento_maximo: number } | null;
  descuento_actual: number | null;
  pensiones_pendientes: number;
  solicitud_pendiente: { id_solicitud: number; porcentaje: number } | null;
}
