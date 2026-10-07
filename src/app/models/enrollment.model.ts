export type EstadoMatricula = 'MATRICULADO' | 'RETIRADO' | 'TRASLADADO' | 'CONCLUIDO';

// POST /api/academic/enrollments/
export interface MatriculaPayload {
  id_estudiante: number;
  id_grado: number;
  id_seccion: number;
  id_periodo: number;
  estado?: EstadoMatricula; // opcional, default MATRICULADO
}
