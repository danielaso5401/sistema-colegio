import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { ListaHorarios } from './lista-horarios';
import { AcademicoService } from '../../services/academico';
import { ProfesoresService } from '../../services/profesores';
import { HorarioService } from '../../services/horario';
import { AccesoService } from '../../services/acceso';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';

describe('ListaHorarios: usuario sin el módulo Profesores (p. ej. auxiliar)', () => {
  const asignaciones = [
    { id_asignacion: 1, id_docente: 7, docente: 'Juan Rengifo', id_curso: 2, curso: 'Matemática', id_grado: 1, grado: '1°',
      id_level: 1, nivel: 'Primaria', id_seccion: 1, seccion: 'A', id_periodo: 1, periodo: '2026', status: 'ACTIVO' },
    { id_asignacion: 2, id_docente: 9, docente: 'Ana Pérez', id_curso: 3, curso: 'Comunicación', id_grado: 1, grado: '1°',
      id_level: 1, nivel: 'Primaria', id_seccion: 1, seccion: 'A', id_periodo: 1, periodo: '2026', status: 'ACTIVO' },
  ];

  function crear(): ListaHorarios {
    TestBed.configureTestingModule({
      providers: [
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([]), getPeriodos: () => of([{ id: 1, nombre: '2026' }]),
          getGrados: () => of([]), getSecciones: () => of([]), periodoActual: () => ({ id: 1 }),
        } },
        // El auxiliar no tiene el módulo Profesores: el backend responde 403.
        { provide: ProfesoresService, useValue: { getProfesores: () => throwError(() => ({ status: 403 })) } },
        { provide: HorarioService, useValue: {
          listar: () => of({ data: [] }), listarAsignaciones: () => of(asignaciones),
          listarAulas: () => of({ data: [] }), listarRecesos: () => of({ data: [] }),
        } },
        { provide: AccesoService, useValue: { cargar: () => of({}), puedeCrear: () => false } },
        { provide: AlcanceDocenteService, useValue: { cargar: () => of(AlcanceFiltros.sinRestriccion()) } },
        { provide: MatDialog, useValue: {} },
      ],
    });
    return TestBed.createComponent(ListaHorarios).componentInstance;
  }

  it('carga la pantalla y toma los nombres de los profesores de las asignaciones', () => {
    const componente = crear();
    componente.cargarDatos();
    componente.cargarCatalogo();

    expect(componente.errorCatalogo).toBe('');
    expect(componente.esDocente).toBe(false); // ve todas las vistas: sección, profesor y aula
    expect(componente.profesoresConAsignacion.map(p => p.nombres)).toEqual(['Ana Pérez', 'Juan Rengifo']);
  });
});
