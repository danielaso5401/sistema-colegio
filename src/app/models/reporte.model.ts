export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CatalogoItem {
  id: number;
  nombre: string;
}

// ===== Asistencia =====

export type EstadoAsistencia = 'ASISTIO' | 'FALTA' | 'TARDANZA' | 'JUSTIFICADO';

export interface FiltrosAsistenciaReporte {
  id_periodo: number;
  id_grado?: number | null;
  id_seccion?: number | null;
  estado?: EstadoAsistencia | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
}

export interface FilaAsistenciaReporte {
  codigo: string;
  estudiante: string;
  grado: string;
  seccion: string;
  fecha: string;
  estado: EstadoAsistencia;
  estado_label: string;
  hora_entrada: string | null;
  hora_salida: string | null;
  observacion: string | null;
}

export interface ResumenAsistenciaAlumno {
  codigo: string;
  estudiante: string;
  grado: string;
  seccion: string;
  total: number;
  ASISTIO: number;
  FALTA: number;
  TARDANZA: number;
  JUSTIFICADO: number;
  porcentaje_asistencia: number;
}

export interface ReporteAsistenciaData {
  filas: FilaAsistenciaReporte[];
  resumen: ResumenAsistenciaAlumno[];
}

// ===== Pagos =====

export type TipoPagoReporte = 'PENSION' | 'MATRICULA' | 'OTRO';
export type EstadoPagoReporte = 'PENDIENTE' | 'PAGADO' | 'ANULADO';

export interface FiltrosPagosReporte {
  id_periodo?: number | null;
  id_grado?: number | null;
  id_seccion?: number | null;
  tipo?: TipoPagoReporte | null;
  estado?: EstadoPagoReporte | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
}

export interface FilaPagoReporte {
  codigo: string;
  estudiante: string;
  grado: string;
  seccion: string;
  concepto: TipoPagoReporte;
  concepto_label: string;
  monto: number;
  fecha: string;
  estado: EstadoPagoReporte;
  estado_label: string;
}

export interface ResumenPagos {
  total_registros: number;
  total_recaudado: number;
  total_pendiente: number;
  total_anulado: number;
  por_tipo: { concepto: string; cantidad: number; monto: number }[];
}

export interface ReportePagosData {
  filas: FilaPagoReporte[];
  resumen: ResumenPagos;
}

// ===== Notas =====

export type BimestreReporte = 'I' | 'II' | 'III' | 'IV';

export interface FiltrosNotasReporte {
  id_periodo: number;
  id_grado: number;
  id_seccion?: number | null;
  id_curso: number;
  bimestre: BimestreReporte;
}

export interface FilaNotaReporte {
  codigo: string;
  estudiante: string;
  grado: string;
  seccion: string;
  ec1: number | null;
  ec2: number | null;
  examen: number | null;
  promedio: number | null;
  logro: string;
  condicion: string;
}

export interface ReporteNotasData {
  filas: FilaNotaReporte[];
}
