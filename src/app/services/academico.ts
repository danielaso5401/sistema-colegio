import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { CatalogoCurso, CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../models/academico.model';

@Injectable({
  providedIn: 'root'
})
export class AcademicoService {

  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/academic/`;

  // Tolera que el backend devuelva un array plano, paginado ({results:[...]}) o envuelto ({data:[...]})
  private extraerLista(resp: any): any[] {
    if (Array.isArray(resp)) return resp;
    if (Array.isArray(resp?.data)) return resp.data;
    if (Array.isArray(resp?.results)) return resp.results;
    return [];
  }

  // Tolera distintos nombres de campo que el backend pueda usar para el texto a mostrar
  private etiqueta(item: any): string {
    return item.nombre ?? item.name ?? item.descripcion ?? item.codigo ?? `#${item.id}`;
  }

  // Catálogo global (sin organization_id). PK real confirmada: id_level.
  getNiveles(): Observable<CatalogoNivel[]> {
    return this.http.get(`${this.api}levels/`).pipe(
      map(resp => this.extraerLista(resp)),
      map(items => items.map(n => ({ id: n.id ?? n.id_level, nombre: this.etiqueta(n) })))
    );
  }

  // Multi-tenant, soft-delete (la organización se infiere del JWT en el backend). PK real: id_periodo.
  getPeriodos(): Observable<CatalogoPeriodo[]> {
    return this.http.get(`${this.api}academic-periods/`).pipe(
      map(resp => this.extraerLista(resp)),
      map(items => items.map(p => ({
        id: p.id ?? p.id_periodo,
        nombre: this.etiqueta(p),
        anio: p.anio ?? null,
        fecha_inicio: p.fecha_inicio ?? null,
        fecha_fin: p.fecha_fin ?? null
      })))
    );
  }

  /** Período que todas las pantallas preseleccionan por defecto: el que contiene la fecha de
   * hoy (como el backend en dashboard_service._periodo_actual); si ninguno, el del año más
   * reciente que no sea futuro; y si todos son futuros, el más próximo. */
  periodoActual(periodos: CatalogoPeriodo[]): CatalogoPeriodo | undefined {
    if (!periodos?.length) return undefined;

    const d = new Date();
    const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const vigente = periodos.find(p => p.fecha_inicio && p.fecha_fin && p.fecha_inicio <= hoy && hoy <= p.fecha_fin);
    if (vigente) return vigente;

    const porAnio = [...periodos].sort((a, b) => (b.anio ?? 0) - (a.anio ?? 0));
    return porAnio.find(p => (p.anio ?? 0) <= d.getFullYear()) ?? porAnio[porAnio.length - 1];
  }

  // Multi-tenant; cada fila trae id_level (FK al nivel). PK propia asumida: id_grado (misma
  // convención "id_<recurso>" ya confirmada en Períodos/Niveles).
  getGrados(): Observable<CatalogoGrado[]> {
    return this.http.get(`${this.api}grades/`).pipe(
      map(resp => this.extraerLista(resp)),
      map(items => items.map(g => ({ id: g.id ?? g.id_grado, nombre: this.etiqueta(g), id_level: g.id_level })))
    );
  }

  // Multi-tenant; cada fila trae id_grado (FK al grado). PK propia asumida: id_seccion.
  getSecciones(): Observable<CatalogoSeccion[]> {
    return this.http.get(`${this.api}sections/`).pipe(
      map(resp => this.extraerLista(resp)),
      map(items => items.map(s => ({
        id: s.id ?? s.id_seccion,
        nombre: this.etiqueta(s),
        id_grado: s.id_grado,
        capacidad: s.capacidad ?? 30,
        id_tutor: s.id_tutor ?? null
      })))
    );
  }

  // Mismo endpoint que usa CourseService.getAll() (course-list/, ya flatten con el nombre del
  // curso). PK real confirmada: id_curso.
  getCursos(): Observable<CatalogoCurso[]> {
    return this.http.get(`${this.api}course-list/`).pipe(
      map(resp => this.extraerLista(resp)),
      map(items => items.map(c => ({ id: c.id ?? c.id_curso, nombre: this.etiqueta(c) })))
    );
  }

  // ===== Escritura: Grados =====

  crearGrado(payload: { nombre: string; id_level: number }): Observable<any> {
    return this.http.post(`${this.api}grades/`, payload);
  }

  actualizarGrado(id: number, payload: Partial<{ nombre: string; id_level: number }>): Observable<any> {
    return this.http.put(`${this.api}grades/${id}/`, payload);
  }

  eliminarGrado(id: number): Observable<any> {
    return this.http.delete(`${this.api}grades/${id}/`);
  }

  // ===== Escritura: Secciones =====

  crearSeccion(payload: { id_grado: number; nombre: string; capacidad?: number; id_tutor?: number | null }): Observable<any> {
    return this.http.post(`${this.api}sections/`, payload);
  }

  actualizarSeccion(id: number, payload: Partial<{ id_grado: number; nombre: string; capacidad: number; id_tutor: number | null }>): Observable<any> {
    return this.http.put(`${this.api}sections/${id}/`, payload);
  }

  eliminarSeccion(id: number): Observable<any> {
    return this.http.delete(`${this.api}sections/${id}/`);
  }
}
