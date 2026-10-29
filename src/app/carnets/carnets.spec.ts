import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { Carnets } from './carnets';
import { AcademicoService } from '../services/academico';
import { CarnetsService } from '../services/carnets';

const P2026 = { id: 1, nombre: 'Año 2026', anio: 2026, fecha_inicio: '2026-01-01', fecha_fin: '2026-12-31' };
const alumno = (i: number) => ({ id_estudiante: i, codigo: `C${i}`, apellidos: `Ap${i}`, nombres: `N${i}`, grado: '1° Primaria', seccion: 'A' });

describe('Carnets', () => {
  let servicio: { alumnos: ReturnType<typeof vi.fn<(f: any) => any>>; pdf: ReturnType<typeof vi.fn<(f: any) => any>> };

  function crear() {
    servicio = {
      alumnos: vi.fn((_f: any) => of(Array.from({ length: 9 }, (_, i) => alumno(i + 1)))),
      pdf: vi.fn((_f: any) => of(new Blob(['%PDF'], { type: 'application/pdf' }))),
    };
    TestBed.configureTestingModule({
      imports: [Carnets],
      providers: [
        { provide: AcademicoService, useValue: {
          getPeriodos: () => of([P2026]),
          getNiveles: () => of([{ id: 2, nombre: 'Secundaria' }, { id: 1, nombre: 'Primaria' }]),
          getGrados: () => of([{ id: 30, nombre: '1°', id_level: 2 }, { id: 21, nombre: '2°', id_level: 1 }, { id: 20, nombre: '1°', id_level: 1 }]),
          getSecciones: () => of([{ id: 11, nombre: 'B', id_grado: 20 }, { id: 10, nombre: 'A', id_grado: 20 }, { id: 12, nombre: 'A', id_grado: 21 }]),
          periodoActual: () => P2026,
        } },
        { provide: CarnetsService, useValue: servicio },
      ],
    });
    const fixture = TestBed.createComponent(Carnets);
    fixture.detectChanges();
    return fixture;
  }

  it('lista los grados en orden escolar con su nivel y espera a que se elija uno', () => {
    const fixture = crear();
    const c = fixture.componentInstance;
    expect(c.grados().map(g => g.etiqueta)).toEqual(['1° Primaria', '2° Primaria', '1° Secundaria']);
    expect(c.idPeriodo()).toBe(1);
    expect(servicio.alumnos).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Selecciona un grado');
  });

  it('muestra cuántos carnets y hojas salen y genera el PDF de la sección', () => {
    const fixture = crear();
    const c = fixture.componentInstance;
    c.cambiarGrado(20);
    expect(c.seccionesDelGrado().map(s => s.nombre)).toEqual(['A', 'B']);
    c.cambiarSeccion(10);
    expect(servicio.alumnos).toHaveBeenLastCalledWith({ id_periodo: 1, id_grado: 20, id_seccion: 10 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.resumen').textContent.replace(/\s+/g, ' ')).toContain('9 carnets en 2 hojas A4');

    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    c.generarPdf();
    expect(servicio.pdf).toHaveBeenCalledWith({ id_periodo: 1, id_grado: 20, id_seccion: 10 });
    expect(click).toHaveBeenCalled();
  });

  it('cambiar de grado limpia la sección elegida', () => {
    const c = crear().componentInstance;
    c.cambiarGrado(20);
    c.cambiarSeccion(11);
    c.cambiarGrado(21);
    expect(c.idSeccion()).toBeNull();
    expect(servicio.alumnos).toHaveBeenLastCalledWith({ id_periodo: 1, id_grado: 21, id_seccion: null });
  });

  it('si el PDF falla muestra el mensaje del servidor', () => {
    const c = crear().componentInstance;
    c.cambiarGrado(20);
    servicio.pdf.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'No hay alumnos matriculados en la selección.' } })));
    const swal = vi.spyOn(Swal, 'fire').mockResolvedValue({} as any);
    c.generarPdf();
    expect(c.generando()).toBe(false);
    expect(swal).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se pudieron generar los carnets' }));
  });
});
