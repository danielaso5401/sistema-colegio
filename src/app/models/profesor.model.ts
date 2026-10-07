export interface AsignacionProfesor {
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
  organization_id: number;
  created_by?: number;
  updated_by?: number;
  created_at?: string;
  updated_at?: string;
  status: 'ACTIVO' | 'INACTIVO';
}
export interface Profesor {
  id_docente: number;
  nombres: string;
  apellidos: string;
  especialidad: string | null;
  organization_id: number;
  created_by?: number;
  updated_by?: number;
  created_at?: string;
  updated_at?: string;
  status: 'ACTIVO' | 'INACTIVO';
  dni: string;
  telefono: string;
  fecha_nacimiento: string;
  email: string;
}
export interface AsignacionPayload {
  curso: number;
  grado: number;
  seccion: number;
  periodo: number;
}

export interface CrearProfesorPayload {
  teacher: {
    nombres: string;
    apellidos: string;
    dni: string;
    fecha_nacimiento: string;
    telefono: string;
    email: string;
    especialidad: string;
    organization_id: number;
  };
  assignments: AsignacionPayload[];
  audit: {
    created_by: number;
    updated_by: number;
  };
}