import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResponse, MisPermisos, ModuloCatalogo, PermisoModulo, PermisosUsuario, RolCatalogo } from '../models/permiso.model';

@Injectable({
  providedIn: 'root'
})
export class PermisoService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/security`;

  obtenerModulos(): Observable<ApiResponse<ModuloCatalogo[]>> {
    return this.http.get<ApiResponse<ModuloCatalogo[]>>(`${this.api}/modulos/`);
  }

  // Catálogo fijo: se pide una sola vez por sesión.
  private roles$?: Observable<RolCatalogo[]>;

  obtenerRoles(): Observable<RolCatalogo[]> {
    this.roles$ ??= this.http.get<ApiResponse<RolCatalogo[]>>(`${this.api}/roles/`).pipe(
      map(resp => resp.data ?? []),
      shareReplay(1)
    );
    return this.roles$;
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
