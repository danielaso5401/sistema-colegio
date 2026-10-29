import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';

import { GradosSecciones, ocupacionDe } from './grados-secciones';
import { AcademicoService } from '../../services/academico';
import { EnrollmentService } from '../../services/enrollment';
import { ProfesoresService } from '../../services/profesores';
import { AccesoService } from '../../services/acceso';

const P2026 = { id: 1, nombre: 'Año 2026', anio: 2026, fecha_inicio: '2026-01-01', fecha_fin: '2026-12-31' };
const P2025 = { id: 2, nombre: 'Año 2025', anio: 2025, fecha_inicio: '2025-01-01', fecha_fin: '2025-12-31' };

describe('GradosSecciones', () => {
  let matriculas: ReturnType<typeof vi.fn<(f: any) => any>>;
  let abrir: ReturnType<typeof vi.fn<(...a: any[]) => any>>;

  function crear() {
    matriculas = vi.fn((f: any) => of({ data: f.id_periodo === 1
      ? [{ id_seccion: 10 }, { id_seccion: 10 }, { id_seccion: 11 }]
      : [{ id_seccion: 10 }] }));
    abrir = vi.fn((..._a: any[]) => ({ afterClosed: () => of(false) }));
    TestBed.configureTestingModule({
      imports: [GradosSecciones],
      providers: [
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([{ id: 3, nombre: 'Secundaria' }, { id: 1, nombre: 'Inicial' }, { id: 2, nombre: 'Primaria' }]),
          getGrados: () => of([{ id: 21, nombre: '2°', id_level: 2 }, { id: 20, nombre: '1°', id_level: 2 }, { id: 30, nombre: '1°', id_level: 3 }]),
          getSecciones: () => of([
            { id: 11, nombre: 'B', id_grado: 20, capacidad: 2, id_tutor: null },
            { id: 10, nombre: 'A', id_grado: 20, capacidad: 2, id_tutor: 7 },
            { id: 12, nombre: 'A', id_grado: 30, capacidad: 30, id_tutor: null },
          ]),
          getPeriodos: () => of([P2025, P2026]),
          periodoActual: () => P2026,
        } },
        { provide: EnrollmentService, useValue: { listar: (f: any) => matriculas(f) } },
        { provide: ProfesoresService, useValue: { getProfesores: () => of([{ id_docente: 7, nombres: 'Ana', apellidos: 'Ruiz' }]) } },
        { provide: AccesoService, useValue: { cargar: () => of({}), puedeCrear: () => true, puedeEditar: () => true, puedeEliminar: () => true } },
        { provide: MatDialog, useValue: { open: abrir } },
      ],
    });
    const fixture = TestBed.createComponent(GradosSecciones);
    fixture.detectChanges();
    return fixture;
  }

  it('agrupa por nivel en orden escolar, ordena grados y secciones y avisa de los grados faltantes', () => {
    const c = crear().componentInstance;
    const est = c.estructura();
    expect(est.map(n => n.nombre)).toEqual(['Inicial', 'Primaria', 'Secundaria']);
    expect(est[1].grados.map(g => g.nombre)).toEqual(['1°', '2°']);
    expect(est[1].grados[0].secciones.map(s => s.nombre)).toEqual(['A', 'B']);
    expect(est[1].faltantes).toEqual(['3°', '4°', '5°', '6°']);
    expect(est[0].faltantes).toEqual(['4 años', '5 años']);
  });

  it('cuenta solo los matriculados del período elegido (el vigente por defecto)', () => {
    const c = crear().componentInstance;
    expect(matriculas).toHaveBeenCalledWith({ estado: 'MATRICULADO', id_periodo: 1 });
    const primero = c.estructura()[1].grados[0];
    expect(primero.secciones.map(s => s.matriculados)).toEqual([2, 1]);
    expect(primero.secciones[0].ocupacion).toBe('llena');
    expect(c.resumen()).toEqual(expect.objectContaining({ grados: 3, secciones: 3, matriculados: 3, sinTutor: 2, llenas: 1 }));

    c.cambiarPeriodo(2);
    expect(matriculas).toHaveBeenLastCalledWith({ estado: 'MATRICULADO', id_periodo: 2 });
    expect(c.resumen().matriculados).toBe(1);
  });

  it('filtra por nivel y busca por grado, sección o tutor', () => {
    const fixture = crear();
    const c = fixture.componentInstance;
    c.filtroNivel.set(3);
    expect(c.visibles().map(n => n.nombre)).toEqual(['Secundaria']);
    c.filtroNivel.set(null);
    c.busqueda.set('ruiz');
    const visibles = c.visibles();
    expect(visibles.map(n => n.nombre)).toEqual(['Primaria']);
    expect(visibles[0].grados.map(g => g.secciones.map(s => s.nombre))).toEqual([['A']]);
    c.busqueda.set('zzz');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ningún grado, sección o tutor coincide');
  });

  it('al agregar una sección sugiere los nombres usados y al editar no se cuenta a sí misma', () => {
    const c = crear().componentInstance;
    const grado = c.estructura()[1].grados[0];
    c.agregarSeccion(grado);
    expect(abrir.mock.calls[0][1].data).toEqual(expect.objectContaining({ id_grado: 20, nombresUsados: ['A', 'B'] }));
    c.editarSeccion(grado, grado.secciones[0]);
    expect(abrir.mock.calls[1][1].data).toEqual(expect.objectContaining({ id_seccion: 10, nombresUsados: ['B'], matriculados: 2 }));
  });

  it('ocupación: semáforo y sin dividir por cero', () => {
    expect(ocupacionDe(0, 0)).toEqual({ porcentaje: 0, ocupacion: 'libre' });
    expect(ocupacionDe(26, 30)).toEqual({ porcentaje: 87, ocupacion: 'alta' });
    expect(ocupacionDe(31, 30)).toEqual({ porcentaje: 103, ocupacion: 'llena' });
  });
});
