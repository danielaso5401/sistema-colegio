export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Record<string, string | string[]>;
}

export interface PeriodoAcademico {
  id_periodo: number;
  anio: number;
  descripcion: string | null;
  fecha_inicio: string; // YYYY-MM-DD
  fecha_fin: string;    // YYYY-MM-DD
  status: string;
}

export interface PeriodoPayload {
  anio: number;
  descripcion: string;
  fecha_inicio: string;
  fecha_fin: string;
}

export type EstadoPeriodo = 'vigente' | 'proximo' | 'finalizado';
