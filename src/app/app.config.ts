import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TitleStrategy, provideRouter } from '@angular/router';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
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
import { TituloPaginaStrategy } from './shared/titulo-pagina';
import { bloqueoInterceptor } from './shared/bloqueo/bloqueo';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: TituloPaginaStrategy }, // WCAG 2.4.2: título por página
    // WCAG 4.1.2 / 2.4.3: todo diálogo de Material se anuncia con su título (<h2 id="titulo-dialogo">),
    // es modal para lectores de pantalla y devuelve el foco al cerrarse.
    {
      provide: MAT_DIALOG_DEFAULT_OPTIONS,
      useValue: { ariaLabelledBy: 'titulo-dialogo', ariaModal: true, autoFocus: 'first-tabbable', restoreFocus: true, hasBackdrop: true },
    },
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