import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ListaProfesores } from './lista-profesores';
import { ProfesoresService } from '../../services/profesores';
import { AcademicoService } from '../../services/academico';
import { AccesoService } from '../../services/acceso';

const profesor = (id: number, status: string) => ({ id_docente: id, nombres: `Prof${id}`, apellidos: 'X', status } as any);
const asignacion = (id_docente: number, id_level: number, id_grado: number) => ({ id_docente, id_level, id_grado } as any);

describe('ListaProfesores: filtros de nivel, grado y estado', () => {
  function crear() {
    TestBed.configureTestingModule({
      imports: [ListaProfesores],
      providers: [
        { provide: ProfesoresService, useValue: {
          getProfesores: () => of([profesor(1, 'ACTIVO'), profesor(2, 'ACTIVO'), profesor(3, 'INACTIVO')]),
          // 1 enseña en 1° Primaria; 2 en 1° Secundaria; 3 en 2° Primaria
          getProfesoresAsignaciones: () => of([asignacion(1, 2, 20), asignacion(2, 3, 30), asignacion(3, 2, 21)]),
        } },
        { provide: AcademicoService, useValue: {
          getNiveles: () => of([{ id: 3, nombre: 'Secundaria' }, { id: 2, nombre: 'Primaria' }]),
          getGrados: () => of([{ id: 30, nombre: '1°', id_level: 3 }, { id: 21, nombre: '2°', id_level: 2 }, { id: 20, nombre: '1°', id_level: 2 }]),
        } },
        { provide: AccesoService, useValue: { cargar: () => of({}), puedeCrear: () => true, puedeEditar: () => true, puedeEliminar: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(ListaProfesores);
    fixture.detectChanges();
    return fixture;
  }

  it('solo hay filtros de nivel, grado y estado (sin buscador)', () => {
    const el: HTMLElement = crear().nativeElement;
    expect(el.querySelectorAll('.filter-bar select').length).toBe(3);
    expect(el.querySelector('.filter-bar input')).toBeNull();
  });

  it('filtra por las asignaciones del profesor y el grado depende del nivel', () => {
    const c = crear().componentInstance;
    expect(c.grados.map(g => g.etiqueta)).toEqual(['1° Primaria', '2° Primaria', '1° Secundaria']);
    c.cambiarNivel(2);
    expect(c.grados.map(g => g.etiqueta)).toEqual(['1°', '2°']);
    expect(c.profesoresFiltrados.map(p => p.id_docente)).toEqual([1, 3]);
    c.filtroGrado = 20;
    c.aplicarFiltrosProfesores();
    expect(c.profesoresFiltrados.map(p => p.id_docente)).toEqual([1]);
    c.cambiarNivel(3); // el 1° de Primaria no es de Secundaria: se limpia el grado
    expect(c.filtroGrado).toBeNull();
    expect(c.profesoresFiltrados.map(p => p.id_docente)).toEqual([2]);
    c.cambiarNivel(null);
    c.filtroEstado = 'INACTIVO';
    c.aplicarFiltrosProfesores();
    expect(c.profesoresFiltrados.map(p => p.id_docente)).toEqual([3]);
  });
});
