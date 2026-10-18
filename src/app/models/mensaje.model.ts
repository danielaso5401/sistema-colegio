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
  | 'ASISTENCIA_SEMANAL'
  | 'BOLETA_NOTAS';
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

// ===== Boletas de notas (GET /messaging/notas/, POST /messaging/notas/enviar/) =====

export type Bimestre = 'I' | 'II' | 'III' | 'IV';

export interface FiltroBoletas {
  id_periodo: number;
  id_grado: number;
  id_seccion: number;
  bimestre: Bimestre;
}

export interface CursoBoleta {
  curso: string;
  componentes: { nombre: string; nota: number | null }[];
  promedio: number | null;
  logro: string;
  condicion: 'Aprobado' | 'Desaprobado' | 'Sin nota';
}

export interface AlumnoBoleta {
  id_estudiante: number;
  codigo: string | null;
  estudiante: string;
  email: string | null;
  cursos: CursoBoleta[];
  promedio_general: number | null;
  logro_general: string;
  cursos_con_promedio: number;
  desaprobados: number;
  enviado_at: string | null;
}

export interface BoletasSeccion {
  grado: string;
  seccion: string;
  periodo: string;
  bimestre: string;
  cursos: string[];
  alumnos: AlumnoBoleta[];
}

export interface ResultadoEnvioBoleta {
  id_estudiante: number;
  ok: boolean;
  error: string | null;
}

// ===== Programaciones de envío automático (GET/POST /messaging/programaciones/) =====

export type TipoProgramacion = 'ASISTENCIA' | 'PAGOS_VENCIDOS' | 'PAGOS_POR_VENCER';
export type FrecuenciaProgramacion = 'UNA_VEZ' | 'DIARIO' | 'SEMANAL' | 'MENSUAL';

export interface ProgramacionPayload {
  tipo: TipoProgramacion;
  frecuencia: FrecuenciaProgramacion;
  activo: boolean;
  fecha_envio: string | null;      // YYYY-MM-DD (solo una vez)
  dia_semana: number | null;       // 0 = lunes ... 6 = domingo (solo semanal)
  dia_mes: number | null;          // 1-28 (solo mensual)
  hora: string;                    // HH:mm
  vigente_desde: string | null;    // vigencia opcional de las repetitivas
  vigente_hasta: string | null;
  dias_anticipacion: number | null; // solo pagos por vencer
}

export interface ProgramacionEnvio extends ProgramacionPayload {
  id_programacion: number;
  tipo_label: string;
  ultimo_envio_at: string | null;
  ultimo_resultado: string | null;
  proximo_envio: string | null;
}

export interface CatalogoProgramaciones {
  programaciones: ProgramacionEnvio[];
  tipos: { valor: TipoProgramacion; nombre: string }[];
  frecuencias: { valor: FrecuenciaProgramacion; nombre: string }[];
}
// ===== Estado de la API de Gmail (pestaña solo para administradores) =====

export type EstadoGmailApi = 'CONECTADO' | 'TOKEN_INVALIDO' | 'NO_CONFIGURADO';

export interface RegistroEnvioGmail {
  fecha: string;
  tipo: string;
  destinatario: string;
  asunto: string;
  detalle?: string | null;
}

export interface EstadoGmail {
  estado: EstadoGmailApi;
  metodo_activo: 'GMAIL_API' | 'SMTP' | 'NINGUNO';
  smtp_respaldo_configurado: boolean;
  configuracion: {
    cliente_configurado: boolean;
    token_configurado: boolean;
    scopes: string[];
    token_expira: string | null;
    token_expirado: boolean | null;
    tiene_refresh_token: boolean;
    error_lectura: string | null;
  };
  ultimos_30_dias: {
    enviados: number;
    errores: number;
    por_tipo: { tipo: string; enviados: number; errores: number }[];
  };
  ultimo_envio_exitoso: RegistroEnvioGmail | null;
  ultimo_error: RegistroEnvioGmail | null;
  errores_recientes: RegistroEnvioGmail[];
}