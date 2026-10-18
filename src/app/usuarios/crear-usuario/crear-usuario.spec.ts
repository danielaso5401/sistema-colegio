import { ChangeDetectorRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';

import { CrearUsuario } from './crear-usuario';
import { UsuariosService } from '../../services/usuarios';
import { PermisoService } from '../../services/permiso';
import { AuthService } from '../../services/auth';
import { ProfesoresService } from '../../services/profesores';
import { Profesor } from '../../models/profesor.model';

const profesor = (extra: Partial<Profesor>): Profesor => ({
  id_docente: 1, nombres: 'Daniel', apellidos: 'Huaita Cárdenas', especialidad: 'Matemática',
  organization_id: 1, status: 'ACTIVO', dni: '12345678', telefono: '', fecha_nacimiento: '',
  email: 'Daniel.Huaita@colegio.pe', ...extra,
});

describe('CrearUsuario: crear un docente desde la ficha del profesor', () => {
  let componente: CrearUsuario;
  const daniel = profesor({ id_docente: 1 });
  const ana = profesor({ id_docente: 2, nombres: 'Ana', apellidos: 'Pérez', email: 'ana@colegio.pe' });
  const luis = profesor({ id_docente: 3, nombres: 'Luis', apellidos: 'Rojas', email: 'luis@colegio.pe', status: 'INACTIVO' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: ChangeDetectorRef, useValue: { detectChanges: () => {}, markForCheck: () => {} } },
        { provide: UsuariosService, useValue: {} },
        { provide: PermisoService, useValue: {} },
        { provide: AuthService, useValue: { getUser: () => ({ id_organization: 1 }) } },
        { provide: ProfesoresService, useValue: { getProfesores: () => of([daniel, ana, luis]) } },
      ],
    });
    componente = TestBed.runInInjectionContext(() => new CrearUsuario(
      TestBed.inject(FormBuilder), TestBed.inject(UsuariosService), TestBed.inject(PermisoService),
      TestBed.inject(AuthService), TestBed.inject(ProfesoresService),
    ));
    componente.usuariosExistentes = [
      { id_user: 9, username: 'dhuaita', email: 'x@colegio.pe', role: 'USER', status: 'ACTIVO' } as any,
      { id_user: 10, username: 'aperez', email: 'ana@colegio.pe', role: 'DOCENTE', status: 'ACTIVO', id_docente: 2 } as any,
    ];
    componente.seleccionarRol('DOCENTE');
  });

  it('llena nombres, correo, usuario y contraseña al elegir al profesor', () => {
    componente.seleccionarProfesor(daniel);
    const v = componente.form.value;

    expect(v.id_docente).toBe(1);
    expect(v.first_name).toBe('Daniel');
    expect(v.last_name).toBe('Huaita Cárdenas');
    expect(v.email).toBe('daniel.huaita@colegio.pe');
    expect(v.username).toBe('dhuaita2'); // "dhuaita" ya existe
    expect(v.password.length).toBeGreaterThanOrEqual(8);
    expect(componente.mostrarPassword).toBe(true);
  });

  it('no pisa lo que el administrador escribió a mano', () => {
    componente.form.patchValue({ username: 'daniel.docente' });
    componente.seleccionarProfesor(daniel);
    expect(componente.form.value.username).toBe('daniel.docente');
  });

  it('no permite elegir un profesor que ya tiene usuario', () => {
    expect(componente.usuarioDeProfesor(ana)?.username).toBe('aperez');
    componente.seleccionarProfesor(ana);
    expect(componente.form.value.id_docente).toBeNull();
  });

  it('una cuenta anterior DESACTIVADA no impide crearle otra al profesor', () => {
    componente.usuariosExistentes = [
      { id_user: 11, username: 'dhuaita', email: 'daniel.huaita@colegio.pe', role: 'DOCENTE', status: 'INACTIVO', id_docente: 1 } as any,
    ];
    expect(componente.usuarioDeProfesor(daniel)).toBeUndefined();
    expect(componente.cuentaDesactivadaDeProfesor(daniel)?.username).toBe('dhuaita');

    componente.seleccionarProfesor(daniel);
    expect(componente.form.value.id_docente).toBe(1);
    expect(componente.form.value.username).toBe('dhuaita2'); // el username sí es único para siempre
  });

  it('no lista ni deja elegir profesores inactivos', () => {
    expect(componente.profesoresFiltrados.map(p => p.id_docente)).toEqual([1, 2]);
    componente.busquedaProfesor = 'luis';
    expect(componente.profesoresFiltrados).toEqual([]);
    componente.seleccionarProfesor(luis);
    expect(componente.form.value.id_docente).toBeNull();
  });

  it('al cambiar a otro rol se quita el profesor vinculado', () => {
    componente.seleccionarProfesor(daniel);
    componente.seleccionarRol('AUXILIAR');
    expect(componente.form.value.id_docente).toBeNull();
  });
});
