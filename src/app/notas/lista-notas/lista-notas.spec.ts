import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NEVER, of } from 'rxjs';

import { ListaNotas } from './lista-notas';
import { NotaRealtimeService } from '../../services/nota-realtime';

describe('ListaNotas', () => {
  let component: ListaNotas;
  let fixture: ComponentFixture<ListaNotas>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ListaNotas],
      // Sin socket real: el servicio en vivo lee el token de localStorage, que aquí no existe.
      providers: [{ provide: NotaRealtimeService, useValue: { estado$: of('desconectado'), cambios$: NEVER } }],
    }).compileComponents();

    fixture = TestBed.createComponent(ListaNotas);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('por qué no se puede cerrar el acta', () => {
    const COMPONENTES = [
      { codigo: 'EC1', nombre: 'Evaluación continua 1', peso: 30 },
      { codigo: 'EXAMEN', nombre: 'Examen', peso: 70 },
    ];

    function armar(notas: Record<string, number | null>, configurada = true) {
      // En pantalla la sección se habilita al elegir el grado; los controles deshabilitados no salen en value.
      component.filtrosForm.get('seccion')!.enable({ emitEvent: false });
      component.filtrosForm.patchValue({ seccion: 4 } as any, { emitEvent: false });
      component.componentesActuales = COMPONENTES as any;
      component.configurada = configurada;
      component.filasForm.clear();
      component.filasForm.push((component as any).crearFilaForm({
        id_matricula: 7, id_estudiante: 9, id_seccion: 4, codigo: 'A1', nombres: 'Ana', apellidos: 'Quispe', foto: null,
        notas: Object.fromEntries(Object.entries(notas).map(([k, v]) => [k, { id_nota: v === null ? null : 1, nota: v, observacion: null }])),
      }));
    }

    it('sin pesos configurados se puede cerrar con las evaluaciones por defecto si están completas', () => {
      armar({ EC1: 12, EXAMEN: 15 }, false);
      expect(component.motivoSinCierre).toBeNull();
      expect(component.puedeCerrarActa).toBe(true);
    });

    it('sin pesos configurados, una nota parcial no basta (aunque ya haya promedio simple)', () => {
      armar({ EC1: 12, EXAMEN: null }, false);
      expect(component.promedioFila(component.filasForm.at(0))).toBe(12);
      expect(component.motivoSinCierre).toBe('Faltan notas de 1 alumno.');
    });

    it('faltan notas', () => {
      armar({ EC1: 12, EXAMEN: null });
      expect(component.motivoSinCierre).toBe('Faltan notas de 1 alumno.');
    });

    it('notas escritas pero sin guardar', () => {
      armar({ EC1: 12, EXAMEN: 15 });
      component.filasForm.markAsDirty();
      expect(component.motivoSinCierre).toBe('Guarda las notas antes de cerrar el acta.');
    });

    it('con todo configurado, completo y guardado se puede cerrar', () => {
      armar({ EC1: 12, EXAMEN: 15 });
      expect(component.motivoSinCierre).toBeNull();
      expect(component.puedeCerrarActa).toBe(true);
    });

    it('con «Todas las secciones» pide elegir una', () => {
      armar({ EC1: 12, EXAMEN: 15 });
      // Grilla ya cargada con «Todas las secciones» (sin disparar la limpieza del filtro).
      component.filtrosForm.patchValue({ seccion: component.TODAS_SECCIONES } as any, { emitEvent: false });
      expect(component.motivoSinCierre).toContain('una sola sección');
    });
  });
});
