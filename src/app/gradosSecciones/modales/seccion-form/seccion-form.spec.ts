import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { SeccionForm, SeccionFormData } from './seccion-form';
import { AcademicoService } from '../../../services/academico';
import { ProfesoresService } from '../../../services/profesores';

describe('SeccionForm', () => {
  function crear(data: SeccionFormData) {
    const academico = { crearSeccion: vi.fn(() => of({})), actualizarSeccion: vi.fn(() => of({})) };
    const cerrar = vi.fn();
    TestBed.configureTestingModule({
      imports: [SeccionForm],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: AcademicoService, useValue: academico },
        { provide: ProfesoresService, useValue: { getProfesores: () => of([]) } },
      ],
    });
    const c = TestBed.createComponent(SeccionForm).componentInstance;
    c.ngOnInit();
    return { c, academico, cerrar };
  }

  it('propone la siguiente letra y crea la sección en mayúsculas', () => {
    const { c, academico, cerrar } = crear({ id_grado: 5, gradoNombre: '1°', nombresUsados: ['A'] });
    expect(c.seccion.nombre).toBe('B');
    c.seccion.nombre = 'c';
    c.guardar();
    expect(academico.crearSeccion).toHaveBeenCalledWith({ id_grado: 5, nombre: 'C', capacidad: 30, id_tutor: null });
    expect(cerrar).toHaveBeenCalledWith(true);
  });

  it('no deja repetir una sección del grado ni bajar la capacidad bajo los matriculados', () => {
    const { c, academico } = crear({ id_grado: 5, gradoNombre: '1°', nombresUsados: ['B'], id_seccion: 9, nombre: 'A', capacidad: 30, matriculados: 25 });
    c.seccion.nombre = 'b';
    c.guardar();
    expect(c.errorMensaje).toContain('ya tiene una sección "B"');
    c.seccion.nombre = 'A';
    c.seccion.capacidad = 20;
    c.guardar();
    expect(c.errorMensaje).toContain('25 alumnos matriculados');
    expect(academico.actualizarSeccion).not.toHaveBeenCalled();
  });
});
