export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export type DiaSemana = 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES' | 'SABADO';

// Fila de GET /academic/teacher-assignments/ (vw_teacher_assignments), ya con todos los
// nombres resueltos: docente, curso, grado, nivel, sección, período.
export interface Asignacion {
  id_asignacion: number;
  id_docente: number;
  docente: string;
  id_curso: number;
  curso: string;
  id_grado: number;
  grado: string;
  id_level: number;
  nivel: string;
  id_seccion: number;
  seccion: string;
  id_periodo: number;
  periodo: string;
  status: string;
}

export interface Aula {
  id_aula: number;
  nombre: string;
  capacidad: number | null;
  ubicacion: string | null;
}

export interface AulaPayload {
  nombre: string;
  capacidad?: number | null;
  ubicacion?: string | null;
}

// Fila cruda de GET /academic/schedules/
export interface HorarioRaw {
  id_horario: number;
  id_asignacion: number;
  id_aula: number;
  dia_semana: DiaSemana;
  hora_inicio: string; // "HH:mm:ss"
  hora_fin: string;
}

export interface HorarioPayload {
  id_asignacion: number;
  id_aula: number;
  dia_semana: DiaSemana;
  hora_inicio: string; // "HH:mm"
  hora_fin: string;
}

// Bloque ya enriquecido con los datos de su asignación/aula, listo para dibujar en la grilla
export interface BloqueHorario {
  id_horario: number;
  id_asignacion: number;
  id_aula: number;
  aula: string;
  dia_semana: DiaSemana;
  hora_inicio: string;
  hora_fin: string;
  docente: string;
  curso: string;
  grado: string;
  seccion: string;
  color: string;
}

// Recreo: aplica a todos los días por igual, no está ligado a ninguna asignación ni aula.
export interface Recreo {
  id_recreo: number;
  nombre: string;
  hora_inicio: string; // "HH:mm:ss"
  hora_fin: string;
}

export interface RecreoPayload {
  nombre?: string;
  hora_inicio: string; // "HH:mm"
  hora_fin: string;
}
