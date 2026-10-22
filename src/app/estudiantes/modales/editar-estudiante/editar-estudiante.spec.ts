import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { EditarEstudiante } from './editar-estudiante';
import { AcademicoService } from '../../../services/academico';
import { StudentService } from '../../../services/student';
import { EnrollmentService, avisoCobrosGenerados } from '../../../services/enrollment';

describe('EditarEstudiante: matrícula del período', () => {
  const matriculaRetirada = { id_matricula: 30, id_estudiante: 5, id_grado: 11, id_seccion: 21, id_periodo: 1,
                              fecha_matricula: '2026-02-20', estado: 'RETIRADO' };
  let enrollment: { listar: any; crear: any; actualizar: any };

  function crear(matriculas: any[]) {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    enrollment = {
      listar: vi.fn(() => of({ data: matriculas })),
      crear: vi.fn(() => of({ data: { cobros_generados: null } })),
      actualizar: vi.fn(() => of({ data: { cobros_generados: { generados: 11, matricula: true, pensiones: 10, sin_plan: false,
                                                                   mensaje: 'Se generaron los cobros.' } } })),
    };
    TestBed.configureTestingModule({
      imports: [EditarEstudiante],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MAT_DIALOG_DATA, useValue: { id: 5 } },
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([{ id: 2, nombre: 'Primaria' }]),
          getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getGrados: () => of([{ id: 11, nombre: '1°', id_level: 2 }, { id: 12, nombre: '2°', id_level: 2 }]),
          getSecciones: () => of([{ id: 21, nombre: 'A', id_grado: 11 }, { id: 22, nombre: 'A', id_grado: 12 }]),
          periodoActual: () => ({ id: 1, nombre: '2026' }),
        } },
        { provide: StudentService, useValue: { getById: () => of({ data: { nombres: 'Ana' } }), getGuardians: () => of({ data: [] }) } },
        { provide: EnrollmentService, useValue: enrollment },
      ],
    });
    const fixture = TestBed.createComponent(EditarEstudiante);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('muestra el grado, la sección y el estado de la matrícula que ya tiene en el período', () => {
    const c = crear([matriculaRetirada]);
    expect(c.estudianteEditado).toEqual(expect.objectContaining({ periodo: '2026', nivel: 'Primaria', grado: '1°', seccion: 'A', estadoMatricula: 'RETIRADO' }));
  });

  it('pasar a Matriculado actualiza la matrícula existente (no crea otra)', () => {
    const c = crear([matriculaRetirada]);
    c.estudianteEditado.estadoMatricula = 'MATRICULADO';
    (c as any).procesarMatriculaYCerrar();
    expect(enrollment.actualizar).toHaveBeenCalledWith(30, { estado: 'MATRICULADO' });
    expect(enrollment.crear).not.toHaveBeenCalled();
  });

  it('sin cambios en la matrícula no la vuelve a enviar', () => {
    const c = crear([matriculaRetirada]);
    (c as any).procesarMatriculaYCerrar();
    expect(enrollment.actualizar).not.toHaveBeenCalled();
    expect(enrollment.crear).not.toHaveBeenCalled();
  });

  it('sin matrícula en el período, la registra', () => {
    const c = crear([]);
    Object.assign(c.estudianteEditado, { nivel: 'Primaria', grado: '2°', seccion: 'A' });
    c.onNivelSeleccionado();
    c.estudianteEditado.grado = '2°';
    c.onGradoSeleccionado();
    c.estudianteEditado.seccion = 'A';
    (c as any).procesarMatriculaYCerrar();
    expect(enrollment.crear).toHaveBeenCalledWith(expect.objectContaining({ id_estudiante: 5, id_grado: 12, id_seccion: 22, id_periodo: 1, estado: 'MATRICULADO' }));
  });

  it('avisa antes de retirar a un alumno matriculado (se anularán sus cobros futuros)', () => {
    const c = crear([{ ...matriculaRetirada, estado: 'MATRICULADO' }]);
    expect(c.seRetira).toBe(false);
    c.estudianteEditado.estadoMatricula = 'RETIRADO';
    expect(c.seRetira).toBe(true);
    c.estudianteEditado.estadoMatricula = 'CONCLUIDO';
    expect(c.seRetira).toBe(false);
  });

  it('muestra cuántos cobros se anularon al retirar', () => {
    expect(avisoCobrosGenerados({ data: { cobros_generados: null, cobros_anulados: { anulados: 6, monto_anulado: 2700, mensaje: 'Se anularon 6 cobros.' } } }))
      .toEqual({ texto: 'Se anularon 6 cobros.', sinPlan: false });
    expect(avisoCobrosGenerados({ data: { cobros_generados: null, cobros_anulados: null } })).toBeNull();
  });
});
