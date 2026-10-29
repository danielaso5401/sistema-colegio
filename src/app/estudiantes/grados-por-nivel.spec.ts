import { opcionesDeGrado } from './grados-por-nivel';

describe('opcionesDeGrado', () => {
  const niveles = [{ id: 3, nombre: 'Secundaria' }, { id: 1, nombre: 'Inicial' }, { id: 2, nombre: 'Primaria' }];
  const grados = [
    { id: 30, nombre: '1°', id_level: 3 }, { id: 21, nombre: '2°', id_level: 2 },
    { id: 20, nombre: '1°', id_level: 2 }, { id: 10, nombre: '4 años', id_level: 1 },
  ];

  it('sin nivel: todos los grados en orden escolar y con su nivel para distinguir los "1°"', () => {
    expect(opcionesDeGrado(grados, niveles, null).map(g => g.etiqueta))
      .toEqual(['4 años Inicial', '1° Primaria', '2° Primaria', '1° Secundaria']);
  });

  it('con nivel: solo sus grados', () => {
    expect(opcionesDeGrado(grados, niveles, 2).map(g => [g.id, g.etiqueta])).toEqual([[20, '1°'], [21, '2°']]);
  });
});
