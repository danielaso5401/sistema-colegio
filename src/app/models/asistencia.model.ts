export type EstadoAsistencia = 'ASISTIO' | 'FALTA' | 'TARDANZA' | 'JUSTIFICADO';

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

export interface FiltrosAsistencia {
  period_id: number;
  level_id: number;
  grade_id: number;
  section_id: number;
  date: string; // YYYY-MM-DD
}

// Fila devuelta por GET /group/ : el alumno matriculado + su estado en esa fecha (si ya existe)
export interface RegistroAsistencia {
  id_asistencia: number | null; // null si aún no se ha guardado asistencia para este alumno en la fecha
  id_estudiante: number;
  codigo: string;
  nombres: string;
  foto: string | null;
  id_matricula?: number;
  id_grado?: number;
  id_seccion?: number;
  id_periodo?: number;
  fecha?: string;
  estado: EstadoAsistencia | null; // null = aún sin marcar (recién generado por /generate-daily/)
  hora_entrada: string | null; // 'HH:mm'
  hora_salida: string | null;  // 'HH:mm'
  observacion: string | null;
}

export interface AsistenciaItemPayload {
  id_asistencia: number | null;
  id_estudiante: number;
  estado: EstadoAsistencia;
  hora_entrada: string | null;
  hora_salida: string | null;
  observacion: string | null;
}

export interface AsistenciaBulkPayload extends FiltrosAsistencia {
  registros: AsistenciaItemPayload[];
}

export interface ResumenAsistencia {
  total: number;
  asistieron: number;
  faltas: number;
  tardanzas: number;
  justificados: number;
  porcentaje_asistencia: number;
}

// Respuesta de POST /generate-daily/
export interface GeneracionDiaria {
  fecha: string;
  organization_id: number;
  registros_creados: number;
}

// Respuesta de POST /group/generate/ : asegura (idempotente) la asistencia base del grupo y la devuelve
export interface GrupoGenerado {
  fecha: string;
  total_matriculados: number;
  registros_creados: number;
  grupo: RegistroAsistencia[];
}

// Evento WebSocket (ws/attendance/) emitido por el backend cuando cambian registros de asistencia
// de la organización del usuario. Las horas llegan como 'HH:mm:ss'.
export interface RegistroAsistenciaRealtime {
  id_asistencia: number;
  id_estudiante: number;
  id_matricula: number;
  id_periodo: number | null;
  id_grado: number | null;
  id_seccion: number | null;
  fecha: string; // YYYY-MM-DD
  estado: EstadoAsistencia | null;
  hora_entrada: string | null;
  hora_salida: string | null;
  observacion: string | null;
  updated_at: string;
}

export interface EventoAsistenciaCambiada {
  type: 'attendance.changed';
  action: 'created' | 'updated';
  registros: RegistroAsistenciaRealtime[];
}

export type EstadoConexion = 'conectando' | 'conectado' | 'desconectado';

// Resumen por día, calculado en el navegador a partir de GET /group/ repetido en un rango de fechas (Historial/Estadísticas)
export interface DiaHistorial {
  fecha: string;
  total: number;
  asistieron: number;
  tardanzas: number;
  faltas: number;
  justificados: number;
  porcentaje: number;
}

// Fila del ranking de inasistencias (tab Estadísticas), calculada localmente sobre el mismo rango
export interface AlumnoAusentismo {
  id_estudiante: number;
  nombres: string;
  foto: string | null;
  faltas: number;
  tardanzas: number;
  justificados: number;
  porcentajeAsistencia: number;
}
