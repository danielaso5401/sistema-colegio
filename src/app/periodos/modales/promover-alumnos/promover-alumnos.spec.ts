import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { PromoverAlumnos, TAMANO_LOTE } from './promover-alumnos';
import { PeriodoService } from '../../../services/periodo';

const P2026 = { id_periodo: 1, anio: 2026, descripcion: 'Año 2026', fecha_inicio: '2026-03-01', fecha_fin: '2026-12-20', status: 'ACTIVO' };
const P2027 = { id_periodo: 2, anio: 2027, descripcion: 'Año 2027', fecha_inicio: '2027-03-01', fecha_fin: '2027-12-20', status: 'ACTIVO' };

function fila(id: number, situacion: string, extra: any = {}) {
  return { id_estudiante: id, codigo: `A${id}`, nombre: `Alumno ${id}`, id_matricula_origen: id, id_grado_origen: 1,
           grado_origen: '1°', seccion_origen: 'B', situacion, id_grado_destino: 2, grado_destino: '2° Primaria',
           id_seccion_destino: 5, seccion_destino: 'B', motivo: null, ...extra };
}

const SIN_DESTINO = { id_grado_destino: null, grado_destino: null, id_seccion_destino: null, seccion_destino: null };

function vista(alumnos: any[]) {
  return { origen: { id_periodo: 1, anio: 2026, descripcion: 'Año 2026' },
           destino: { id_periodo: 2, anio: 2027, descripcion: 'Año 2027' }, resumen: {}, alumnos };
}

const PEQUENA = vista([
  fila(1, 'PROMOVIDO'), fila(2, 'PROMOVIDO'),
  fila(3, 'EGRESA', { grado_origen: '5°', ...SIN_DESTINO }),
  fila(4, 'SIN_GRADO', { grado_origen: '6°', seccion_origen: 'A', ...SIN_DESTINO, motivo: 'Falta crear 1° de Secundaria.' }),
  fila(6, 'SIN_GRADO', { grado_origen: '6°', seccion_origen: 'A', ...SIN_DESTINO, motivo: 'Falta crear 1° de Secundaria.' }),
  fila(5, 'YA_MATRICULADO'),
]);

/** 1.500 alumnos repartidos en 30 grupos (grado y sección) de 50. */
const GRANDE = vista(Array.from({ length: 1500 }, (_, i) =>
  fila(i + 1, 'PROMOVIDO', { grado_origen: `${(i % 6) + 1}°`, seccion_origen: 'ABCDE'[Math.floor(i / 6) % 5] })));

describe('PromoverAlumnos', () => {
  let servicio: any;
  let cerrar: ReturnType<typeof vi.fn>;

  function crear(datos = PEQUENA, promover: any = null) {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    cerrar = vi.fn();
    servicio = {
      vistaPreviaPromocion: vi.fn(() => of(structuredClone(datos))),
      promover: promover ?? vi.fn((_: number, p: any) => of({
        origen: datos.origen, destino: datos.destino, matriculados: p.alumnos.length, promovidos: 0, repiten: 0, egresan: 0,
        cobros_generados: p.alumnos.length * 11, sin_plan_de_costos: 0, no_matriculados: [] })),
    };
    TestBed.configureTestingModule({
      imports: [PromoverAlumnos],
      providers: [
        { provide: MatDialogRef, useValue: { close: cerrar } },
        { provide: MAT_DIALOG_DATA, useValue: { periodo: P2027, periodos: [P2027, P2026] } },
        { provide: PeriodoService, useValue: servicio },
      ],
    });
    const fixture = TestBed.createComponent(PromoverAlumnos);
    fixture.detectChanges();
    return fixture;
  }

  it('resume, agrupa por grado y sección y junta los problemas por motivo', () => {
    const fixture = crear();
    const c = fixture.componentInstance;
    expect(servicio.vistaPreviaPromocion).toHaveBeenCalledWith(2, null);
    expect(c.aMatricular).toBe(2);
    expect(c.conteo).toEqual(expect.objectContaining({ PROMOVIDO: 2, EGRESA: 1, SIN_GRADO: 2, YA_MATRICULADO: 1 }));
    expect(c.problemas).toEqual([{ motivo: 'Falta crear 1° de Secundaria.', cantidad: 2 }]);
    expect(c.grupos.map(g => g.titulo)).toEqual(['1° "B"', '5° "B"', '6° "A"']);
    expect(fixture.nativeElement.querySelector('.problemas')?.textContent).toContain('2 alumnos');
  });

  it('acciones por grupo y por selección', () => {
    const c = crear().componentInstance;
    const seisA = c.grupos.find(g => g.titulo === '6° "A"')!;
    c.decidirGrupo(seisA, 'REPITE');
    expect(c.conteo.REPITE).toBe(2);
    expect(c.problemas).toEqual([]);
    expect(c.aMatricular).toBe(4);

    c.alternarSeleccion(c.filas[0]);
    c.alternarSeleccion(c.filas[1]);
    c.decidirSeleccion('NO_CONTINUA');
    expect(c.conteo.NO_CONTINUA).toBe(2);
    expect(c.seleccion.size).toBe(0);
    c.decidirGrupo(c.grupos.find(g => g.titulo === '1° "B"')!, 'PASA'); // vuelve a lo propuesto
    expect(c.conteo.PROMOVIDO).toBe(2);
  });

  it('filtros: por problema, por grupo y búsqueda', () => {
    const c = crear().componentInstance;
    c.verProblema('Falta crear 1° de Secundaria.');
    expect(c.grupos.flatMap(g => g.filas).map(f => f.id_estudiante)).toEqual([4, 6]);
    c.limpiarFiltros();
    c.busqueda = 'Alumno 2';
    c.aplicarFiltros();
    expect(c.grupos.flatMap(g => g.filas).map(f => f.id_estudiante)).toEqual([2]);
  });

  it('con 1.500 alumnos los grupos empiezan cerrados (pocas filas en pantalla) y matricula en lotes', async () => {
    const fixture = crear(GRANDE);
    const c = fixture.componentInstance;
    expect(c.grupos.length).toBe(30);
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(0);
    c.alternarGrupo(c.grupos[0]);
    fixture.componentRef.changeDetectorRef.markForCheck(); // como el clic en la cabecera del grupo
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(50);

    vi.spyOn(Swal, 'fire').mockResolvedValue({ isConfirmed: true } as any);
    c.promover();
    await Promise.resolve();
    expect(servicio.promover).toHaveBeenCalledTimes(1500 / TAMANO_LOTE);
    expect(servicio.promover.mock.calls.every((llamada: any[]) => llamada[1].alumnos.length <= TAMANO_LOTE)).toBe(true);
    expect(cerrar).toHaveBeenCalledWith(expect.objectContaining({ matriculados: 1500, cobros_generados: 16500 }));
  });

  it('si un lote falla, lo hecho queda, avisa cuántos se matricularon y vuelve a cargar', async () => {
    let llamadas = 0;
    const promover = vi.fn((_: number, p: any) => ++llamadas === 3
      ? throwError(() => ({ status: 500, error: { message: 'Se cortó la conexión.' } }))
      : of({ matriculados: p.alumnos.length, cobros_generados: 0, sin_plan_de_costos: 0 }));
    const fixture = crear(GRANDE, promover);
    const c = fixture.componentInstance;
    const swal = vi.spyOn(Swal, 'fire').mockResolvedValue({ isConfirmed: true } as any);
    c.promover();
    await Promise.resolve();
    expect(promover).toHaveBeenCalledTimes(3);
    expect(cerrar).not.toHaveBeenCalled();
    expect(swal.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ text: expect.stringContaining('Se matricularon 200 de 1500') }));
    expect(servicio.vistaPreviaPromocion).toHaveBeenCalledTimes(2);
  });

  it('si la vista previa falla lo muestra y permite reintentar', () => {
    window.matchMedia ??= (() => ({ matches: false })) as any;
    TestBed.configureTestingModule({
      imports: [PromoverAlumnos],
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MAT_DIALOG_DATA, useValue: { periodo: P2027, periodos: [P2027] } },
        { provide: PeriodoService, useValue: { vistaPreviaPromocion: () => throwError(() => ({ status: 400, error: { errors: { desde: 'No hay un período anterior.' } } })) } },
      ],
    });
    const fixture = TestBed.createComponent(PromoverAlumnos);
    fixture.detectChanges();
    expect(fixture.componentInstance.error).toBeTruthy();
  });
});
