import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { catchError, map, of } from 'rxjs';
import { AccesoService } from '../services/acceso';

// Complementa al backend (que ya rechaza cada petición con 403): esto evita que alguien
// sin permiso ni siquiera vea la pantalla de un módulo al escribir la URL directamente.
// Cada ruta protegida lleva `data: { modulo: 'estudiantes' }` (la clave del módulo); las
// rutas sin esa `data` (p. ej. el inicio) siempre pasan.
export const moduloGuard: CanActivateFn = (route) => {
  const modulo = route.data?.['modulo'] as string | undefined;
  if (!modulo) return true;

  const accesoService = inject(AccesoService);
  const router = inject(Router);

  return accesoService.cargar().pipe(
    map(data => {
      const bloqueado = data?.modulos_bloqueados?.includes(modulo);
      if (!bloqueado && (!data || data.sin_restricciones || data.modulos_permitidos.includes(modulo))) {
        return true;
      }
      router.navigate(['/app']); // su pantalla de inicio (dashboard o inicio, según el rol)
      return false;
    }),
    // Si la consulta de permisos falla, no se bloquea la navegación: el backend sigue
    // protegiendo cada endpoint de todas formas, esto es solo una ayuda de UX.
    catchError(() => of(true))
  );
};
