import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';

import { inject } from '@angular/core';
import { Router } from '@angular/router';

import { catchError, throwError } from 'rxjs';

import { jwtDecode } from 'jwt-decode';

interface JwtPayload {
  exp: number;
}

/** El login no lleva token ni debe tratar su 401 como sesión expirada (son credenciales inválidas). */
export const esPeticionLogin = (url: string): boolean => /\/login\/?(\?|$)/.test(url);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);

  // Un token viejo guardado no debe adjuntarse al login (el backend lo rechazaría con 401).
  if (esPeticionLogin(req.url)) return next(req);

  const token = localStorage.getItem('access_token');

  if (token) {
    try {
      const decoded = jwtDecode<JwtPayload>(token);

      const now = Math.floor(Date.now() / 1000);

      // Token expirado
      if (decoded.exp < now) {
        localStorage.clear();

        router.navigate(['/login']);

        return throwError(() => new Error('Token expirado'));
      }

      // Agregar Authorization
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      localStorage.clear();

      router.navigate(['/login']);

      return throwError(() => new Error('Token inválido'));
    }
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // El backend respondió que el token ya no es válido
      if (error.status === 401) {
        localStorage.clear();

        router.navigate(['/login']);
      }

      return throwError(() => error);
    }),
  );
};
