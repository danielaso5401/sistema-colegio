import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { PermisosGrid } from './permisos-grid';
import { PermisoService } from '../../services/permiso';

const MODULOS = [
  { modulo: 'estudiantes', nombre: 'Estudiantes' },
  { modulo: 'pagos', nombre: 'Pagos' },
  { modulo: 'usuarios', nombre: 'Usuarios' },
  { modulo: 'solicitudes', nombre: 'Solicitudes' },
];
const ROLES = [
  { rol: 'USER', nombre: 'Usuario', acceso_completo_permitido: true, permisos_predeterminados: [] },
  { rol: 'CONTABILIDAD', nombre: 'Contabilidad', acceso_completo_permitido: false,
    permisos_predeterminados: [{ modulo: 'pagos', puede_ver: true, puede_crear: true, puede_editar: false, puede_eliminar: false }] },
];

describe('PermisosGrid', () => {
  function crear(role = 'USER') {
    TestBed.configureTestingModule({
      imports: [PermisosGrid],
      providers: [{ provide: PermisoService, useValue: { obtenerModulos: () => of({ data: MODULOS }), obtenerRoles: () => of(ROLES) } }],
    });
    const fixture = TestBed.createComponent(PermisosGrid);
    fixture.componentInstance.role = role;
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  const pagos = (c: PermisosGrid) => c.filas.find(f => f.modulo === 'pagos')!;

  it('muestra todos los módulos asignables, incluido Pagos (Solicitudes es solo del ADMIN)', () => {
    const c = crear();
    expect(c.filas.map(f => f.modulo)).toEqual(['estudiantes', 'pagos', 'usuarios']);
    expect(c.ayuda(pagos(c))).toContain('registrar pagos');
  });

  it('en Pagos solo se asignan Ver y Crear', () => {
    const c = crear();
    const fila = pagos(c);
    c.marcarTodoElModulo(fila);
    expect([fila.puede_ver, fila.puede_crear, fila.puede_editar, fila.puede_eliminar]).toEqual([true, true, false, false]);
    expect(c.accesoTotal(fila)).toBe(true);
    c.toggleAccion(fila, 'puede_eliminar');
    expect(fila.puede_eliminar).toBe(false);
  });

  it('las columnas completas no marcan acciones no asignables', () => {
    const c = crear();
    c.toggleColumna('puede_ver');
    c.toggleColumna('puede_editar');
    expect(c.filas.find(f => f.modulo === 'estudiantes')!.puede_editar).toBe(true);
    expect(pagos(c).puede_editar).toBe(false);
    expect(c.columnaCompleta('puede_editar')).toBe(true);
  });

  it('Contabilidad trae Pagos (ver + crear) por defecto', () => {
    const c = crear('CONTABILIDAD');
    expect(c.obtenerValor()).toEqual([{ modulo: 'pagos', puede_ver: true, puede_crear: true, puede_editar: false, puede_eliminar: false }]);
  });
});
