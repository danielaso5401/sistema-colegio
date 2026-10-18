import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';

import { rutaInicio, soloAdminGuard } from './inicio-guard';
import { AccesoService } from '../services/acceso';

describe('Inicio según el rol', () => {
  function con(esAdmin: boolean) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AccesoService, useValue: { esAdmin } }],
    });
  }

  it('el ADMIN va al dashboard', () => {
    con(true);
    expect(TestBed.runInInjectionContext(() => rutaInicio())).toBe('dashboard');
    expect(TestBed.runInInjectionContext(() => soloAdminGuard({} as any, {} as any))).toBe(true);
  });

  it('el resto va a su inicio y no puede abrir el dashboard por URL', () => {
    con(false);
    expect(TestBed.runInInjectionContext(() => rutaInicio())).toBe('inicio');
    const resultado = TestBed.runInInjectionContext(() => soloAdminGuard({} as any, {} as any)) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/app/inicio');
  });
});
