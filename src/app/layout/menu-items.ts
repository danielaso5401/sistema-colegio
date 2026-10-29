/** Opciones del menú lateral (y accesos rápidos de la página de inicio). `id` es la clave del
 * módulo en los permisos (security.modulos); "inicio" siempre se muestra. */
export interface ItemMenu {
  id: string;
  label: string;
  icon: string;
  route: string;
  descripcion: string;
}

export const MENU_ITEMS: ItemMenu[] = [
  { id: 'inicio', label: 'Inicio', icon: 'home', route: '/app/dashboard', descripcion: 'Pantalla principal' },
  { id: 'estudiantes', label: 'Estudiantes', icon: 'school', route: '/app/estudiantes', descripcion: 'Fichas y matrículas de los alumnos' },
  { id: 'profesores', label: 'Profesores', icon: 'groups', route: '/app/profesores', descripcion: 'Docentes y sus asignaciones' },
  { id: 'periodos', label: 'Períodos Académicos', icon: 'event', route: '/app/periodos', descripcion: 'Años escolares y sus fechas' },
  { id: 'gradosSecciones', label: 'Grados y Secciones', icon: 'layers', route: '/app/grados-secciones', descripcion: 'Estructura académica y tutores' },
  { id: 'cursos', label: 'Cursos', icon: 'menu_book', route: '/app/cursos', descripcion: 'Áreas y cursos del plan de estudios' },
  { id: 'horarios', label: 'Horarios', icon: 'schedule', route: '/app/horarios', descripcion: 'Horario semanal de clases' },
  { id: 'asistencia', label: 'Asistencia', icon: 'fact_check', route: '/app/asistencia', descripcion: 'Registro diario de asistencia' },
  { id: 'notas', label: 'Notas', icon: 'grade', route: '/app/notas', descripcion: 'Registro y consulta de notas' },
  { id: 'pagos', label: 'Pagos', icon: 'payments', route: '/app/pagos', descripcion: 'Pensiones y cobros' },
  { id: 'carnets', label: 'Carnets', icon: 'badge', route: '/app/carnets', descripcion: 'Imprimir carnets por grado y sección' },
  { id: 'reportes', label: 'Reportes', icon: 'bar_chart', route: '/app/reportes', descripcion: 'Reportes y exportación a Excel' },
  { id: 'mensajes', label: 'Mensajes', icon: 'mail', route: '/app/mensajes', descripcion: 'Correos a apoderados' },
  { id: 'configuracion', label: 'Configuración', icon: 'settings', route: '/app/configuracion', descripcion: 'Institución y parámetros' },
  { id: 'usuarios', label: 'Usuarios', icon: 'people', route: '/app/usuarios', descripcion: 'Cuentas y permisos de acceso' },
  { id: 'solicitudes', label: 'Solicitudes', icon: 'approval', route: '/app/solicitudes', descripcion: 'Aprobar reaperturas de actas y descuentos' },
];
