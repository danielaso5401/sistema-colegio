import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { PagoTotal } from './pago-total';
import { PagoService } from '../../../services/pago';

const cuenta: any = {
  id_matricula: 7,
  cobros: [
    { id_pago: 1, tipo: 'MATRICULA', monto: 300, fecha_pago: '2026-02-20', estado: 'PAGADO', id_voucher: 1, vencido: false },
    { id_pago: 2, tipo: 'PENSION', monto: 400, fecha_pago: '2026-03-05', estado: 'PENDIENTE', id_voucher: null, vencido: true },
    { id_pago: 3, tipo: 'PENSION', monto: 400, fecha_pago: '2026-04-05', estado: 'PENDIENTE', id_voucher: null, vencido: true },
    { id_pago: 4, tipo: 'PENSION', monto: 360.5, fecha_pago: '2099-05-05', estado: 'PENDIENTE', id_voucher: null, vencido: false },
  ],
};

describe('PagoTotal', () => {
  let pagoTotal: ReturnType<typeof vi.fn>;
  let cerrar: ReturnType<typeof vi.fn>;

  function crear(respuesta: any = of({ data: { ...cuenta, pagos_registrados: 3 } })) {
    pagoTotal = vi.fn(() => respuesta);
    cerrar = vi.fn();
    TestBed.configureTestingModule({
      imports: [PagoTotal],
      providers: [
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MAT_DIALOG_DATA, useValue: { cuenta, nombre: 'Quispe, Ana', concepto: (c: any) => `Cobro ${c.id_pago}` } },
        { provide: PagoService, useValue: { pagoTotal } },
      ],
    });
    const fixture = TestBed.createComponent(PagoTotal);
    fixture.detectChanges();
    return fixture;
  }

  it('por defecto elige todo lo pendiente y suma el total', () => {
    const c = crear().componentInstance;
    expect(c.pendientes.map(x => x.id_pago)).toEqual([2, 3, 4]);
    expect([c.todos, c.total]).toEqual([true, 1160.5]);
  });

  it('pagar todo no manda ids (el servidor toma todos los pendientes) y cierra con la cuenta', () => {
    const c = crear().componentInstance;
    c.form.codigo_voucher = 'V-1';
    c.confirmar();
    expect(pagoTotal).toHaveBeenCalledWith(7, expect.objectContaining({ ids_pago: undefined, codigo_voucher: 'V-1' }));
    expect(cerrar).toHaveBeenCalledWith(expect.objectContaining({ pagos_registrados: 3 }));
  });

  it('«Solo lo vencido» paga únicamente esos cobros', () => {
    const c = crear().componentInstance;
    c.elegirVencidos();
    expect(c.total).toBe(800);
    c.confirmar();
    expect(pagoTotal).toHaveBeenCalledWith(7, expect.objectContaining({ ids_pago: [2, 3] }));
  });

  it('sin cobros elegidos no envía nada', () => {
    const c = crear().componentInstance;
    c.seleccion.clear();
    c.confirmar();
    expect(pagoTotal).not.toHaveBeenCalled();
  });

  it('si falla, muestra el error y no cierra', async () => {
    const fixture = crear(throwError(() => ({ status: 400, error: { errors: { ids_pago: 'Algunos cobros ya no están pendientes.' } } })));
    fixture.componentInstance.confirmar();
    await fixture.whenStable();
    expect(cerrar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('ya no están pendientes');
  });
});
