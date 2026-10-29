import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CrearEstudiante } from './crear-estudiante';

describe('CrearEstudiante', () => {
  let component: CrearEstudiante;
  let fixture: ComponentFixture<CrearEstudiante>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CrearEstudiante],
    }).compileComponents();

    fixture = TestBed.createComponent(CrearEstudiante);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('CrearEstudiante: nivel y grado', () => {
  async function crear() {
    const { of } = await import('rxjs');
    const { MatDialogRef } = await import('@angular/material/dialog');
    const { AcademicoService } = await import('../../../services/academico');
    const { StudentService } = await import('../../../services/student');
    const { EnrollmentService } = await import('../../../services/enrollment');
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    TestBed.configureTestingModule({
      imports: [CrearEstudiante],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([{ id: 3, nombre: 'Secundaria' }, { id: 2, nombre: 'Primaria' }]),
          getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getGrados: () => of([{ id: 30, nombre: '1°', id_level: 3 }, { id: 20, nombre: '1°', id_level: 2 }, { id: 21, nombre: '2°', id_level: 2 }]),
          getSecciones: () => of([{ id: 5, nombre: 'A', id_grado: 30 }, { id: 6, nombre: 'A', id_grado: 20 }]),
          periodoActual: () => ({ id: 1, nombre: '2026' }),
        } },
        { provide: StudentService, useValue: {} },
        { provide: EnrollmentService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(CrearEstudiante);
    fixture.detectChanges();
    return fixture;
  }

  it('el grado no está bloqueado sin nivel: muestra todos con su nivel y al elegir uno completa el nivel', async () => {
    const fixture = await crear();
    const c = fixture.componentInstance;
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('#f-crear-estudiante-13');
    expect(select.disabled).toBe(false);
    expect(c.gradosDisponibles.map(g => g.etiqueta)).toEqual(['1° Primaria', '2° Primaria', '1° Secundaria']);
    c.idGrado = 30;
    c.onGradoSeleccionado();
    expect(c.nuevoEstudiante.nivel).toBe('Secundaria');
    expect(c.gradosDisponibles.map(g => g.etiqueta)).toEqual(['1°']);
    expect(c.seccionesDisponibles.map(s => s.id)).toEqual([5]);
  });

  it('al elegir nivel solo quedan sus grados y se limpia un grado de otro nivel', async () => {
    const c = (await crear()).componentInstance;
    c.idGrado = 30;
    c.onGradoSeleccionado();
    c.nuevoEstudiante.nivel = 'Primaria';
    c.onNivelSeleccionado();
    expect(c.idGrado).toBeNull();
    expect(c.gradosDisponibles.map(g => g.id)).toEqual([20, 21]);
  });
});
