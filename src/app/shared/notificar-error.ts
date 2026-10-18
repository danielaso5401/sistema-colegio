import { AbstractControl } from '@angular/forms';
import Swal from 'sweetalert2';

/** Claves de la respuesta del backend que no son campos del formulario. */
const CLAVES_NO_CAMPO = new Set(['success', 'message', 'detail', 'error', 'data', 'errors', 'status', 'code',
  'codigo', 'reintentable', 'detalle_tecnico']);

/** Nombre legible de los campos que puede devolver el backend en un error de validación. */
const ETIQUETAS_CAMPO: Record<string, string> = {
  email: 'Correo', username: 'Usuario', password: 'Contraseña', first_name: 'Nombres', last_name: 'Apellidos',
  nombres: 'Nombres', apellidos: 'Apellidos', nombre: 'Nombre', codigo: 'Código', dni: 'DNI', telefono: 'Teléfono',
  direccion: 'Dirección', fecha_nacimiento: 'Fecha de nacimiento', role: 'Rol', status: 'Estado', estado: 'Estado',
  id_docente: 'Profesor vinculado', capacidad: 'Capacidad', horas: 'Horas', anio: 'Año', fecha_inicio: 'Fecha de inicio',
  fecha_fin: 'Fecha de fin', hora_inicio: 'Hora de inicio', hora_fin: 'Hora de fin', monto: 'Monto', ruc: 'RUC',
};

/** Entidades (en inglés, como las nombra Django) para traducir "X with this Y already exists." */
const ENTIDADES: Record<string, string> = {
  user: 'un usuario', student: 'un estudiante', teacher: 'un profesor', course: 'un curso', grade: 'un grado',
  section: 'una sección', organization: 'una organización', classroom: 'un aula',
};

/** Traduce los mensajes de validación estándar de Django REST Framework; el resto se deja igual. */
export function traducirErrorDrf(mensaje: string, campo?: string): string {
  const texto = String(mensaje ?? '').trim();
  const etiqueta = (campo && ETIQUETAS_CAMPO[campo]?.toLowerCase()) || 'ese valor';
  let m = texto.match(/^(.+?) with this (.+?) already exists\.?$/i);
  if (m) {
    const entidad = ENTIDADES[m[1].toLowerCase().replace(/\s+/g, '')] ?? 'un registro';
    return `Ya existe ${entidad} con ${etiqueta === 'ese valor' ? 'ese valor' : 'ese ' + etiqueta}.`;
  }
  if (/^This field is required\.?$/i.test(texto)) return 'Este campo es obligatorio.';
  if (/^This field may not be blank\.?$/i.test(texto)) return 'Este campo no puede quedar vacío.';
  if (/^This field may not be null\.?$/i.test(texto)) return 'Este campo es obligatorio.';
  if (/^Enter a valid email address\.?$/i.test(texto)) return 'Ingresa un correo válido.';
  if (/^A valid integer is required\.?$/i.test(texto)) return 'Ingresa un número entero válido.';
  if (/^A valid number is required\.?$/i.test(texto)) return 'Ingresa un número válido.';
  if ((m = texto.match(/^Ensure this field has at least (\d+) characters\.?$/i))) return `Debe tener al menos ${m[1]} caracteres.`;
  if ((m = texto.match(/^Ensure this field has no more than (\d+) characters\.?$/i))) return `Debe tener como máximo ${m[1]} caracteres.`;
  if ((m = texto.match(/^Ensure this value is greater than or equal to (.+?)\.?$/i))) return `Debe ser mayor o igual a ${m[1]}.`;
  if ((m = texto.match(/^Ensure this value is less than or equal to (.+?)\.?$/i))) return `Debe ser menor o igual a ${m[1]}.`;
  if ((m = texto.match(/^"(.*)" is not a valid choice\.?$/i))) return `"${m[1]}" no es una opción válida.`;
  if (/^Invalid pk "(.*)" - object does not exist\.?$/i.test(texto)) return 'El registro seleccionado no existe.';
  if (/^Date has wrong format/i.test(texto)) return 'La fecha no tiene un formato válido.';
  if (/^The fields (.+) must make a unique set\.?$/i.test(texto)) return 'Ya existe un registro con esos mismos datos.';
  return texto;
}

/** Primer texto de un valor de error de DRF, que puede venir anidado ({ apoderados: [{ dni: ['...'] }] }). */
function primerTexto(valor: unknown): string {
  if (typeof valor === 'string') return valor;
  if (Array.isArray(valor)) {
    for (const v of valor) { const t = primerTexto(v); if (t) return t; }
    return '';
  }
  if (valor && typeof valor === 'object') {
    for (const v of Object.values(valor)) { const t = primerTexto(v); if (t) return t; }
  }
  return '';
}

/**
 * Errores de validación por campo, ya traducidos: { email: 'Ya existe un usuario con ese correo.' }.
 * Acepta el formato envuelto del backend ({ errors: {...} }) y el de DRF por defecto, con los
 * campos en la raíz ({ email: ['user with this email already exists.'] }).
 */
export function erroresDeCampo(err: any): Record<string, string> {
  const cuerpo = err?.error;
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return {};
  const origen = cuerpo.errors && typeof cuerpo.errors === 'object' ? cuerpo.errors : cuerpo;
  const resultado: Record<string, string> = {};
  for (const [campo, valor] of Object.entries(origen)) {
    if (origen === cuerpo && CLAVES_NO_CAMPO.has(campo)) continue;
    const texto = primerTexto(valor);
    if (texto) resultado[campo] = traducirErrorDrf(texto, campo);
  }
  return resultado;
}

/**
 * Error de base de datos identificado por el backend (config/errores_bd.py): trae `codigo`
 * (BD_SIN_CONEXION, BD_DUPLICADO, ...) y un `message` ya pensado para cualquier usuario.
 */
export interface ErrorBaseDatos {
  codigo: string;
  mensaje: string;
  reintentable: boolean;
}

export function errorBaseDatos(err: any): ErrorBaseDatos | null {
  const cuerpo = err?.error;
  const codigo = cuerpo?.codigo;
  if (typeof codigo !== 'string' || !codigo.startsWith('BD_')) return null;
  return { codigo, mensaje: String(cuerpo.message ?? ''), reintentable: !!cuerpo.reintentable };
}

/** Título que explica qué pasó con la base de datos (null si el error no es de la BD). */
export function tituloErrorBaseDatos(err: any): string | null {
  switch (errorBaseDatos(err)?.codigo) {
    case undefined: return null;
    case 'BD_SIN_CONEXION': return 'Sin conexión con la base de datos';
    case 'BD_ACCESO_DENEGADO':
    case 'BD_NO_EXISTE': return 'Base de datos mal configurada';
    case 'BD_SATURADA':
    case 'BD_OCUPADA': return 'Base de datos ocupada';
    case 'BD_ESTRUCTURA': return 'Base de datos desactualizada';
    case 'BD_DUPLICADO': return 'Datos repetidos';
    case 'BD_REGISTRO_EN_USO': return 'El registro está en uso';
    case 'BD_REFERENCIA_INVALIDA': return 'Un dato seleccionado ya no existe';
    case 'BD_DATO_INVALIDO': return 'Datos no válidos';
    default: return 'Problema con la base de datos';
  }
}

/** Fallas temporales o de infraestructura (no culpa del usuario): se muestran como advertencia. */
function esFallaDeServicio(err: any): boolean {
  return err?.status === 0 || err?.status === 503 || errorBaseDatos(err)?.codigo === 'BD_ESTRUCTURA';
}

/** Texto legible de un error HTTP: primer error de validación, `message` del backend o el texto por defecto. */
export function mensajeErrorHttp(err: any, porDefecto: string): string {
  if (err?.status === 0) return 'No se pudo conectar con el servidor. Verifica tu conexión a internet o intenta nuevamente en unos minutos.';
  const bd = errorBaseDatos(err);
  if (bd?.mensaje) return bd.mensaje;
  const campos = erroresDeCampo(err);
  const [campo, texto] = Object.entries(campos)[0] ?? [];
  if (campo && texto) {
    const etiqueta = ETIQUETAS_CAMPO[campo];
    return etiqueta && campo !== 'non_field_errors' ? `${etiqueta}: ${texto}` : texto;
  }
  const cuerpo = err?.error;
  const mensaje = cuerpo?.message || cuerpo?.detail || (typeof cuerpo?.error === 'string' ? cuerpo.error : '');
  if (mensaje) return traducirErrorDrf(mensaje);
  if (err?.status === 503) return 'El servicio no está disponible en este momento. Intenta nuevamente en unos minutos.';
  if (err?.status >= 500) return `${porDefecto} El servidor tuvo un problema inesperado; si continúa, avisa al administrador del sistema.`;
  return porDefecto;
}

/**
 * Marca en el formulario los campos que el backend rechazó (error `servidor` con el mensaje ya
 * traducido) para mostrarlos debajo de cada campo. Se limpian solos cuando el usuario edita el
 * campo, porque Angular vuelve a correr sus validadores. Devuelve los campos marcados.
 */
export function marcarErroresDelServidor(form: { get(nombre: string): AbstractControl | null }, err: any): string[] {
  const marcados: string[] = [];
  for (const [campo, mensaje] of Object.entries(erroresDeCampo(err))) {
    const control = form.get(campo);
    if (!control) continue;
    control.setErrors({ ...(control.errors ?? {}), servidor: mensaje });
    control.markAsTouched();
    marcados.push(campo);
  }
  return marcados;
}

/**
 * Notifica que falló una acción (crear / editar / eliminar...) con el motivo que devolvió el
 * backend. El 401 no se notifica: el errorInterceptor ya muestra "Sesión expirada" y otro
 * Swal lo reemplazaría.
 */
export function notificarErrorAccion(err: any, titulo: string, porDefecto = 'Intenta nuevamente.'): void {
  console.error(titulo, err);
  if (err?.status === 401) return;
  Swal.fire({
    icon: esFallaDeServicio(err) ? 'warning' : 'error',
    title: tituloErrorBaseDatos(err) ?? titulo,
    text: mensajeErrorHttp(err, porDefecto)
  });
}

/**
 * Notifica (toast, sin bloquear la pantalla) que falló la carga de datos de una grilla y
 * devuelve el mensaje para mostrarlo también dentro de la grilla (ver EstadoGrilla).
 * El 401 no se notifica: el errorInterceptor ya avisa de la sesión expirada.
 */
export function notificarErrorCarga(err: any, porDefecto: string): string {
  const mensaje = mensajeErrorHttp(err, porDefecto);
  console.error(porDefecto, err);
  if (err?.status !== 401) {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: esFallaDeServicio(err) ? 'warning' : 'error',
      title: tituloErrorBaseDatos(err) ?? porDefecto,
      text: mensaje !== porDefecto ? mensaje : undefined,
      showConfirmButton: false,
      timer: errorBaseDatos(err) ? 9000 : 5000,
      timerProgressBar: true
    });
  }
  return mensaje;
}
