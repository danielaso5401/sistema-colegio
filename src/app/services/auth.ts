import { Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';

import { LoginRequest, LoginResponse } from '../models/login.model';
import { environment } from '../../environments/environment';
import { AccesoService } from './acceso';
import { AlcanceDocenteService } from './alcance-docente';
import { SIN_BLOQUEO } from '../shared/bloqueo/bloqueo';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private api = environment.apiUrl + '/security';

  constructor(
    private http: HttpClient,
    private router: Router,
    private accesoService: AccesoService,
    private alcanceDocente: AlcanceDocenteService,
  ) {}

  login(data: LoginRequest): Observable<LoginResponse> {
    // El login tiene su propio spinner en el botón: no bloquea toda la pantalla.
    return this.http.post<LoginResponse>(`${this.api}/login/`, data, { context: new HttpContext().set(SIN_BLOQUEO, true) }).pipe(
      tap((response) => {
        localStorage.setItem('access_token', response.data.access);

        localStorage.setItem('refresh_token', response.data.refresh);

        localStorage.setItem('user', JSON.stringify(response.data.user));

        // Caché de permisos de un posible usuario anterior en la misma pestaña: no
        // debe heredarse al que acaba de iniciar sesión.
        this.accesoService.invalidar();
        this.alcanceDocente.invalidar();
      }),
    );
  }

  logout(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');

    this.accesoService.invalidar();
    this.alcanceDocente.invalidar();

    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem('access_token');
  }

  getRefreshToken(): string | null {
    return localStorage.getItem('refresh_token');
  }

  getUser() {
    return JSON.parse(localStorage.getItem('user')!);
  }

  /**
   * Retorna true si existe un token válido
   */
  isLogged(): boolean {
    const token = this.getToken();

    if (!token) {
      return false;
    }

    try {
      const decoded: any = jwtDecode(token);

      const now = Math.floor(Date.now() / 1000);

      return decoded.exp > now;
    } catch {
      return false;
    }
  }

  /**
   * Retorna true si el token ya expiró
   */
  tokenExpirado(): boolean {
    const token = this.getToken();

    if (!token) {
      return true;
    }

    try {
      const decoded: any = jwtDecode(token);

      const now = Math.floor(Date.now() / 1000);

      return decoded.exp <= now;
    } catch {
      return true;
    }
  }
}
