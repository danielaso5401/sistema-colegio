import { CatalogoGrado, CatalogoNivel } from '../models/academico.model';
import { compararGrados, ordenDeNivel } from '../gradosSecciones/estructura';

export interface OpcionGrado {
  id: number;
  nombre: string;
  id_level: number;
  /** "1°" si ya se eligió el nivel; "1° Primaria" si se muestran todos los niveles. */
  etiqueta: string;
}

/** Grados para un select: solo los del nivel elegido o, sin nivel, todos con su nivel al lado
 * (en orden escolar: Inicial, Primaria, Secundaria y, dentro, por número). Se trabaja con el id
 * del grado porque el nombre se repite entre niveles ("1°" de Primaria y de Secundaria). */
export function opcionesDeGrado(grados: CatalogoGrado[], niveles: CatalogoNivel[], idNivel: number | null): OpcionGrado[] {
  const nivel = new Map(niveles.map(n => [n.id, n.nombre]));
  return grados
    .filter(g => idNivel == null || g.id_level === idNivel)
    .sort((a, b) => ordenDeNivel(nivel.get(a.id_level) ?? '') - ordenDeNivel(nivel.get(b.id_level) ?? '')
      || compararGrados(a.nombre, b.nombre))
    .map(g => ({
      id: g.id, nombre: g.nombre, id_level: g.id_level,
      etiqueta: idNivel == null ? `${g.nombre} ${nivel.get(g.id_level) ?? ''}`.trim() : g.nombre,
    }));
}
