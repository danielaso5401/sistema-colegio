export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// Fila de pago PENDIENTE (pendiente o ya vencido) lista para mandar recordatorio.
export interface PagoRecordatorio {
  id_pago: number;
  id_estudiante: number;
  estudiante: string;
  codigo: string;
  email: string;
  grado: string;
  seccion: string;
  tipo: 'PENSION' | 'MATRICULA' | 'OTRO';
  monto: number;
  fecha_pago: string; // "YYYY-MM-DD"
}

export interface ResultadoEnvio {
  id_pago: number;
  ok: boolean;
  error: string | null;
}

export type TipoMensaje =
  | 'RECORDATORIO_PENDIENTE'
  | 'RECORDATORIO_VENCIDO'
  | 'CARNET'
  | 'ASISTENCIA_MENSUAL'
  | 'ASISTENCIA_DIARIA'
  | 'ASISTENCIA_SEMANAL';
export type OrigenMensaje = 'MANUAL' | 'AUTOMATICO';
export type EstadoMensaje = 'ENVIADO' | 'ERROR';

export interface MessageLog {
  id_mensaje: number;
  tipo: TipoMensaje;
  origen: OrigenMensaje;
  id_estudiante: number | null;
  id_pago: number | null;
  destinatario: string;
  asunto: string;
  estado: EstadoMensaje;
  detalle_error: string | null;
  created_at: string;
}

export interface ResumenAsistencia {
  total_asistio: number;
  total_falta: number;
  total_tardanza: number;
  total_justificado: number;
  total_registros: number;
  porcentaje_asistencia: number;
}

// Fila de GET /academic/student-list/ (vw_students), reusada aquí para los selectores
// de Carné y Asistencia Mensual.
export interface AlumnoVista {
  id_estudiante: number;
  codigo: string;
  estudiante: string;
  email: string | null;
  grado: string;
  seccion: string;
  id_grado: number;
  id_seccion: number;
}

export type FrecuenciaAsistencia = 'DIARIO' | 'SEMANAL' | 'MENSUAL';

// Respuesta de GET/PUT /messaging/programacion/asistencia/
export interface ProgramacionAsistencia {
  configurada: boolean;
  activo: boolean;
  frecuencia: FrecuenciaAsistencia;
  dia_semana: number | null; // 0 = lunes ... 6 = domingo (solo semanal)
  dia_mes: number | null;    // 1-28 (solo mensual)
  hora: string;              // "HH:mm"
  ultimo_envio_at: string | null;
  proximo_envio: string | null;
}
