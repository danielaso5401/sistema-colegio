import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';

import { Home } from './home';
import { AuthService } from '../../services/auth';
import { AccesoService } from '../../services/acceso';
import { AcademicoService } from '../../services/academico';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';

describe('Home (inicio de quienes no son administradores)', () => {
  function crear(alcance: AlcanceFiltros, modulos: string[]) {
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { getUser: () => ({ first_name: 'Juan', username: 'jrengifo', role: 'DOCENTE' }) } },
        { provide: AccesoService, useValue: { cargar: () => of({}), puedeVer: (m: string) => modulos.includes(m) } },
        { provide: AcademicoService, useValue: {
          getGrados: () => of([{ id: 1, nombre: '1°', id_level: 1 }, { id: 2, nombre: '2°', id_level: 1 }]),
          getSecciones: () => of([{ id: 1, nombre: 'A', id_grado: 1 }, { id: 4, nombre: 'A', id_grado: 2 }]),
          getCursos: () => of([{ id: 2, nombre: 'Matemática' }]),
        } },
        { provide: AlcanceDocenteService, useValue: { cargar: () => of(alcance) } },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    return fixture;
  }

  it('al docente le muestra su tutoría, sus cursos y solo sus módulos', () => {
    const juan = new AlcanceFiltros(true,
      [{ id_periodo: 1, id_grado: 2, id_seccion: 4, id_curso: 2 }],
      [{ id_periodo: 1, id_grado: 1, id_seccion: 1 }], 1);
    const fixture = crear(juan, ['asistencia', 'notas', 'horarios']);
    const home = fixture.componentInstance;

    expect(home.nombre).toBe('Juan');
    expect(home.tutorias).toEqual(['1° "A"']);
    expect(home.cursos).toEqual([{ curso: 'Matemática', grupo: '2° "A"' }]);
    expect(home.accesos.map(a => a.id)).toEqual(['horarios', 'asistencia', 'notas']);

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Sección de tutoría');
    expect(texto).not.toContain('Pagos');
  });

  it('muestra un loader hasta que cargan los accesos rápidos', () => {
    const permisos = new Subject<unknown>();
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { getUser: () => ({ username: 'aux', role: 'AUXILIAR' }) } },
        { provide: AccesoService, useValue: { cargar: () => permisos, puedeVer: (m: string) => m === 'horarios' } },
        { provide: AcademicoService, useValue: {} },
        { provide: AlcanceDocenteService, useValue: { cargar: () => of(AlcanceFiltros.sinRestriccion()) } },
      ],
    });
    const fixture = TestBed.createComponent(Home);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.acceso-cargando').length).toBe(6);

    permisos.next({});
    expect(fixture.nativeElement.querySelectorAll('.acceso-cargando').length).toBe(0);
    expect(fixture.componentInstance.accesos.map((a: any) => a.id)).toEqual(['horarios']);
  });

  it('a otros roles no les muestra el panel del docente', () => {
    const fixture = crear(AlcanceFiltros.sinRestriccion(), ['estudiantes']);
    expect(fixture.componentInstance.esDocente).toBe(false);
    expect((fixture.nativeElement.textContent as string)).not.toContain('Tu día a día');
  });

  it('muestra el escudo del colegio en la bienvenida', () => {
    const fixture = crear(AlcanceFiltros.sinRestriccion(), []);
    const escudo = fixture.nativeElement.querySelector('.bienvenida .escudo img');
    expect(escudo?.getAttribute('src')).toContain('logo_colegio');
    expect(escudo?.getAttribute('alt')).toBe('Escudo del colegio');
  });
});
