import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AccesoService } from '../services/acceso';

/** Pantalla de inicio según el rol: el ADMIN ve el dashboard; el resto, su página de inicio. */
export function rutaInicio(): string {
  return inject(AccesoService).esAdmin ? 'dashboard' : 'inicio';
}

/** El dashboard es solo del ADMIN (el backend también lo exige): el resto va a su inicio. */
export const soloAdminGuard: CanActivateFn = () => {
  return inject(AccesoService).esAdmin ? true : inject(Router).createUrlTree(['/app/inicio']);
};
