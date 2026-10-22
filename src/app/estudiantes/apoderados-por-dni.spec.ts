import { of } from 'rxjs';

import { ApoderadosPorDni } from './apoderados-por-dni';

const ENCONTRADO = {
  apoderado: { id_apoderado: 3, nombres: 'Juan', apellidos: 'Quispe', dni: '40712345', parentesco: 'PADRE',
               telefono: '988', email: 'juan@x.pe', direccion: 'Av. Sol 1' },
  alumnos: [
    { id_estudiante: 1, codigo: 'A1', nombres: 'Ana', apellidos: 'Quispe', grado: '1°', seccion: 'A', apoderado: 'Juan Quispe' },
    { id_estudiante: 2, codigo: 'A2', nombres: 'Luis', apellidos: 'Quispe', grado: null, seccion: null, apoderado: 'Juan Quispe' },
  ],
};

function padre(extra: any = {}) {
  return { dni: '', nombres: '', apellidos: '', parentesco: 'MADRE', telefono: '', email: '', direccion: '', ...extra };
}

describe('ApoderadosPorDni', () => {
  it('con 8 dígitos busca y avisa de quién es apoderado', () => {
    const servicio = { apoderadoPorDni: vi.fn(() => of(ENCONTRADO)) };
    const cambio = vi.fn();
    const b = new ApoderadosPorDni(servicio as any, cambio);
    const p = padre({ dni: '4071' });
    b.buscar(p);
    expect(servicio.apoderadoPorDni).not.toHaveBeenCalled();
    p.dni = '40712345';
    b.buscar(p);
    b.buscar(p); // el mismo DNI no se vuelve a buscar
    expect(servicio.apoderadoPorDni).toHaveBeenCalledTimes(1);
    expect(b.de(p)?.apoderado?.nombres).toBe('Juan');
    expect(b.alumnos(p)).toBe('Quispe, Ana (1° "A"), Quispe, Luis (Sin matrícula)');
    expect(cambio).toHaveBeenCalled();
  });

  it('al editar no lista al propio alumno ni avisa si ya es el mismo apoderado', () => {
    const servicio = { apoderadoPorDni: vi.fn(() => of(ENCONTRADO)) };
    const b = new ApoderadosPorDni(servicio as any, () => {}, () => 1);
    const nuevo = padre({ dni: '40712345' });
    b.buscar(nuevo);
    expect(b.alumnos(nuevo)).toBe('Quispe, Luis (Sin matrícula)');
    const mismo = padre({ dni: '40712345', id_apoderado: 3 });
    b.buscar(mismo);
    expect(b.de(mismo)).toBeUndefined();
  });

  it('completar copia los datos del apoderado registrado; borrar el DNI quita el aviso', () => {
    const b = new ApoderadosPorDni({ apoderadoPorDni: () => of(ENCONTRADO) } as any, () => {});
    const p = padre({ dni: '40712345' });
    b.buscar(p);
    b.completar(p);
    expect(p).toEqual(expect.objectContaining({ nombres: 'Juan', apellidos: 'Quispe', parentesco: 'PADRE', telefono: '988' }));
    p.dni = '';
    b.buscar(p);
    expect(b.de(p)).toBeUndefined();
  });

  it('DNI nuevo: no hay aviso', () => {
    const b = new ApoderadosPorDni({ apoderadoPorDni: () => of({ apoderado: null, alumnos: [] }) } as any, () => {});
    const p = padre({ dni: '99999999' });
    b.buscar(p);
    expect(b.de(p)).toBeUndefined();
  });
});
