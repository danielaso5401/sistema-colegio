import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ListaEstudiantes } from './lista-estudiantes';

describe('ListaEstudiantes', () => {
  let component: ListaEstudiantes;
  let fixture: ComponentFixture<ListaEstudiantes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaEstudiantes],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaEstudiantes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('ListaEstudiantes: filtros de nivel y grado', () => {
  const fila = (id: number, id_grado: number, grado: string) =>
    ({ id_estudiante: id, codigo: `C${id}`, estudiante: `Alumno ${id}`, estado: 'ACTIVO', id_grado, grado, seccion: 'A' });

  async function crear() {
    const { of } = await import('rxjs');
    const { StudentService } = await import('../../services/student');
    const { AcademicoService } = await import('../../services/academico');
    TestBed.configureTestingModule({
      imports: [ListaEstudiantes],
      providers: [
        { provide: StudentService, useValue: {
          getAllView: () => of([fila(1, 20, '1°'), fila(2, 30, '1°'), fila(3, 21, '2°')]),
          hermanos: () => of({}),
        } },
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([{ id: 3, nombre: 'Secundaria' }, { id: 2, nombre: 'Primaria' }]),
          getGrados: () => of([{ id: 30, nombre: '1°', id_level: 3 }, { id: 21, nombre: '2°', id_level: 2 }, { id: 20, nombre: '1°', id_level: 2 }]),
        } },
      ],
    });
    const f = TestBed.createComponent(ListaEstudiantes);
    f.detectChanges();
    return f.componentInstance;
  }

  it('el nivel de cada alumno sale de su grado por id (no se confunde "1°" de Primaria con el de Secundaria)', async () => {
    const c = await crear();
    expect(c.estudiantes.map(e => e.nivel)).toEqual(['Primaria', 'Secundaria', 'Primaria']);
  });

  it('el filtro de grado muestra solo los grados del nivel y filtra por id', async () => {
    const c = await crear();
    expect(c.grados.map(g => g.etiqueta)).toEqual(['1° Primaria', '2° Primaria', '1° Secundaria']);
    c.cambiarNivel(2);
    expect(c.grados.map(g => g.etiqueta)).toEqual(['1°', '2°']);
    c.selectedGrado = 20;
    expect(c.estudiantesFiltrados.map(e => e.id)).toEqual([1]);
    c.cambiarNivel(3); // el 1° de Primaria no es de Secundaria: se limpia el grado
    expect(c.selectedGrado).toBeNull();
    expect(c.estudiantesFiltrados.map(e => e.id)).toEqual([2]);
  });
});
