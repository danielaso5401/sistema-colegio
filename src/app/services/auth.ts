import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Router } from '@angular/router';
import { jwtDecode } from 'jwt-decode';

import { LoginRequest, LoginResponse } from '../models/login.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private api = environment.apiUrl + '/security';

  constructor(
    private http: HttpClient,
    private router: Router,
  ) {}

  login(data: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.api}/login/`, data).pipe(
      tap((response) => {
        localStorage.setItem('access_token', response.data.access);

        localStorage.setItem('refresh_token', response.data.refresh);

        localStorage.setItem('user', JSON.stringify(response.data.user));
      }),
    );
  }

  logout(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');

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
