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

// ===== Plan de costos anual (por período y nivel) =====
export interface PlanCostos {
  id_plan: number;
  id_periodo: number;
  id_nivel: number;
  monto_matricula: number;
  monto_pension: number;
  mes_primera_pension: number; // 1 = enero ... 12 = diciembre
  mes_ultima_pension: number;
  numero_pensiones: number;
  costo_anual: number;         // matrícula + todas las pensiones, sin descuento
  descuento_minimo: number;    // %
  descuento_maximo: number;    // %
  updated_at: string | null;
}

export interface PlanCostosPayload {
  monto_matricula: number | null;
  monto_pension: number | null;
  mes_primera_pension: number | null;
  mes_ultima_pension: number | null;
  descuento_minimo: number | null;
  descuento_maximo: number | null;
}

export const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto',
  'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// ===== Promoción de alumnos al período nuevo (GET/POST /academic-periods/{id}/promotion/) =====

export type SituacionPromocion =
  'PROMOVIDO' | 'REPITE' | 'EGRESA' | 'SIN_GRADO' | 'SIN_SECCION' | 'YA_MATRICULADO' | 'NO_CONTINUA';

export interface FilaPromocion {
  id_estudiante: number;
  codigo: string | null;
  nombre: string;
  id_matricula_origen: number;
  id_grado_origen: number;
  grado_origen: string;
  seccion_origen: string;
  situacion: SituacionPromocion;
  id_grado_destino: number | null;
  grado_destino: string | null;
  id_seccion_destino: number | null;
  seccion_destino: string | null;
  motivo: string | null;   // por qué no se matricula ("Falta crear 1° de Secundaria.")
}

export interface VistaPreviaPromocion {
  origen: { id_periodo: number; anio: number; descripcion: string | null };
  destino: { id_periodo: number; anio: number; descripcion: string | null };
  resumen: Partial<Record<SituacionPromocion, number>>;
  alumnos: FilaPromocion[];
}

export interface ResultadoPromocion {
  origen: { id_periodo: number; anio: number };
  destino: { id_periodo: number; anio: number };
  matriculados: number;
  promovidos: number;
  repiten: number;
  egresan: number;
  cobros_generados: number;
  sin_plan_de_costos: number;
  no_matriculados: FilaPromocion[];
}
