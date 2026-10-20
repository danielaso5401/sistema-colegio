import { Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Usuario } from '../models/usuario.model';
import { SIN_BLOQUEO } from '../shared/bloqueo/bloqueo';

@Injectable({
  providedIn: 'root'
})
export class UsuariosService {

  private apiUrl = environment.apiUrl + '/security/users';

  constructor(private http: HttpClient) {}

  getUsuarios(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(`${this.apiUrl}/`);
  }

  getUsuario(id: number): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.apiUrl}/${id}/`);
  }

  crearUsuario(usuario: Partial<Usuario>): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.apiUrl}/`, usuario);
  }

  actualizarUsuario(id: number, usuario: Partial<Usuario>): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.apiUrl}/${id}/`, usuario);
  }

  eliminarUsuario(id: number): Observable<void> {
    // El modal de confirmación muestra su propio loader y bloquea sus botones.
    return this.http.delete<void>(`${this.apiUrl}/${id}/`, { context: new HttpContext().set(SIN_BLOQUEO, true) });
  }

  restablecerPassword(id: number): Observable<{ success: boolean; message: string; data: { password_nueva: string } | null }> {
    return this.http.post<{ success: boolean; message: string; data: { password_nueva: string } | null }>(
      `${this.apiUrl}/${id}/restablecer-password/`, {}
    );
  }
}