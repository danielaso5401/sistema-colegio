export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export type ClaveMetrica = 'estudiantes' | 'docentes' | 'promedio' | 'ingresos';

export interface MetricaDashboard {
  clave: ClaveMetrica;
  valor: number | null;
  detalle: string;
  tendencia?: number | null; // % vs. el período anterior (solo ingresos)
}

export interface GraficoDashboard {
  id: string;
  tipo: 'bar' | 'pie' | 'line' | 'doughnut';
  titulo: string;
  etiquetas: string[];
  datos: (number | null)[];
}

export interface RankingDashboard {
  posicion: number;
  estudiante: string;
  grado: string;
  promedio: number;
}

export interface AlertaDashboard {
  texto: string;
  momento: string;
  tipo: 'warning' | 'info' | 'success';
}

export interface DashboardData {
  periodo: string | null;
  metricas: MetricaDashboard[];
  graficos: GraficoDashboard[];
  ranking: RankingDashboard[];
  alertas: AlertaDashboard[];
}
