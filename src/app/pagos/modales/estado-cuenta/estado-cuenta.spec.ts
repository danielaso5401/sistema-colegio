import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import Swal from 'sweetalert2';
import { of, throwError } from 'rxjs';

import { EstadoCuenta } from './estado-cuenta';
import { PagoService } from '../../../services/pago';
import { AccesoService } from '../../../services/acceso';
import { SolicitudService } from '../../../services/solicitud';

describe('EstadoCuenta', () => {
  const detalle = {
    id_matricula: 7, id_estudiante: 5, codigo: 'A1', nombres: 'Ana', apellidos: 'Quispe', foto: null, id_periodo: 1,
    id_grado: 11, id_seccion: 21, estado_matricula: 'MATRICULADO', total: 4300, pagado: 300, pendiente: 4000, vencido: 400,
    cobros_vencidos: 1, proximo: null, descuento: 0, situacion: 'CON_DEUDA',
    plan: { monto_matricula: 300, monto_pension: 400, descuento_minimo: 5, descuento_maximo: 20 },
    cobros: [
      { id_pago: 1, tipo: 'MATRICULA', monto: 300, fecha_pago: '2026-02-20', estado: 'PAGADO', id_voucher: 1, vencido: false },
      { id_pago: 2, tipo: 'PENSION', monto: 400, fecha_pago: '2026-03-05', estado: 'PENDIENTE', id_voucher: null, vencido: true },
    ],
  };
  let servicio: any;
  let solicitudes: any;
  let dom: HTMLElement;
  let dialogo: any;
  let verHermano: any;
  let cerrar: any;

  function crear(rol: 'ADMIN' | 'CONTABILIDAD' = 'ADMIN') {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    cerrar = vi.fn();
    verHermano = vi.fn();
    dialogo = { open: vi.fn() };
    servicio = {
      cuenta: vi.fn(() => of({ data: detalle })),
      aplicarDescuento: vi.fn(() => of({ data: { ...detalle, descuento: 10, pensiones_actualizadas: 1 } })),
      crear: vi.fn(() => of({ data: { id_pago: 9, tipo: 'OTRO', estado: 'PENDIENTE', monto: '50.00', fecha_pago: '2099-01-01', id_voucher: null } })),
      anular: vi.fn(() => of({ data: { ...detalle.cobros[1], estado: 'ANULADO', monto: '400.00' } })),
    };
    solicitudes = {
      mias: vi.fn(() => of({ data: [] })),
      solicitarDescuento: vi.fn(() => of({ data: { id_solicitud: 4, estado: 'PENDIENTE', datos: { id_matricula: 7, porcentaje: '10' }, created_at: '2026-10-20T10:00:00Z' } })),
    };
    TestBed.configureTestingModule({
      imports: [EstadoCuenta],
      providers: [
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MatDialog, useValue: dialogo },
        { provide: MAT_DIALOG_DATA, useValue: { idMatricula: 7, gradoSeccion: '1° "A"', verHermano } },
        { provide: PagoService, useValue: servicio },
        { provide: AccesoService, useValue: { esAdmin: rol === 'ADMIN', puedeCobrar: true } },
        { provide: SolicitudService, useValue: solicitudes },
      ],
    });
    const fixture = TestBed.createComponent(EstadoCuenta);
    fixture.detectChanges();
    dom = fixture.nativeElement;
    return fixture.componentInstance;
  }

  it('carga la cuenta y nombra cada cobro', () => {
    const c = crear();
    expect(dom.querySelector('[aria-label^="Anular"]')).not.toBeNull(); // el ADMIN sí anula
    expect(c.nombre).toBe('Quispe, Ana');
    expect(c.concepto(detalle.cobros[1] as any)).toBe('Pensión de marzo 2026');
    expect(c.concepto({ ...detalle.cobros[1], descripcion: 'Uniforme' } as any)).toBe('Uniforme');
    expect(c.claseEstado(detalle.cobros[1] as any)).toBe('vencido');
    expect(c.avance).toBe(7);
  });

  it('el descuento solo vale dentro del rango del plan (o 0 para quitarlo)', () => {
    const c = crear();
    c.porcentaje = 3;
    expect(c.porcentajeValido).toBe(false);
    c.porcentaje = 0;
    expect(c.porcentajeValido).toBe(true);
    c.porcentaje = 10;
    expect([c.porcentajeValido, c.pensionConDescuento]).toEqual([true, 360]);
  });

  it('aplica el descuento y actualiza la cuenta', () => {
    const c = crear();
    c.porcentaje = 10;
    c.aplicarDescuento();
    expect(servicio.aplicarDescuento).toHaveBeenCalledWith(7, 10);
    expect(c.cuenta!.descuento).toBe(10);
  });

  it('muestra el error del servidor al aplicar el descuento', () => {
    const c = crear();
    servicio.aplicarDescuento.mockReturnValue(throwError(() => ({ status: 400, error: { errors: { descuento: 'El descuento debe estar entre 5% y 20%.' } } })));
    c.porcentaje = 10;
    c.aplicarDescuento();
    expect(c.errorDescuento).toContain('entre 5% y 20%');
  });

  it('valida y agrega un cobro «Otro»', () => {
    const c = crear();
    c.agregando = true;
    c.otro.monto = null;
    c.guardarOtro();
    expect(c.erroresOtro['monto']).toBeTruthy();
    expect(c.erroresOtro['descripcion']).toBeTruthy();
    c.otro.monto = 50;
    c.otro.descripcion = 'Uniforme';
    c.guardarOtro();
    expect(servicio.crear).toHaveBeenCalledWith(expect.objectContaining({ id_matricula: 7, tipo: 'OTRO', monto: 50, descripcion: 'Uniforme' }));
    expect(c.agregando).toBe(false);
  });

  describe('rol Contabilidad', () => {
    it('cobra, pero no anula ni agrega cobros', () => {
      crear('CONTABILIDAD');
      expect(dom.querySelector('.btn-cobrar')?.textContent).toContain('Cobrar');
      expect(dom.querySelector('[aria-label^="Anular"]')).toBeNull();
      expect(dom.textContent).not.toContain('Agregar cobro');
      expect(dom.textContent).toContain('Solicitar descuento');
    });

    it('el descuento se solicita (no se aplica) y queda en espera', () => {
      const c = crear('CONTABILIDAD');
      expect(solicitudes.mias).toHaveBeenCalledWith({ tipo: 'DESCUENTO', estado: 'PENDIENTE' });
      c.porcentaje = 10;
      c.motivoDescuento = 'corto';
      expect(c.puedeSolicitarDescuento).toBe(false);
      c.motivoDescuento = 'Tres hermanos estudian en el colegio';
      expect(c.puedeSolicitarDescuento).toBe(true);
      c.solicitarDescuento();
      expect(solicitudes.solicitarDescuento).toHaveBeenCalledWith(7, 10, 'Tres hermanos estudian en el colegio');
      expect(servicio.aplicarDescuento).not.toHaveBeenCalled();
      expect(c.solicitudDescuento?.estado).toBe('PENDIENTE');
    });
  });

  describe('se actualiza en el momento con la respuesta del servidor', () => {
    it('cobrar: el cobro pasa a pagado y los totales cambian sin volver a pedir la cuenta', () => {
      const c = crear();
      const pagado = { ...detalle.cobros[1], estado: 'PAGADO', monto: '400.00', fecha_pago: '2026-10-20', id_voucher: 5 };
      dialogo.open.mockReturnValue({ afterClosed: () => of(pagado) });
      c.cobrar(detalle.cobros[1] as any);
      expect(servicio.cuenta).toHaveBeenCalledTimes(1); // solo la carga inicial
      expect(c.cuenta!.cobros.find(x => x.id_pago === 2)!.estado).toBe('PAGADO');
      expect([c.cuenta!.pagado, c.cuenta!.vencido, c.cuenta!.situacion]).toEqual([700, 0, 'AL_DIA']);
      expect(dom.querySelector('.fila-actualizada')).not.toBeNull();
    });

    it('si el pago se cancela o falla, la cuenta queda igual', () => {
      const c = crear();
      dialogo.open.mockReturnValue({ afterClosed: () => of(false) });
      c.cobrar(detalle.cobros[1] as any);
      expect(c.cuenta!.cobros[1].estado).toBe('PENDIENTE');
      c.cerrar();
      expect(cerrar).toHaveBeenCalledWith(null);
    });

    it('anular aplica la respuesta y al cerrar devuelve la cuenta actualizada', async () => {
      const c = crear();
      vi.spyOn(Swal, 'fire').mockResolvedValue({ isConfirmed: true } as any);
      c.anular(detalle.cobros[1] as any);
      await Promise.resolve();
      expect(servicio.cuenta).toHaveBeenCalledTimes(1);
      expect(c.cuenta!.cobros.find(x => x.id_pago === 2)!.estado).toBe('ANULADO');
      expect([c.cuenta!.total, c.cuenta!.vencido]).toEqual([300, 0]);
      c.cerrar();
      expect(cerrar).toHaveBeenCalledWith(expect.objectContaining({ id_matricula: 7, total: 300 }));
    });

    it('agregar un cobro exige concepto y lo suma sin recargar', () => {
      const c = crear();
      c.otro.monto = 50;
      c.guardarOtro();
      expect(c.erroresOtro['descripcion']).toBeTruthy();
      expect(servicio.crear).not.toHaveBeenCalled();
      c.otro.descripcion = 'Uniforme';
      c.guardarOtro();
      expect(servicio.crear).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'OTRO', descripcion: 'Uniforme' }));
      expect(servicio.cuenta).toHaveBeenCalledTimes(1);
      expect(c.cuenta!.cobros.map(x => x.id_pago)).toEqual([1, 2, 9]);
      expect(c.cuenta!.total).toBe(750);
    });
  });

  it('pago total: aplica la cuenta que devuelve el servidor y resalta lo pagado, sin recargar', () => {
    const c = crear();
    const pagada = { ...detalle, pagado: 700, pendiente: 0, vencido: 0, cobros_vencidos: 0, situacion: 'AL_DIA',
                     pagos_registrados: 1, monto_registrado: 400,
                     cobros: detalle.cobros.map(x => ({ ...x, estado: 'PAGADO', vencido: false })) };
    dialogo.open.mockReturnValue({ afterClosed: () => of(pagada) });
    c.pagoTotal();
    expect(servicio.cuenta).toHaveBeenCalledTimes(1);
    expect([c.cuenta!.pagado, c.cuenta!.situacion]).toEqual([700, 'AL_DIA']);
    expect([...c.resaltados]).toEqual([2]);
    c.cerrar();
    expect(cerrar).toHaveBeenCalledWith(expect.objectContaining({ pagado: 700 }));
  });

  it('muestra a los hermanos y abre la cuenta del que tiene matrícula en el período', () => {
    const c = crear();
    c.cuenta = { ...c.cuenta!, hermanos: [
      { id_estudiante: 9, nombre: 'Quispe, Luis', codigo: 'A2', grado_seccion: '3° "B"', id_matricula: 12 },
      { id_estudiante: 10, nombre: 'Quispe, Rosa', codigo: 'A3', grado_seccion: null, id_matricula: null },
    ] };
    (c as any).cdr.detectChanges();
    expect(dom.querySelector('.hermanos')?.textContent).toContain('Quispe, Luis');
    expect(dom.querySelectorAll('.link-hermano').length).toBe(1);
    expect(dom.querySelector('.hermanos')?.textContent).toContain('Sin matrícula en este período');
    c.verCuentaDeHermano(c.cuenta!.hermanos![0]);
    expect(verHermano).toHaveBeenCalledWith(12, '3° "B"');
  });
});
