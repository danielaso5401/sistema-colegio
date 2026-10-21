import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of } from 'rxjs';

import { ListaPagos } from './lista-pagos';
import { AcademicoService } from '../../services/academico';
import { PagoService } from '../../services/pago';
import { PagoRealtimeService } from '../../services/pago-realtime';
import { AccesoService } from '../../services/acceso';

function cuenta(extra: any) {
  return { id_matricula: 1, id_estudiante: 1, codigo: 'A1', nombres: 'Ana', apellidos: 'Quispe', foto: null, id_periodo: 1,
           id_grado: 11, id_seccion: 21, estado_matricula: 'MATRICULADO', total: 4300, pagado: 0, pendiente: 4300,
           vencido: 0, cobros_vencidos: 0, proximo: null, descuento: 0, situacion: 'AL_DIA', ...extra };
}

describe('ListaPagos', () => {
  const cuentas = [
    cuenta({ id_matricula: 1, apellidos: 'Quispe', pagado: 1100, pendiente: 3200, vencido: 400, cobros_vencidos: 1, situacion: 'CON_DEUDA' }),
    cuenta({ id_matricula: 2, apellidos: 'Rojas', id_grado: 12, id_seccion: 22, pagado: 1500, pendiente: 2800, vencido: 1200, cobros_vencidos: 3, situacion: 'CON_DEUDA' }),
    cuenta({ id_matricula: 3, apellidos: 'Torres', id_grado: 31, id_seccion: 41, pagado: 4300, pendiente: 0 }),
  ];
  let pedirCuentas: ReturnType<typeof vi.fn>;
  let dialogo: any;

  function crear() {
    pedirCuentas = vi.fn(() => of({ data: cuentas }));
    dialogo = { open: vi.fn() };
    TestBed.configureTestingModule({
      imports: [ListaPagos],
      providers: [
        { provide: MatDialog, useValue: dialogo },
        { provide: PagoRealtimeService, useValue: { estado$: of('desconectado'), cambios$: new Subject() } },
        { provide: PagoService, useValue: { cuentas: pedirCuentas } },
        { provide: AccesoService, useValue: { esAdmin: true } },
        { provide: AcademicoService, useValue: {
          getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getNiveles: () => of([{ id: 2, nombre: 'Primaria' }, { id: 3, nombre: 'Secundaria' }]),
          getGrados: () => of([{ id: 11, nombre: '1°', id_level: 2 }, { id: 12, nombre: '2°', id_level: 2 }, { id: 31, nombre: '1°', id_level: 3 }]),
          getSecciones: () => of([{ id: 21, nombre: 'A', id_grado: 11 }, { id: 22, nombre: 'B', id_grado: 12 }, { id: 41, nombre: 'A', id_grado: 31 }]),
          periodoActual: () => ({ id: 1, nombre: '2026' }),
        } },
      ],
    });
    const fixture = TestBed.createComponent(ListaPagos);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('carga el estado de cuenta del período actual', () => {
    const c = crear();
    expect(pedirCuentas).toHaveBeenCalledWith({ id_periodo: 1 });
    expect(c.cuentas.length).toBe(3);
    expect(c.cargando).toBe(false);
  });

  it('arranca en «Con deuda», con los que más deben primero', () => {
    const c = crear();
    expect(c.vista).toBe('CON_DEUDA');
    expect(c.cuentasVisibles.map(x => x.apellidos)).toEqual(['Rojas', 'Quispe']);
    expect(c.totalVista('AL_DIA')).toBe(1);
  });

  it('los KPIs suman las cuentas filtradas', () => {
    const c = crear();
    expect([c.recaudado, c.vencido, c.alumnosConDeuda]).toEqual([6900, 1600, 2]);
    c.idNivel = 3;
    expect([c.recaudado, c.vencido, c.alumnosConDeuda]).toEqual([4300, 0, 0]);
  });

  it('filtra por grado, sección y búsqueda', () => {
    const c = crear();
    c.cambiarVista('todos');
    c.idNivel = 2;
    c.idGrado = 12;
    expect(c.cuentasVisibles.map(x => x.apellidos)).toEqual(['Rojas']);
    c.limpiarFiltros();
    c.busqueda = 'torr';
    expect(c.cuentasVisibles.map(x => x.apellidos)).toEqual(['Torres']);
  });

  it('muestra grado y sección por nombre', () => {
    const c = crear();
    expect(c.gradoSeccion(cuentas[1] as any)).toBe('2° "B"');
  });

  it('al cerrar el estado de cuenta, la fila toma los nuevos totales sin recargar la lista', () => {
    const c = crear();
    dialogo.open.mockReturnValue({ afterClosed: () => of({ ...cuentas[0], pagado: 1500, vencido: 0, cobros_vencidos: 0,
                                                             situacion: 'AL_DIA', cobros: [], plan: null }) });
    c.verCuenta(c.cuentas[0]);
    expect(pedirCuentas).toHaveBeenCalledTimes(1);
    const fila = c.cuentas.find(x => x.id_matricula === 1)!;
    expect([fila.pagado, fila.situacion]).toEqual([1500, 'AL_DIA']);
    expect('cobros' in fila).toBe(false);
    expect(c.alumnosConDeuda).toBe(1);
  });

  it('si no cambió nada, no toca la lista', () => {
    const c = crear();
    const antes = c.cuentas;
    dialogo.open.mockReturnValue({ afterClosed: () => of(null) });
    c.verCuenta(c.cuentas[0]);
    expect(c.cuentas).toBe(antes);
  });

  it('marca a los que tienen hermanos y desde una cuenta se abre la del hermano', () => {
    const c = crear();
    c.cuentas = c.cuentas.map(x => x.id_matricula === 1
      ? { ...x, hermanos: [{ id_estudiante: 2, nombre: 'Rojas, Ana', codigo: 'A2', grado_seccion: '2° "B"', id_matricula: 2 }] } : x);
    expect(c.textoHermanos(c.cuentas[0])).toBe('Hermanos: Rojas, Ana (2° "B")');
    dialogo.open.mockReturnValue({ afterClosed: () => of(null) });
    c.verCuenta(c.cuentas[0]);
    const data = dialogo.open.mock.calls[0][1].data;
    data.verHermano(2, '2° "B"');
    expect(dialogo.open).toHaveBeenCalledTimes(2);
    expect(dialogo.open.mock.calls[1][1].data).toEqual(expect.objectContaining({ idMatricula: 2, gradoSeccion: '2° "B"' }));
  });
});
