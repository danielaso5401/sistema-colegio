import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import Swal from 'sweetalert2';

import { ListaSolicitudes } from './lista-solicitudes';
import { SolicitudService } from '../../services/solicitud';

function solicitud(extra: any) {
  return { id_solicitud: 1, tipo: 'DESCUENTO', estado: 'PENDIENTE', motivo: 'Familia numerosa con dificultades',
           datos: { id_matricula: 5, porcentaje: '10' }, solicitado_por: 3, respuesta: null, resuelto_por: null,
           resuelto_at: null, created_at: '2026-10-20T10:00:00Z',
           detalle: { solicitante: 'Rosa Prueba', resuelto_por_nombre: null, alumno: 'Quispe, Ana', codigo: 'A1', grado_seccion: '1° "A"', porcentaje: 10 },
           ...extra };
}

describe('ListaSolicitudes', () => {
  const datos = [
    solicitud({ id_solicitud: 3 }),
    solicitud({ id_solicitud: 2, tipo: 'REABRIR_ACTA', datos: { bimestre: 'B1' },
                detalle: { solicitante: 'Juan Prueba', resuelto_por_nombre: null, curso: 'Matemática', grado_seccion: '2° "B"', bimestre: 'B1', periodo: 2026 } }),
    solicitud({ id_solicitud: 1, estado: 'RECHAZADA', respuesta: 'Ya tiene beca' }),
  ];
  let servicio: any;

  function crear() {
    window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
    servicio = {
      listar: vi.fn(() => of({ data: datos })),
      aprobar: vi.fn(() => of({ data: { ...datos[0], estado: 'APROBADA' } })),
      rechazar: vi.fn(() => of({ data: { ...datos[0], estado: 'RECHAZADA' } })),
      pendientes$: new BehaviorSubject(0),
    };
    TestBed.configureTestingModule({ imports: [ListaSolicitudes], providers: [{ provide: SolicitudService, useValue: servicio }] });
    const fixture = TestBed.createComponent(ListaSolicitudes);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('separa pendientes (las más antiguas primero) y resueltas, y actualiza el contador del menú', () => {
    const c = crear();
    expect(c.pendientes.map(s => s.id_solicitud)).toEqual([2, 3]);
    expect(c.resueltas.map(s => s.id_solicitud)).toEqual([1]);
    expect(servicio.pendientes$.value).toBe(2);
  });

  it('filtra por tipo', () => {
    const c = crear();
    c.tipo = 'REABRIR_ACTA';
    expect(c.pendientes.map(s => s.id_solicitud)).toEqual([2]);
  });

  it('describe cada tipo de solicitud', () => {
    const c = crear();
    expect(c.titulo(datos[0] as any)).toBe('Descuento de 10% en pensiones');
    expect(c.subtitulo(datos[0] as any)).toBe('Quispe, Ana · A1 · 1° "A"');
    expect(c.titulo(datos[1] as any)).toBe('Reabrir acta de Matemática');
    expect(c.subtitulo(datos[1] as any)).toBe('2° "B" · Bimestre 1 · 2026');
  });

  it('aprobar confirma y actualiza la tarjeta', async () => {
    const c = crear();
    vi.spyOn(Swal, 'fire').mockResolvedValue({ isConfirmed: true, value: 'Ok' } as any);
    c.aprobar(datos[0] as any);
    await Promise.resolve();
    expect(servicio.aprobar).toHaveBeenCalledWith(3, 'Ok');
    expect(c.solicitudes.find(s => s.id_solicitud === 3)!.estado).toBe('APROBADA');
  });
});
