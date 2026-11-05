import { errorDeDni, errorDeFechaNacimiento, limitesFechaNacimiento, limpiarDni } from './validar-docente';

describe('errorDeDni', () => {
  it('acepta 8 dígitos aunque se escriban con espacios o puntos', () => {
    expect(errorDeDni('40712345')).toBeNull();
    expect(errorDeDni('40.712.345')).toBeNull();
    expect(limpiarDni(' 4071 2345 ')).toBe('40712345');
  });

  it('rechaza 9 dígitos, letras o vacío con un mensaje claro', () => {
    expect(errorDeDni('789456123')).toBe('El DNI debe tener exactamente 8 dígitos (tiene 9).');
    expect(errorDeDni('4071234A')).toBe('El DNI solo puede tener números.');
    expect(errorDeDni('')).toBe('El DNI es obligatorio.');
  });
});

describe('errorDeFechaNacimiento', () => {
  const hoy = new Date(2026, 9, 28);

  it('rechaza un año de 5 cifras, fechas imposibles y edades fuera de rango', () => {
    expect(errorDeFechaNacimiento('20002-01-01', hoy)).toContain('el año tenga 4 cifras');
    expect(errorDeFechaNacimiento('2001-02-30', hoy)).toContain('no es válida');
    expect(errorDeFechaNacimiento('2015-01-01', hoy)).toContain('al menos 18 años');
    expect(errorDeFechaNacimiento('1900-01-01', hoy)).toContain('revisa el año');
  });

  it('acepta una fecha correcta o vacía', () => {
    expect(errorDeFechaNacimiento('2001-01-01', hoy)).toBeNull();
    expect(errorDeFechaNacimiento('', hoy)).toBeNull();
    expect(limitesFechaNacimiento(hoy)).toEqual({ min: '1926-10-28', max: '2008-10-28' });
  });
});
