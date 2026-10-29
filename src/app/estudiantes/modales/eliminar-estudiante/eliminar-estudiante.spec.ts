import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';

import { EliminarEstudiante } from './eliminar-estudiante';
import { StudentService } from '../../../services/student';

describe('EliminarEstudiante', () => {
  function crear(respuesta: any) {
    const cerrar = vi.fn();
    const servicio = { delete: vi.fn((_id: number) => respuesta) };
    TestBed.configureTestingModule({
      imports: [EliminarEstudiante],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { id: 7, nombre: 'Ana Quispe', codigo: 'E7' } },
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: StudentService, useValue: servicio },
      ],
    });
    const fixture = TestBed.createComponent(EliminarEstudiante);
    fixture.detectChanges();
    return { c: fixture.componentInstance, cerrar, servicio, fixture };
  }

  it('elimina en el backend y cierra con el resultado', () => {
    const resultado = { modo: 'BAJA', matriculas_retiradas: 1, cobros_anulados: 3, mensaje: 'Estudiante eliminado. Tenía historial…' };
    const { c, cerrar, servicio } = crear(of({ message: resultado.mensaje, data: resultado }));
    c.confirmar();
    expect(servicio.delete).toHaveBeenCalledWith(7);
    expect(cerrar).toHaveBeenCalledWith(resultado);
  });

  it('si falla no cierra y muestra el motivo', () => {
    const { c, cerrar, fixture } = crear(throwError(() => new HttpErrorResponse({ status: 404, error: { error: 'No existe un estudiante con id 7' } })));
    c.confirmar();
    fixture.detectChanges();
    expect(cerrar).not.toHaveBeenCalled();
    expect(c.eliminando).toBe(false);
    expect(fixture.nativeElement.querySelector('.error-mensaje').textContent).toContain('No existe un estudiante');
  });

  it('cancelar cierra sin eliminar', () => {
    const { c, cerrar, servicio } = crear(of({}));
    c.cancelar();
    expect(cerrar).toHaveBeenCalledWith(null);
    expect(servicio.delete).not.toHaveBeenCalled();
  });
});
