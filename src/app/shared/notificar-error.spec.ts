import { FormControl, FormGroup, Validators } from '@angular/forms';

import {
  errorBaseDatos, erroresDeCampo, marcarErroresDelServidor, mensajeErrorHttp, traducirErrorDrf, tituloErrorBaseDatos
} from './notificar-error';

describe('notificar-error', () => {
  // Respuesta real de POST /api/security/users/ con un correo ya registrado (DRF por defecto).
  const correoRepetido = { status: 400, error: { email: ['user with this email already exists.'] } };

  it('lee los errores de DRF con los campos en la raíz y los traduce', () => {
    expect(erroresDeCampo(correoRepetido)).toEqual({ email: 'Ya existe un usuario con ese correo.' });
    expect(mensajeErrorHttp(correoRepetido, 'Error')).toBe('Correo: Ya existe un usuario con ese correo.');
  });

  it('lee el formato envuelto del backend ({ errors: {...} })', () => {
    const err = { status: 400, error: { success: false, message: 'Datos inválidos', errors: { dni: ['This field is required.'] } } };
    expect(mensajeErrorHttp(err, 'Error')).toBe('DNI: Este campo es obligatorio.');
  });

  it('lee errores anidados (p. ej. apoderados)', () => {
    const err = { status: 400, error: { apoderados: [{}, { dni: ['Ensure this field has no more than 8 characters.'] }] } };
    expect(mensajeErrorHttp(err, 'Error')).toBe('Debe tener como máximo 8 caracteres.');
  });

  it('usa message / detail / error y, si no hay nada, el texto por defecto', () => {
    expect(mensajeErrorHttp({ status: 400, error: { success: false, message: 'Período cerrado' } }, 'X')).toBe('Período cerrado');
    expect(mensajeErrorHttp({ status: 403, error: { detail: 'Sin permiso' } }, 'X')).toBe('Sin permiso');
    expect(mensajeErrorHttp({ status: 500, error: { error: 'Fallo interno' } }, 'X')).toBe('Fallo interno');
    expect(mensajeErrorHttp({ status: 400, error: null }, 'X')).toBe('X');
    expect(mensajeErrorHttp({ status: 0 }, 'X')).toContain('No se pudo conectar');
  });

  it('deja tal cual los mensajes que ya vienen en español', () => {
    expect(traducirErrorDrf('Ese profesor ya está vinculado al usuario jdoe.')).toBe('Ese profesor ya está vinculado al usuario jdoe.');
  });

  it('marca el campo rechazado en el formulario y se limpia al editarlo', () => {
    const form = new FormGroup({ email: new FormControl('huaitadaniel@gmail.com', [Validators.required, Validators.email]) });
    expect(marcarErroresDelServidor(form, correoRepetido)).toEqual(['email']);
    expect(form.get('email')?.errors?.['servidor']).toBe('Ya existe un usuario con ese correo.');
    form.get('email')?.setValue('otro@gmail.com');
    expect(form.get('email')?.errors).toBeNull();
  });
});

describe('errores de base de datos (config/errores_bd.py del backend)', () => {
  const sinConexion = {
    status: 503,
    error: {
      success: false, codigo: 'BD_SIN_CONEXION', reintentable: true, data: null,
      message: 'No se pudo conectar con la base de datos. Puede que el servidor de datos esté apagado o reiniciándose.',
      detalle_tecnico: "OperationalError: (2003, \"Can't connect to MySQL server\")"
    }
  };

  it('usa el mensaje amigable del backend y no lo confunde con errores de campo', () => {
    expect(erroresDeCampo(sinConexion)).toEqual({});
    expect(mensajeErrorHttp(sinConexion, 'No se pudieron cargar los cursos.')).toContain('No se pudo conectar con la base de datos');
  });

  it('identifica el código, el título y si se puede reintentar', () => {
    expect(errorBaseDatos(sinConexion)).toEqual(expect.objectContaining({ codigo: 'BD_SIN_CONEXION', reintentable: true }));
    expect(tituloErrorBaseDatos(sinConexion)).toBe('Sin conexión con la base de datos');
    expect(tituloErrorBaseDatos({ status: 409, error: { codigo: 'BD_REGISTRO_EN_USO', message: 'x' } })).toBe('El registro está en uso');
    expect(tituloErrorBaseDatos({ status: 400, error: { message: 'otra cosa' } })).toBeNull();
  });

  it('da un mensaje entendible a un 500 sin cuerpo', () => {
    expect(mensajeErrorHttp({ status: 500, error: null }, 'No se pudo guardar.')).toContain('avisa al administrador');
  });
});
