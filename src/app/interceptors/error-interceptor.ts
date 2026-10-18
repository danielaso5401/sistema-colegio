import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { AuthService } from '../services/auth';
import { esPeticionLogin } from './auth.interceptor';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !esPeticionLogin(req.url)) {
        Swal.fire({
          icon: 'warning',
          title: 'Sesión expirada',
          text: 'Debes iniciar sesión nuevamente.',
          confirmButtonText: 'Aceptar',
          allowOutsideClick: false,
          allowEscapeKey: false,
        }).then(() => {
          auth.logout(); // limpia localStorage
          router.navigate(['/login']);
        });
      }

      return throwError(() => error);
    }),
  );
};
