import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResponse, MisPermisos, ModuloCatalogo, PermisoModulo, PermisosUsuario } from '../models/permiso.model';

@Injectable({
  providedIn: 'root'
})
export class PermisoService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/security`;

  obtenerModulos(): Observable<ApiResponse<ModuloCatalogo[]>> {
    return this.http.get<ApiResponse<ModuloCatalogo[]>>(`${this.api}/modulos/`);
  }

  obtenerPermisosUsuario(idUsuario: number): Observable<ApiResponse<PermisosUsuario>> {
    return this.http.get<ApiResponse<PermisosUsuario>>(`${this.api}/users/${idUsuario}/permisos/`);
  }

  guardarPermisosUsuario(idUsuario: number, permisos: PermisoModulo[]): Observable<ApiResponse<PermisosUsuario>> {
    return this.http.put<ApiResponse<PermisosUsuario>>(`${this.api}/users/${idUsuario}/permisos/`, { permisos });
  }

  obtenerMisPermisos(): Observable<ApiResponse<MisPermisos>> {
    return this.http.get<ApiResponse<MisPermisos>>(`${this.api}/cuenta/permisos/`);
  }
}
