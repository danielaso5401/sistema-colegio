// Catálogo académico normalizado (Período / Nivel / Grado / Sección), ya con el nombre de
// campo real de cada recurso resuelto por AcademicoService (ver nota en ese archivo).
export interface CatalogoPeriodo {
  id: number;
  nombre: string;
  anio?: number | null;
  fecha_inicio?: string | null; // YYYY-MM-DD
  fecha_fin?: string | null;
}

export interface CatalogoNivel {
  id: number;
  nombre: string;
}

export interface CatalogoGrado {
  id: number;
  nombre: string;
  id_level: number; // FK al nivel al que pertenece
}

export interface CatalogoSeccion {
  id: number;
  nombre: string;
  id_grado: number; // FK al grado al que pertenece
  capacidad: number;
  id_tutor: number | null; // FK al docente tutor de la sección (teachers.id_docente), si tiene
}

export interface CatalogoCurso {
  id: number;
  nombre: string;
}
