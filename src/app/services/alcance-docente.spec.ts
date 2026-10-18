import { AlcanceFiltros } from './alcance-docente';

describe('AlcanceFiltros (opciones de grado / sección / curso para un docente)', () => {
  // Caso real de Juan Rengifo: dicta el curso 2 en 2° A (grado 2, sección 4) y es tutor de 1° A (grado 1, sección 1).
  const juan = new AlcanceFiltros(true,
    [{ id_periodo: 1, id_grado: 2, id_seccion: 4, id_curso: 2 }],
    [{ id_periodo: 1, id_grado: 1, id_seccion: 1 }]);

  it('en Notas incluye las secciones que tutorea; en Asistencia solo donde dicta', () => {
    expect([...juan.grados(1, true)!].sort()).toEqual([1, 2]);
    expect([...juan.grados(1, false)!]).toEqual([2]);
    expect([...juan.secciones(1, 1, true)!]).toEqual([1]);
    expect([...juan.secciones(1, 1, false)!]).toEqual([]);
  });

  it('asistencia: solo las secciones que tutorea', () => {
    expect([...juan.gradosTutoria(1)!]).toEqual([1]);
    expect([...juan.seccionesTutoria(1, 1)!]).toEqual([1]);
    expect([...juan.seccionesTutoria(1, 2)!]).toEqual([]); // 2° A: dicta, pero no es tutor
  });

  it('marca las secciones que solo tutorea', () => {
    expect(juan.soloTutoria(1, 1, 1)).toBe(true);
    expect(juan.soloTutoria(1, 2, 4)).toBe(false);
  });

  it('cursos: los que dicta en el grupo, o todos (null) si es tutor', () => {
    expect([...juan.cursos(1, 2, [4], true)!]).toEqual([2]);
    expect(juan.cursos(1, 1, [1], true)).toBeNull();
    expect([...juan.cursosAsignados()!]).toEqual([2]);
    expect(juan.tieneTutorias).toBe(true);
  });

  it('otro período: no tiene nada asignado', () => {
    expect([...juan.grados(2, false)!]).toEqual([]);
  });

  it('un rol sin restricción no filtra nada', () => {
    const admin = AlcanceFiltros.sinRestriccion();
    expect(admin.grados(1, true)).toBeNull();
    expect(admin.secciones(1, 1, true)).toBeNull();
    expect(admin.cursos(1, 1, [1], true)).toBeNull();
  });
});
