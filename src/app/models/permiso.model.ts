export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ModuloCatalogo {
  modulo: string;
  nombre: string;
}

export interface PermisoModulo {
  modulo: string;
  puede_ver: boolean;
  puede_crear: boolean;
  puede_editar: boolean;
  puede_eliminar: boolean;
}

export interface RolCatalogo {
  rol: string;
  nombre: string;
  acceso_completo_permitido: boolean;   // false: DOCENTE/AUXILIAR siempre con permisos por módulo
  permisos_predeterminados: PermisoModulo[];
}

export interface PermisosUsuario {
  sin_restricciones: boolean;
  permisos: PermisoModulo[];
}

export interface MisPermisos {
  role: string | null;
  id_docente: number | null;       // profesor vinculado (solo DOCENTE)
  sin_restricciones: boolean;
  modulos_bloqueados: string[];    // vetados aunque esté sin restricciones (pagos para no-ADMIN)
  modulos_permitidos: string[];
  permisos: PermisoModulo[];
}
