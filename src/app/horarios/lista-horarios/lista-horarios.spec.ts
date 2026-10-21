import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { ListaHorarios } from './lista-horarios';
import { AcademicoService } from '../../services/academico';
import { ProfesoresService } from '../../services/profesores';
import { HorarioService } from '../../services/horario';
import { AccesoService } from '../../services/acceso';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';

describe('ListaHorarios: usuario sin el módulo Profesores (p. ej. auxiliar)', () => {
  const asignaciones = [
    { id_asignacion: 1, id_docente: 7, docente: 'Juan Rengifo', id_curso: 2, curso: 'Matemática', id_grado: 1, grado: '1°',
      id_level: 1, nivel: 'Primaria', id_seccion: 1, seccion: 'A', id_periodo: 1, periodo: '2026', status: 'ACTIVO' },
    { id_asignacion: 2, id_docente: 9, docente: 'Ana Pérez', id_curso: 3, curso: 'Comunicación', id_grado: 1, grado: '1°',
      id_level: 1, nivel: 'Primaria', id_seccion: 1, seccion: 'A', id_periodo: 1, periodo: '2026', status: 'ACTIVO' },
  ];

  function crear(): ListaHorarios {
    TestBed.configureTestingModule({
      providers: [
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([]), getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getGrados: () => of([]), getSecciones: () => of([]), periodoActual: () => ({ id: 1 }),
        } },
        // El auxiliar no tiene el módulo Profesores: el backend responde 403.
        { provide: ProfesoresService, useValue: { getProfesores: () => throwError(() => ({ status: 403 })) } },
        { provide: HorarioService, useValue: {
          listar: () => of({ data: [] }), listarAsignaciones: () => of(asignaciones),
          listarAulas: () => of({ data: [] }), listarRecesos: () => of({ data: [] }),
        } },
        { provide: AccesoService, useValue: { cargar: () => of({}), puedeCrear: () => false } },
        { provide: AlcanceDocenteService, useValue: { cargar: () => of(AlcanceFiltros.sinRestriccion()) } },
        { provide: MatDialog, useValue: {} },
      ],
    });
    return TestBed.createComponent(ListaHorarios).componentInstance;
  }

  it('carga la pantalla y toma los nombres de los profesores de las asignaciones', () => {
    const componente = crear();
    componente.cargarDatos();
    componente.cargarCatalogo();

    expect(componente.errorCatalogo).toBe('');
    expect(componente.esDocente).toBe(false); // ve todas las vistas: sección, profesor y aula
    expect(componente.profesoresConAsignacion.map(p => p.nombres)).toEqual(['Ana Pérez', 'Juan Rengifo']);
  });
});

describe('ListaHorarios: por profesor se resalta la clase en curso', () => {
  const asignaciones = [
    { id_asignacion: 1, id_docente: 7, docente: 'Juan Rengifo', id_curso: 2, curso: 'Matemática', id_grado: 1, grado: '2°',
      id_level: 1, nivel: 'Primaria', id_seccion: 4, seccion: 'A', id_periodo: 1, periodo: '2026', status: 'ACTIVO' },
  ];
  const horarios = [
    { id_horario: 1, id_asignacion: 1, id_aula: 1, dia_semana: 'MIERCOLES', hora_inicio: '10:00:00', hora_fin: '11:00:00' },
    { id_horario: 2, id_asignacion: 1, id_aula: 1, dia_semana: 'MIERCOLES', hora_inicio: '12:00:00', hora_fin: '13:00:00' },
    { id_horario: 3, id_asignacion: 1, id_aula: 1, dia_semana: 'JUEVES', hora_inicio: '10:00:00', hora_fin: '11:00:00' },
  ];

  afterEach(() => vi.useRealTimers());

  /** Como lo haría un clic: sin zone.js la vista se marca antes de redibujar. */
  function redibujar(fixture: any) {
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
  }

  function crear(ahora: Date) {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(ahora);
    TestBed.configureTestingModule({
      providers: [
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([]), getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getGrados: () => of([]), getSecciones: () => of([]), periodoActual: () => ({ id: 1 }),
        } },
        { provide: ProfesoresService, useValue: { getProfesores: () => of([{ id_docente: 7, nombres: 'Juan', apellidos: 'Rengifo' }]) } },
        { provide: HorarioService, useValue: {
          listar: () => of({ data: horarios }), listarAsignaciones: () => of(asignaciones),
          listarAulas: () => of({ data: [{ id_aula: 1, nombre: '101' }] }), listarRecesos: () => of({ data: [] }),
        } },
        { provide: AccesoService, useValue: { cargar: () => of({}), puedeCrear: () => false, puedeEditar: () => false, puedeEliminar: () => false } },
        { provide: AlcanceDocenteService, useValue: { cargar: () => of(AlcanceFiltros.sinRestriccion()) } },
        { provide: MatDialog, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(ListaHorarios);
    fixture.detectChanges();
    const c = fixture.componentInstance;
    c.cambiarModoVista('profesor');
    c.profesorFiltro = 7;
    redibujar(fixture);
    return { fixture, c };
  }

  it('miércoles 10:15: la clase de 10 a 11 está en curso y se avisa cuánto queda', () => {
    const { fixture, c } = crear(new Date(2026, 9, 21, 10, 15));
    expect(c.diaHoy).toBe('MIERCOLES');
    expect(c.claseEnCurso?.hora_inicio).toBe('10:00:00');
    expect(c.bloquesVisibles.filter(b => c.esClaseEnCurso(b)).length).toBe(1); // ni el jueves ni la de las 12
    expect(c.proximaClase?.hora_inicio).toBe('12:00:00');
    const dom: HTMLElement = fixture.nativeElement;
    expect(dom.querySelectorAll('.bloque-en-curso').length).toBe(1);
    expect(dom.querySelector('.aviso-ahora')?.textContent).toContain('quedan 45 min');
    expect(dom.querySelector('.header-dia-hoy')?.textContent).toContain('MIÉ');
  });

  it('entre clases avisa la próxima; al pasar el tiempo el reloj la marca en curso', () => {
    const { fixture, c } = crear(new Date(2026, 9, 21, 11, 30));
    expect(c.claseEnCurso).toBeNull();
    expect(fixture.nativeElement.querySelector('.aviso-ahora')?.textContent).toContain('Próxima: Matemática');
    vi.setSystemTime(new Date(2026, 9, 21, 12, 0));
    vi.advanceTimersByTime(30_000); // el reloj marca la vista él mismo
    fixture.detectChanges();
    expect(c.claseEnCurso?.hora_inicio).toBe('12:00:00');
  });

  it('al terminar sus clases y el domingo lo dice; en otras vistas no resalta', () => {
    const { fixture, c } = crear(new Date(2026, 9, 21, 15, 0));
    expect(fixture.nativeElement.querySelector('.aviso-ahora')?.textContent).toContain('Ya terminó sus clases de hoy');
    vi.setSystemTime(new Date(2026, 9, 25, 10, 15)); // domingo
    vi.advanceTimersByTime(30_000);
    fixture.detectChanges();
    expect(c.diaHoy).toBeNull();
    expect(fixture.nativeElement.querySelector('.aviso-ahora')?.textContent).toContain('domingo');
    vi.setSystemTime(new Date(2026, 9, 21, 10, 15));
    c.cambiarModoVista('seccion');
    expect(c.esClaseEnCurso(c.bloquesVisibles[0] ?? ({ dia_semana: 'MIERCOLES', hora_inicio: '10:00', hora_fin: '11:00' } as any))).toBe(false);
  });
});
