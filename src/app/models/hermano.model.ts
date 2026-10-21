/** Otro alumno que comparte apoderado (el mismo registro o un apoderado con el mismo DNI). */
export interface Hermano {
  id_estudiante: number;
  codigo: string | null;
  nombres: string | null;
  apellidos: string | null;
  grado: string | null;    // de su matrícula más reciente
  seccion: string | null;
  apoderado: string;       // el apoderado que tienen en común
}

/** GET /students/guardian-by-dni/: si el DNI ya es de un apoderado, sus datos y sus alumnos. */
export interface ApoderadoPorDni {
  apoderado: {
    id_apoderado: number; nombres: string | null; apellidos: string | null; dni: string | null; parentesco: string | null;
    telefono: string | null; email: string | null; direccion: string | null;
  } | null;
  alumnos: Hermano[];
}

export function nombreHermano(h: Pick<Hermano, 'nombres' | 'apellidos'>): string {
  return [h.apellidos, h.nombres].filter(Boolean).join(', ');
}

export function ubicacionHermano(h: Pick<Hermano, 'grado' | 'seccion'>): string {
  return h.grado ? (h.seccion ? `${h.grado} "${h.seccion}"` : h.grado) : 'Sin matrícula';
}
