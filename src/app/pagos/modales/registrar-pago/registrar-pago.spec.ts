import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { RegistrarPago } from './registrar-pago';
import { PagoService } from '../../../services/pago';

describe('RegistrarPago', () => {
  let cerrar: ReturnType<typeof vi.fn>;

  function crear(respuesta: any) {
    cerrar = vi.fn();
    TestBed.configureTestingModule({
      imports: [RegistrarPago],
      providers: [
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MAT_DIALOG_DATA, useValue: { idPago: 2, alumno: 'Quispe, Ana', monto: 400 } },
        { provide: PagoService, useValue: { registrarPago: () => respuesta } },
      ],
    });
    const fixture = TestBed.createComponent(RegistrarPago);
    fixture.detectChanges();
    return fixture;
  }

  it('al confirmar cierra con el cobro como quedó en el servidor', () => {
    const pago = { id_pago: 2, estado: 'PAGADO', monto: '400.00' };
    crear(of({ data: pago })).componentInstance.confirmar();
    expect(cerrar).toHaveBeenCalledWith(pago);
  });

  it('si falla, muestra el error en pantalla y permite reintentar', async () => {
    const fixture = crear(throwError(() => ({ status: 400, error: { message: 'Este cobro ya está en estado PAGADO.' } })));
    fixture.componentInstance.confirmar();
    await fixture.whenStable();
    expect(cerrar).not.toHaveBeenCalled();
    expect(fixture.componentInstance.guardando).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('ya está en estado PAGADO');
  });
});
