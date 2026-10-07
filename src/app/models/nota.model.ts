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

// Componentes fijos de un bimestre: dos evaluaciones continuas + el examen bimestral
export type Componente = 'EC1' | 'EC2' | 'EXAMEN';

export interface FiltrosGrupoNotas {
  period_id: number;
  level_id: number;
  grade_id: number;
  section_id: number;
  course_id: number;
  bimestre: Bimestre;
}

export interface ComponenteNota {
  id_nota: number | null;
  nota: number | null;
  observacion: string | null;
}

// Fila devuelta por GET /student-grades/group/: el alumno matriculado + sus 3 componentes
// de nota para el curso/bimestre elegido (con nota=null si aún no se registró)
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
  notas: Partial<Record<Componente, ComponenteNota>>;
  promedio: number | null;
}

export interface NotaItemPayload {
  id_matricula: number;
  id_curso: number;
  bimestre: Bimestre;
  tipo_evaluacion: Componente | string;
  nota: number | null;
  observacion: string | null;
}

export interface NotaBulkPayload {
  notas: NotaItemPayload[];
}

// Fila que se reenvía tras editar /group/: con id_nota es update, sin id_nota es alta.
// Cada fila representa UN componente (EC1/EC2/EXAMEN) de UN alumno.
export interface NotaGrupoItemPayload {
  id_nota: number | null;
  id_matricula: number;
  tipo_evaluacion: Componente | string;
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
