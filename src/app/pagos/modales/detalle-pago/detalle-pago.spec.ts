import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { DetallePago } from './detalle-pago';
import { PagoService } from '../../../services/pago';

const DETALLE = {
  id_pago: 33, tipo: 'PENSION', descripcion: 'Pensión de marzo 2026', estado: 'PAGADO', monto: 380,
  fecha_vencimiento: '2026-03-05', fecha_pago: '2026-10-20', alumno: 'Quispe, Ana', codigo_alumno: 'A1',
  id_matricula: 6, id_periodo: 1, creado_por: null, creado_at: '2026-10-20T10:00:00Z', registrado_por: 'Rosa Prueba',
  anulado_por: null, actualizado_at: '2026-10-21T09:30:00Z',
  comprobante: { id_voucher: 10, codigo_voucher: 'V-900', codigo_validacion: 'BCP-1', fecha_emision: '2026-10-20',
                 archivo_pdf: 'https://bancos.pe/v900.pdf' },
  mismo_comprobante: [{ id_pago: 34, tipo: 'PENSION', descripcion: 'Pensión de abril 2026', monto: 380, fecha_vencimiento: '2026-04-05' }],
};

describe('DetallePago', () => {
  function crear(respuesta: any) {
    TestBed.configureTestingModule({
      imports: [DetallePago],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MAT_DIALOG_DATA, useValue: { idPago: 33 } },
        { provide: PagoService, useValue: { detalle: () => respuesta } },
      ],
    });
    const fixture = TestBed.createComponent(DetallePago);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra concepto, fechas, comprobante, quién lo registró y lo demás del comprobante', () => {
    const fixture = crear(of({ data: DETALLE }));
    const texto: string = fixture.nativeElement.textContent;
    for (const esperado of ['Pensión de marzo 2026', '05/03/2026', '20/10/2026', 'Rosa Prueba', 'V-900', 'BCP-1', 'Pensión de abril 2026', '760.00']) {
      expect(texto).toContain(esperado);
    }
    expect(fixture.nativeElement.querySelector('a[target="_blank"]')?.getAttribute('href')).toBe('https://bancos.pe/v900.pdf');
  });

  it('un «enlace» que no es web no se vuelve link', () => {
    const fixture = crear(of({ data: { ...DETALLE, comprobante: { ...DETALLE.comprobante, archivo_pdf: 'javascript:alert(1)' } } }));
    expect(fixture.nativeElement.querySelector('a[target="_blank"]')).toBeNull();
  });

  it('si falla, lo dice y permite reintentar', () => {
    const fixture = crear(throwError(() => ({ status: 404, error: { message: 'No existe el registro de pago.' } })));
    expect(fixture.componentInstance.error).toContain('No existe');
  });
});
