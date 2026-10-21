export type EstadoMatricula = 'MATRICULADO' | 'RETIRADO' | 'TRASLADADO' | 'CONCLUIDO';

// POST /api/academic/enrollments/
export interface MatriculaPayload {
  id_estudiante: number;
  id_grado: number;
  id_seccion: number;
  id_periodo: number;
  estado?: EstadoMatricula; // opcional, default MATRICULADO
}

// PUT /api/academic/enrollments/{id}/
export type MatriculaEdicionPayload = Partial<Pick<MatriculaPayload, 'id_grado' | 'id_seccion' | 'id_periodo' | 'estado'>>;

export interface Matricula {
  id_matricula: number;
  id_estudiante: number;
  id_grado: number;
  id_seccion: number;
  id_periodo: number;
  fecha_matricula: string | null;
  estado: EstadoMatricula;
}

/** Cobros que el backend generó al quedar MATRICULADO (según el plan de costos del período). */
export interface ResumenCobros {
  generados: number;
  matricula: boolean;
  pensiones: number;
  sin_plan: boolean;
  mensaje: string;
}

/** Cobros pendientes que se anularon al retirar o trasladar al alumno (vencían después del retiro). */
export interface CobrosAnulados {
  anulados: number;
  monto_anulado: number;
  mensaje: string;
}

/** Estados con los que el alumno deja el colegio a mitad de año: se anulan sus cobros futuros. */
export const ESTADOS_DE_SALIDA: EstadoMatricula[] = ['RETIRADO', 'TRASLADADO'];
