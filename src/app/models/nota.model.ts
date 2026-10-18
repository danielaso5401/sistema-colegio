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

export type Bimestre = 'I' | 'II' | 'III' | 'IV';

// Código de un componente de evaluación (EC1, EC2, EC3, ..., EXAMEN). Es dinámico: lo define
// la configuración de pesos de cada curso y bimestre.
export type Componente = string;

export interface FiltrosGrupoNotas {
  period_id: number;
  level_id: number;
  grade_id: number;
  section_id: number;
  course_id: number;
  bimestre: Bimestre;
}

// Componente tal como lo devuelve /group/ (con su peso porcentual, o null si el curso
// todavía no tiene pesos configurados)
export interface ComponenteGrupo {
  codigo: string;
  nombre: string;
  peso: number | null;
}

export interface ComponenteNota {
  id_nota: number | null;
  nota: number | null;
  observacion: string | null;
}

// Fila devuelta por GET /student-grades/group/: el alumno matriculado + sus componentes de nota
// para el curso/bimestre elegido (con nota=null si aún no se registró)
export interface RegistroNotaGrupo {
  id_estudiante: number;
  codigo: string;
  nombres: string;
  apellidos: string;
  foto: string | null;
  id_matricula: number;
  id_grado?: number;
  id_seccion?: number;
  id_periodo?: number;
  id_curso: number;
  bimestre: Bimestre;
  notas: Record<string, ComponenteNota>;
  promedio: number | null;
  componentes: ComponenteGrupo[];
  configurada: boolean;
  completo: boolean;
  acta_cerrada: boolean;
  /** true si quien consulta es tutor de la sección pero no dicta este curso: puede ver, no editar. */
  solo_lectura?: boolean;
}

// Fila de configuración guardada (GET /academic/evaluation-configs/)
export interface ConfiguracionEvaluacion {
  id_config: number;
  id_curso: number;
  bimestre: Bimestre;
  codigo: string;
  nombre: string;
  peso: string | number;
  orden: number;
}

export interface ComponenteConfigPayload {
  codigo: string;
  nombre: string;
  peso: number;
}

export interface ConfiguracionBulkPayload {
  id_curso: number;
  bimestre: Bimestre;
  componentes: ComponenteConfigPayload[];
}

export interface ParametrosActa {
  id_curso: number;
  id_periodo: number;
  id_grado: number;
  id_seccion: number;
  bimestre: Bimestre;
}

export interface EstadoActa {
  cerrada: boolean;
  cerrado_at: string | null;
  configurada: boolean;
  total_alumnos: number;
  faltantes: number;
  completo: boolean;
}

export interface NotaItemPayload {
  id_matricula: number;
  id_curso: number;
  bimestre: Bimestre;
  tipo_evaluacion: string;
  nota: number | null;
  observacion: string | null;
}

export interface NotaBulkPayload {
  notas: NotaItemPayload[];
}

// Fila que se reenvía tras editar /group/: con id_nota es update, sin id_nota es alta.
// Cada fila representa UN componente de UN alumno.
export interface NotaGrupoItemPayload {
  id_nota: number | null;
  id_matricula: number;
  tipo_evaluacion: string;
  nota: number | null;
  observacion: string | null;
}

export interface NotaGrupoBulkPayload {
  id_curso: number;
  id_periodo?: number;
  id_grado?: number;
  id_seccion?: number;
  bimestre: Bimestre;
  registros: NotaGrupoItemPayload[];
}

export interface ResumenNotas {
  total: number;
  promedio: number | null;
  nota_maxima: number | null;
  nota_minima: number | null;
  aprobados: number;
  desaprobados: number;
}

// Evento WebSocket (ws/grades/) emitido por el backend cuando cambian notas de la organización
export interface RegistroNotaRealtime {
  id_nota: number;
  id_matricula: number;
  id_estudiante: number | null;
  id_curso: number;
  id_periodo: number | null;
  id_grado: number | null;
  id_seccion: number | null;
  bimestre: Bimestre;
  tipo_evaluacion: string;
  nota: string | null; // el backend serializa el Decimal como string
  observacion: string | null;
  updated_at: string;
}

export interface EventoNotaCambiada {
  type: 'grade.changed';
  action: 'created' | 'updated';
  registros: RegistroNotaRealtime[];
}

// ===== Libreta de un alumno (GET /academic/student-grades/alumno/?id_matricula=) =====

export interface BimestreLibreta {
  bimestre: Bimestre;
  componentes: { codigo: string; nombre: string; peso: number | null; nota: number | null }[];
  promedio: number | null;
  logro: string;
  completo: boolean;
}

export interface CursoLibreta {
  id_curso: number;
  curso: string;
  bimestres: BimestreLibreta[];
  promedio_final: number | null;
  logro_final: string;
  condicion_final: 'APROBADO' | 'DESAPROBADO' | 'SIN_NOTA';
}

export interface LibretaAlumno {
  id_matricula: number;
  id_estudiante: number;
  codigo: string | null;
  estudiante: string;
  grado: string;
  seccion: string;
  nota_aprobatoria: number;
  cursos: CursoLibreta[];
  promedio_general: number | null;
  logro_general: string;
  desaprobados: number;
}
