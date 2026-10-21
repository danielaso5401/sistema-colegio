import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { SolicitarDescuento } from './solicitar-descuento';
import { SolicitudService } from '../../../services/solicitud';

describe('SolicitarDescuento', () => {
  const contexto = { id_matricula: 9, id_periodo: 1, plan: { monto_pension: 400, descuento_minimo: 5, descuento_maximo: 20 },
                     descuento_actual: 0, pensiones_pendientes: 8, solicitud_pendiente: null };
  let servicio: any;
  let cerrar: ReturnType<typeof vi.fn>;

  function crear(ctx: any = contexto) {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    cerrar = vi.fn();
    servicio = {
      contextoDescuento: vi.fn(() => of({ data: ctx })),
      solicitarDescuento: vi.fn(() => of({ data: {} })),
      cancelar: vi.fn(() => of({ data: {} })),
    };
    TestBed.configureTestingModule({
      imports: [SolicitarDescuento],
      providers: [
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MAT_DIALOG_DATA, useValue: { idEstudiante: 4, nombre: 'Quispe, Ana' } },
        { provide: SolicitudService, useValue: servicio },
      ],
    });
    const fixture = TestBed.createComponent(SolicitarDescuento);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('propone el mínimo del plan y calcula la pensión resultante', () => {
    const c = crear();
    expect(servicio.contextoDescuento).toHaveBeenCalledWith(4);
    expect(c.porcentaje).toBe(5);
    c.porcentaje = 10;
    expect([c.porcentajeValido, c.pensionConDescuento]).toEqual([true, 360]);
    c.porcentaje = 25;
    expect(c.porcentajeValido).toBe(false);
  });

  it('valida porcentaje y motivo antes de enviar', () => {
    const c = crear();
    c.porcentaje = 30;
    c.motivo = 'corto';
    c.enviar();
    expect(servicio.solicitarDescuento).not.toHaveBeenCalled();
    expect(Object.keys(c.errores)).toEqual(['porcentaje', 'motivo']);
  });

  it('envía el pedido y cierra', () => {
    const c = crear();
    c.porcentaje = 10;
    c.motivo = 'Tres hermanos estudian en el colegio';
    c.enviar();
    expect(servicio.solicitarDescuento).toHaveBeenCalledWith(9, 10, 'Tres hermanos estudian en el colegio');
    expect(cerrar).toHaveBeenCalledWith(true);
  });

  it('con un pedido en curso no deja pedir otro', () => {
    const c = crear({ ...contexto, solicitud_pendiente: { id_solicitud: 2, porcentaje: 10 } });
    expect(c.puedePedir).toBe(false);
    c.cancelarPendiente();
    expect(servicio.cancelar).toHaveBeenCalledWith(2);
  });

  it('sin matrícula activa muestra el motivo en el modal', () => {
    servicio = null;
    window.matchMedia ??= (() => ({ matches: false })) as any;
    TestBed.configureTestingModule({
      imports: [SolicitarDescuento],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MAT_DIALOG_DATA, useValue: { idEstudiante: 4, nombre: 'Quispe, Ana' } },
        { provide: SolicitudService, useValue: { contextoDescuento: () => throwError(() => ({ status: 404, error: { message: 'El alumno no tiene una matrícula activa.' } })) } },
      ],
    });
    const fixture = TestBed.createComponent(SolicitarDescuento);
    fixture.detectChanges();
    expect(fixture.componentInstance.error).toContain('matrícula activa');
  });
});
