import { claveDeNivel, compararGrados, gradosFaltantes, ordenDeNivel, siguienteLetra } from './estructura';

describe('estructura escolar', () => {
  it('reconoce los niveles con o sin tildes y los ordena como se cursan', () => {
    expect(claveDeNivel('Educación Inicial')).toBe('INICIAL');
    expect(claveDeNivel('secundaria')).toBe('SECUNDARIA');
    expect(claveDeNivel('Talleres')).toBeNull();
    const orden = ['Secundaria', 'Talleres', 'Inicial', 'Primaria'].sort((a, b) => ordenDeNivel(a) - ordenDeNivel(b));
    expect(orden).toEqual(['Inicial', 'Primaria', 'Secundaria', 'Talleres']);
  });

  it('ordena los grados por número ("2°" antes que "10°")', () => {
    expect(['10°', '2°', 'Taller', '1°'].sort(compararGrados)).toEqual(['1°', '2°', '10°', 'Taller']);
  });

  it('dice qué grados faltan para completar el nivel', () => {
    expect(gradosFaltantes('Primaria', ['1°', '2°', '4°'])).toEqual(['3°', '5°', '6°']);
    expect(gradosFaltantes('Inicial', [])).toEqual(['4 años', '5 años']);
    expect(gradosFaltantes('Talleres', [])).toEqual([]);
  });

  it('sugiere la siguiente letra libre para una sección', () => {
    expect(siguienteLetra([])).toBe('A');
    expect(siguienteLetra(['A', 'b', 'D'])).toBe('C');
  });
});
