/** El DNI se guarda en una columna de 8 caracteres (teachers.dni): con más o menos dígitos la base
 * lo rechaza. Igual que el backend, se aceptan espacios, puntos o guiones al escribirlo. */
export const DIGITOS_DNI = 8;

export function limpiarDni(dni: string | null | undefined): string {
  return (dni ?? '').replace(/[\s.\-]/g, '');
}

/** Mensaje si el DNI no es válido; null si está bien. */
export function errorDeDni(dni: string | null | undefined): string | null {
  const limpio = limpiarDni(dni);
  if (!limpio) return 'El DNI es obligatorio.';
  if (!/^\d+$/.test(limpio)) return 'El DNI solo puede tener números.';
  if (limpio.length !== DIGITOS_DNI) return `El DNI debe tener exactamente ${DIGITOS_DNI} dígitos (tiene ${limpio.length}).`;
  return null;
}

export const EDAD_MINIMA = 18;
export const EDAD_MAXIMA = 100;

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Límites del selector de fecha: alguien de 18 a 100 años (igual que el backend). */
export function limitesFechaNacimiento(hoy = new Date()): { min: string; max: string } {
  const max = new Date(hoy.getFullYear() - EDAD_MINIMA, hoy.getMonth(), hoy.getDate());
  const min = new Date(hoy.getFullYear() - EDAD_MAXIMA, hoy.getMonth(), hoy.getDate());
  return { min: iso(min), max: iso(max) };
}

/** Mensaje si la fecha de nacimiento (opcional, AAAA-MM-DD) no es válida; null si está bien o vacía.
 * Un año mal tecleado (p. ej. 20002) hacía fallar el guardado con un error interno. */
export function errorDeFechaNacimiento(fecha: string | null | undefined, hoy = new Date()): string | null {
  if (!fecha) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  if (!m || !d || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) {
    return 'La fecha de nacimiento no es válida: revisa el día, el mes y que el año tenga 4 cifras.';
  }
  const { min, max } = limitesFechaNacimiento(hoy);
  if (fecha > max) return `La fecha de nacimiento no es válida: el docente debe tener al menos ${EDAD_MINIMA} años.`;
  if (fecha < min) return 'La fecha de nacimiento no es válida: revisa el año.';
  return null;
}
