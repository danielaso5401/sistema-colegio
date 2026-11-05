import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { Login, SALIDA_MS, UTILES_FLOTANTES } from './login';
import { AuthService } from '../../services/auth';

describe('Login', () => {
  let navegar: ReturnType<typeof vi.fn<(...a: any[]) => Promise<boolean>>>;

  function crear(login: () => any) {
    navegar = vi.fn((..._a: any[]) => Promise.resolve(true));
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        { provide: AuthService, useValue: { login, isLogged: () => false } },
        { provide: Router, useValue: { navigate: navegar } },
      ],
    });
    vi.spyOn(Swal, 'fire').mockResolvedValue({ isConfirmed: false } as any);
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => vi.useRealTimers());

  it('dibuja el fondo animado con los útiles escolares y la marca EduSistem', () => {
    const el: HTMLElement = crear(() => of({})).nativeElement;
    expect(el.querySelectorAll('.login-util').length).toBe(UTILES_FLOTANTES.length);
    expect(el.querySelector('.login-fondo')?.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.login-marca-texto')?.textContent).toContain('EduSistem');
  });

  it('con datos incorrectos la tarjeta tiembla y se limpia la contraseña', async () => {
    const fixture = crear(() => throwError(() => new HttpErrorResponse({ status: 401, error: { message: 'Usuario o contraseña incorrectos.' } })));
    const c = fixture.componentInstance;
    c.username = 'ana';
    c.password = 'mala';
    c.login();
    await new Promise(r => requestAnimationFrame(() => r(null)));
    fixture.detectChanges();
    expect(c.password).toBe('');
    expect(fixture.nativeElement.querySelector('.login-card').classList).toContain('login-error');
  });

  it('al ingresar la tarjeta sale y luego abre el sistema', () => {
    vi.useFakeTimers();
    const fixture = crear(() => of({ access: 'x' }));
    const c = fixture.componentInstance;
    c.username = 'ana';
    c.password = 'buena';
    c.login();
    expect(c.saliendo).toBe(true);
    expect(fixture.nativeElement.querySelector('.login-card').classList).toContain('login-saliendo');
    expect(navegar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SALIDA_MS);
    expect(navegar).toHaveBeenCalledWith(['/app']);
  });
});
