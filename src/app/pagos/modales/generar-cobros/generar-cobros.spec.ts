import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';

import { GenerarCobros } from './generar-cobros';
import { AcademicoService } from '../../../services/academico';
import { PagoService } from '../../../services/pago';
import { PeriodoService } from '../../../services/periodo';

describe('GenerarCobros', () => {
  const PLAN = { id_nivel: 1, monto_matricula: 300, monto_pension: 450, mes_primera_pension: 3, mes_ultima_pension: 12 };

  function crear(niveles$: any, planes: any[] = [PLAN]) {
    TestBed.configureTestingModule({
      imports: [GenerarCobros],
      providers: [
        { provide: MatDialogRef, useValue: { close: () => {} } },
        { provide: PagoService, useValue: {} },
        { provide: PeriodoService, useValue: { obtenerPlanCostos: () => of(planes) } },
        { provide: AcademicoService, useValue: {
          getNiveles: () => niveles$, getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getGrados: () => of([]), getSecciones: () => of([]), periodoActual: () => ({ id: 1 }),
        } },
      ],
    });
    return TestBed.createComponent(GenerarCobros);
  }

  // Regresión: "ASSERTION ERROR: Should be run in update mode" al abrir el modal, porque
  // cargarCatalogo() (llamado desde el constructor) forzaba detectChanges() antes de existir la vista.
  it('se abre sin error aunque cargue el catálogo desde el constructor', () => {
    const catalogo = new Subject<any[]>();
    const fixture = crear(catalogo);
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(fixture.componentInstance.cargandoCatalogo).toBe(true);

    catalogo.next([{ id: 1, nombre: 'Primaria' }]);
    catalogo.complete();
    expect(fixture.componentInstance.cargandoCatalogo).toBe(false);
    expect(fixture.componentInstance.datosListos).toBe(true);
  });

  it('si el catálogo falla, bloquea el botón y permite reintentar', () => {
    // jsdom no trae matchMedia y SweetAlert (el aviso de error) lo usa.
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    const fixture = crear(throwError(() => ({ status: 500 })));
    fixture.detectChanges();
    expect(fixture.componentInstance.datosListos).toBe(false);
    expect(fixture.componentInstance.errorCatalogo).not.toBe('');
  });

  describe('monto sugerido por el plan de costos', () => {
    function listo(planes?: any[]) {
      const fixture = crear(of([{ id: 1, nombre: 'Primaria' }]), planes);
      fixture.detectChanges();
      return fixture.componentInstance;
    }

    it('llena la matrícula y la pensión del nivel elegido', () => {
      const c = listo();
      c.form.patchValue({ nivel: 1, tipo: 'MATRICULA' });
      expect(c.form.value.monto).toBe(300);
      c.form.patchValue({ tipo: 'PENSION', mes: '2026-05' });
      expect(c.form.value.monto).toBe(450);
      expect(c.avisoFueraDePlan).toBe(false);
    });

    it('no pisa un monto escrito a mano', () => {
      const c = listo();
      c.form.patchValue({ nivel: 1, tipo: 'MATRICULA' });
      c.form.controls.monto.setValue(280);
      c.form.patchValue({ tipo: 'PENSION' });
      expect(c.form.value.monto).toBe(280);
    });

    it('avisa si el mes de la pensión está fuera del plan', () => {
      const c = listo();
      c.form.patchValue({ nivel: 1, tipo: 'PENSION', mes: '2026-01' });
      expect(c.avisoFueraDePlan).toBe(true);
      expect(c.avisoPlan).toContain('Enero');
    });

    it('sin plan para el nivel, pide ingresar el monto', () => {
      const c = listo([]);
      c.form.patchValue({ nivel: 1, tipo: 'MATRICULA' });
      expect(c.form.value.monto).toBeNull();
      expect(c.avisoPlan).toContain('no tiene plan de costos');
    });
  });
});

describe('GenerarCobros: concepto y mes de la pensión', () => {
  function crear(generarGrupo: any) {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    TestBed.configureTestingModule({
      imports: [GenerarCobros],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: PagoService, useValue: { generarGrupo } },
        { provide: PeriodoService, useValue: { obtenerPlanCostos: () => of([]) } },
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([{ id: 1, nombre: 'Primaria' }]), getPeriodos: () => of([{ id: 1, nombre: 'Año Escolar 2026' }]),
          getGrados: () => of([{ id: 2, nombre: '2°', id_level: 1 }]), getSecciones: () => of([{ id: 4, nombre: 'A', id_grado: 2 }]),
          periodoActual: () => ({ id: 1 }),
        } },
      ],
    });
    const fixture = TestBed.createComponent(GenerarCobros);
    fixture.detectChanges();
    const c = fixture.componentInstance;
    c.form.patchValue({ nivel: 1 });
    c.form.patchValue({ grado: 2 });
    c.form.patchValue({ seccion: 4 });
    return c;
  }

  it('«Otro» exige concepto y lo envía', () => {
    const generarGrupo = vi.fn(() => of({ data: { cobros_creados: 1 } }));
    const c = crear(generarGrupo);
    c.form.patchValue({ tipo: 'OTRO', monto: 35 });
    c.generar();
    expect(generarGrupo).not.toHaveBeenCalled();
    expect(c.errorMensaje).toContain('concepto');
    c.form.patchValue({ descripcion: ' Paseo a Paracas ' });
    c.generar();
    expect(generarGrupo).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ tipo: 'OTRO', descripcion: 'Paseo a Paracas' }));
  });

  it('pensión: el vencimiento sigue al mes y el concepto se arma solo', () => {
    const generarGrupo = vi.fn(() => of({ data: { cobros_creados: 1 } }));
    const c = crear(generarGrupo);
    c.form.patchValue({ tipo: 'PENSION', monto: 400 });
    c.form.patchValue({ mes: '2026-03' });
    expect(c.form.value.fecha).toBe('2026-03-05');
    expect(c.conceptoPorDefecto).toBe('Pensión de marzo 2026');
    c.generar();
    expect(generarGrupo).toHaveBeenCalledWith(expect.anything(),
      expect.objectContaining({ fecha_pago: '2026-03-05', descripcion: 'Pensión de marzo 2026' }));
  });

  it('pensión con vencimiento fuera del mes elegido no se genera', () => {
    const generarGrupo = vi.fn();
    const c = crear(generarGrupo);
    c.form.patchValue({ tipo: 'PENSION', monto: 400, mes: '2026-03' });
    c.form.patchValue({ fecha: '2026-10-05' });
    c.generar();
    expect(generarGrupo).not.toHaveBeenCalled();
    expect(c.errorMensaje).toContain('dentro del mes');
  });
});
