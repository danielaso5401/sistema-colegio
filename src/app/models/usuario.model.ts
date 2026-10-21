export type RolUsuario = 'ADMIN' | 'USER' | 'DOCENTE' | 'AUXILIAR' | 'CONTABILIDAD';

// Nombres visibles de los roles (mismo catálogo que security/roles.py en el backend; los
// permisos predeterminados de cada rol se piden a /api/security/roles/).
export const ROLES_USUARIO: { valor: RolUsuario; nombre: string }[] = [
  { valor: 'ADMIN', nombre: 'Administrador' },
  { valor: 'USER', nombre: 'Usuario' },
  { valor: 'DOCENTE', nombre: 'Docente' },
  { valor: 'AUXILIAR', nombre: 'Auxiliar' },
  { valor: 'CONTABILIDAD', nombre: 'Contabilidad' },
];

export function nombreRol(rol: string | null | undefined): string {
  return ROLES_USUARIO.find(r => r.valor === rol)?.nombre ?? rol ?? '';
}

export interface Usuario {
  id_user?: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  password?: string;
  role: RolUsuario;
  id_docente?: number | null;   // profesor vinculado (solo DOCENTE): define sus cursos y alumnos
  id_organization: number;
  status: 'ACTIVO' | 'INACTIVO';
}
