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