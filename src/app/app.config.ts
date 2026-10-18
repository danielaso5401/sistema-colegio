import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

import {
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';

import { routes } from './app.routes';
import { authInterceptor } from './interceptors/auth.interceptor';
import { errorInterceptor } from './interceptors/error-interceptor';
import { PaginadorIntlEs } from './shared/paginador-intl';
import { bloqueoInterceptor } from './shared/bloqueo/bloqueo';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideNativeDateAdapter(), // requerido por mat-timepicker (asistencia)
    { provide: MatPaginatorIntl, useClass: PaginadorIntlEs }, // textos del paginador en español

    provideHttpClient(
      withInterceptors([
        authInterceptor,
        errorInterceptor,
        bloqueoInterceptor,
      ])
    )
  ]
};