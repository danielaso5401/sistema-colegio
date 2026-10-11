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

export interface PermisosUsuario {
  sin_restricciones: boolean;
  permisos: PermisoModulo[];
}

export interface MisPermisos {
  sin_restricciones: boolean;
  modulos_permitidos: string[];
  permisos: PermisoModulo[];
}
