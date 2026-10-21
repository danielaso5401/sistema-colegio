import { aplicarPagoEnCuenta, nombreDeCobro, recalcularCuenta } from './cuenta-local';

const HOY = '2026-06-15';

function cuenta(): any {
  return {
    id_matricula: 7, total: 0, pagado: 0, pendiente: 0, vencido: 0, cobros_vencidos: 0, proximo: null, situacion: 'SIN_COBROS',
    cobros: [
      { id_pago: 1, tipo: 'MATRICULA', monto: 300, fecha_pago: '2026-02-20', estado: 'PENDIENTE', id_voucher: null, vencido: true },
      { id_pago: 2, tipo: 'PENSION', monto: 400, fecha_pago: '2026-06-05', estado: 'PENDIENTE', id_voucher: null, vencido: true },
      { id_pago: 3, tipo: 'PENSION', monto: 400, fecha_pago: '2026-07-05', estado: 'PENDIENTE', id_voucher: null, vencido: false },
    ],
  };
}

describe('cuenta-local', () => {
  it('recalcula totales, vencidos, próximo y situación como el backend', () => {
    const c = recalcularCuenta(cuenta(), HOY);
    expect([c.total, c.pagado, c.pendiente, c.vencido, c.cobros_vencidos]).toEqual([1100, 0, 1100, 700, 2]);
    expect(c.proximo).toEqual({ tipo: 'PENSION', monto: 400, fecha_pago: '2026-07-05' });
    expect(c.situacion).toBe('CON_DEUDA');
  });

  it('cobrar con la respuesta del servidor (monto en texto) actualiza el cobro y los totales', () => {
    let c = aplicarPagoEnCuenta(cuenta(), { id_pago: 1, tipo: 'MATRICULA', estado: 'PAGADO', monto: '300.00', fecha_pago: HOY, id_voucher: 9 }, HOY);
    c = aplicarPagoEnCuenta(c, { id_pago: 2, tipo: 'PENSION', estado: 'PAGADO', monto: '400.00', fecha_pago: HOY, id_voucher: 10 }, HOY);
    expect([c.pagado, c.pendiente, c.vencido, c.cobros_vencidos, c.situacion]).toEqual([700, 400, 0, 0, 'AL_DIA']);
    expect(c.cobros.find((x: any) => x.id_pago === 1)).toEqual(expect.objectContaining({ estado: 'PAGADO', monto: 300, id_voucher: 9, vencido: false }));
  });

  it('anular lo quita del total; un cobro nuevo se agrega', () => {
    let c = aplicarPagoEnCuenta(cuenta(), { id_pago: 3, tipo: 'PENSION', estado: 'ANULADO', monto: '400.00', fecha_pago: '2026-07-05', id_voucher: null }, HOY);
    expect([c.total, c.proximo]).toEqual([700, null]);
    c = aplicarPagoEnCuenta(c, { id_pago: 4, tipo: 'OTRO', estado: 'PENDIENTE', monto: '50.00', fecha_pago: '2026-08-01', id_voucher: null }, HOY);
    expect(c.cobros.map((x: any) => x.id_pago)).toEqual([1, 2, 3, 4]);
    expect(c.total).toBe(750);
  });

  it('pagar no cambia el vencimiento (orden, vencidos y nombre siguen siendo los del mes del cobro)', () => {
    const base = cuenta();
    base.cobros = base.cobros.map((c: any) => ({ ...c, fecha_vencimiento: c.fecha_pago, descripcion: null }));
    const c = aplicarPagoEnCuenta(base, { id_pago: 2, tipo: 'PENSION', estado: 'PAGADO', monto: '400.00',
                                          fecha_pago: '2026-10-20', fecha_vencimiento: '2026-06-05', id_voucher: 1 }, HOY);
    expect(c.cobros.map((x: any) => x.id_pago)).toEqual([1, 2, 3]);
    expect(nombreDeCobro(c.cobros[1])).toBe('Pensión de junio 2026');
  });

  it('nombreDeCobro usa el concepto guardado o lo arma con el mes de vencimiento', () => {
    expect(nombreDeCobro({ tipo: 'OTRO', descripcion: 'Uniforme' })).toBe('Uniforme');
    expect(nombreDeCobro({ tipo: 'PENSION', fecha_vencimiento: '2026-03-05', fecha_pago: '2026-10-20' })).toBe('Pensión de marzo 2026');
    expect(nombreDeCobro({ tipo: 'OTRO' })).toBe('Otro cobro');
  });
});
