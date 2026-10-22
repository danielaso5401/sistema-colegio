import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { PlanCostosModal } from './plan-costos-modal';
import { PeriodoService } from '../../../services/periodo';
import { AcademicoService } from '../../../services/academico';

describe('PlanCostosModal', () => {
  const periodo = { id_periodo: 7, anio: 2026, descripcion: 'Año escolar 2026', fecha_inicio: '2026-03-01', fecha_fin: '2026-12-20', status: '1' };
  const plan = { id_plan: 1, id_periodo: 7, id_nivel: 2, monto_matricula: 300, monto_pension: 450, mes_primera_pension: 3,
                 mes_ultima_pension: 12, numero_pensiones: 10, costo_anual: 4800, descuento_minimo: 5, descuento_maximo: 20, updated_at: null };
  let guardar: ReturnType<typeof vi.fn>;
  const cerrar = vi.fn();

  function crear() {
    guardar = vi.fn(() => of({}));
    TestBed.configureTestingModule({
      imports: [PlanCostosModal],
      providers: [
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MAT_DIALOG_DATA, useValue: { periodo } },
        { provide: AcademicoService, useValue: { getNiveles: () => of([{ id: 1, nombre: 'Inicial' }, { id: 2, nombre: 'Primaria' }]) } },
        { provide: PeriodoService, useValue: { obtenerPlanCostos: () => of([plan]), guardarPlanNivel: guardar, eliminarPlanNivel: () => of({}) } },
      ],
    });
    const fixture = TestBed.createComponent(PlanCostosModal);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra una tarjeta por nivel, con el plan existente y los meses del período', () => {
    const c = crear().componentInstance;
    expect(c.mesesDelPeriodo).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(c.filas.map(f => [f.nivel, f.existe])).toEqual([['Inicial', false], ['Primaria', true]]);
    expect(c.filas[0].form.mes_primera_pension).toBe(3);
  });

  it('calcula pensiones, costo anual y pensión con descuento', () => {
    const c = crear().componentInstance;
    const primaria = c.filas[1];
    expect(c.numeroPensiones(primaria)).toBe(10);
    expect(c.costoAnual(primaria)).toBe(4800);
    expect(c.pensionConDescuento(primaria, 20)).toBe(360);
  });

  it('guarda el nivel y lo marca como configurado', () => {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    const c = crear().componentInstance;
    const inicial = c.filas[0];
    inicial.form.monto_matricula = 200;
    inicial.form.monto_pension = 350;
    c.guardar(inicial);
    expect(guardar).toHaveBeenCalledWith(7, 1, expect.objectContaining({ monto_pension: 350 }));
    expect(inicial.existe).toBe(true);
  });

  it('muestra los errores de campo que devuelve el servidor', () => {
    const c = crear().componentInstance;
    guardar.mockReturnValue(throwError(() => ({ status: 400, error: { errors: { monto_pension: ['La pensión debe ser mayor que cero.'] } } })));
    c.guardar(c.filas[0]);
    expect(c.filas[0].errores['monto_pension']).toContain('mayor que cero');
    expect(c.filas[0].guardando).toBe(false);
  });
});
