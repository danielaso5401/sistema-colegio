/** Estructura escolar del colegio, igual que en el backend (academic/domain/matriculas/promocion.py):
 * Inicial 4 y 5 años, Primaria 1° a 6° y Secundaria 1° a 5°. Sirve para ordenar los grados y
 * avisar de los que faltan crear (la promoción de alumnos los necesita). */
export type ClaveNivel = 'INICIAL' | 'PRIMARIA' | 'SECUNDARIA';

export const ESTRUCTURA: ReadonlyArray<{ clave: ClaveNivel; numeros: number[] }> = [
  { clave: 'INICIAL', numeros: [4, 5] },
  { clave: 'PRIMARIA', numeros: [1, 2, 3, 4, 5, 6] },
  { clave: 'SECUNDARIA', numeros: [1, 2, 3, 4, 5] },
];

const sinTildes = (texto: string) => (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

/** INICIAL / PRIMARIA / SECUNDARIA según el nombre del nivel (null si no es ninguno). */
export function claveDeNivel(nombre: string): ClaveNivel | null {
  const n = sinTildes(nombre);
  return ESTRUCTURA.find(e => n.includes(e.clave))?.clave ?? null;
}

/** El número del grado en su nombre: "1°" -> 1, "4 años" -> 4 (null si no tiene). */
export function numeroDeGrado(nombre: string): number | null {
  const m = /\d+/.exec(nombre ?? '');
  return m ? Number(m[0]) : null;
}

/** Posición del nivel en la estructura (los desconocidos van al final). */
export function ordenDeNivel(nombre: string): number {
  const i = ESTRUCTURA.findIndex(e => e.clave === claveDeNivel(nombre));
  return i < 0 ? ESTRUCTURA.length : i;
}

/** Cómo se llama un grado de la estructura: "4 años", "1°". */
export function nombreSugerido(clave: ClaveNivel, numero: number): string {
  return clave === 'INICIAL' ? `${numero} años` : `${numero}°`;
}

/** Grados de la estructura que el nivel todavía no tiene (por número). */
export function gradosFaltantes(nombreNivel: string, nombresGrados: string[]): string[] {
  const clave = claveDeNivel(nombreNivel);
  if (!clave) return [];
  const existentes = new Set(nombresGrados.map(numeroDeGrado));
  return ESTRUCTURA.find(e => e.clave === clave)!.numeros
    .filter(n => !existentes.has(n))
    .map(n => nombreSugerido(clave, n));
}

/** Compara nombres de grado por su número ("2°" antes que "10°") y luego alfabéticamente. */
export function compararGrados(a: string, b: string): number {
  const na = numeroDeGrado(a), nb = numeroDeGrado(b);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  if (na === null && nb !== null) return 1;
  if (na !== null && nb === null) return -1;
  return a.localeCompare(b, 'es');
}

/** Siguiente letra libre para una sección nueva: A, B, C… */
export function siguienteLetra(usadas: string[]): string {
  const tomadas = new Set(usadas.map(u => u.trim().toUpperCase()));
  for (let c = 65; c <= 90; c++) {
    const letra = String.fromCharCode(c);
    if (!tomadas.has(letra)) return letra;
  }
  return '';
}
