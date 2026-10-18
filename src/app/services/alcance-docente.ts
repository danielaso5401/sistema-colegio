import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of, shareReplay } from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResponse } from '../models/permiso.model';

/** Grupo (período, grado, sección) y, en las asignaciones, el curso que dicta ahí. */
export interface GrupoAsignado {
  id_periodo: number | null;
  id_grado: number;
  id_seccion: number;
  id_curso?: number;
}

interface RespuestaAlcance {
  restringido: boolean;
  id_docente: number | null;
  asignaciones: GrupoAsignado[];
  tutorias: GrupoAsignado[];
}

/**
 * Qué grados / secciones / cursos le corresponden al usuario en los filtros. Un DOCENTE solo ve lo
 * que tiene asignado (y, donde se indique, las secciones de las que es tutor, para consultar);
 * cualquier otro rol no tiene restricción. El backend aplica la misma regla (security/alcance.py).
 */
export class AlcanceFiltros {
  constructor(
    readonly restringido: boolean,
    private asignaciones: GrupoAsignado[] = [],
    private tutorias: GrupoAsignado[] = [],
    /** Profesor vinculado al usuario (solo DOCENTE). */
    readonly idDocente: number | null = null,
  ) {}

  /** Grupos y cursos que dicta. */
  get gruposAsignados(): GrupoAsignado[] {
    return this.restringido ? [...this.asignaciones] : [];
  }

  /** Secciones de las que es tutor (período vigente o sin período). */
  get gruposTutoria(): GrupoAsignado[] {
    return this.restringido ? [...this.tutorias] : [];
  }

  static sinRestriccion(): AlcanceFiltros {
    return new AlcanceFiltros(false);
  }

  /** Grupos del período (tutorías sin período se consideran del período vigente, o sea de todos). */
  private grupos(periodo: number | null, incluirTutoria: boolean): GrupoAsignado[] {
    const delPeriodo = (g: GrupoAsignado) => periodo == null || g.id_periodo == null || g.id_periodo === periodo;
    return [
      ...this.asignaciones.filter(delPeriodo),
      ...(incluirTutoria ? this.tutorias.filter(delPeriodo) : []),
    ];
  }

  /** Ids de grado permitidos (null = sin restricción). */
  grados(periodo: number | null, incluirTutoria: boolean): Set<number> | null {
    if (!this.restringido) return null;
    return new Set(this.grupos(periodo, incluirTutoria).map(g => g.id_grado));
  }

  /** Ids de sección permitidos dentro de un grado (null = sin restricción). */
  secciones(periodo: number | null, grado: number, incluirTutoria: boolean): Set<number> | null {
    if (!this.restringido) return null;
    return new Set(this.grupos(periodo, incluirTutoria).filter(g => g.id_grado === grado).map(g => g.id_seccion));
  }

  /** Grados de las secciones que tutorea (Asistencia: solo el tutor). null = sin restricción. */
  gradosTutoria(periodo: number | null): Set<number> | null {
    if (!this.restringido) return null;
    return new Set(this.tutoriasDelPeriodo(periodo).map(g => g.id_grado));
  }

  /** Secciones que tutorea dentro de un grado (Asistencia: solo el tutor). null = sin restricción. */
  seccionesTutoria(periodo: number | null, grado: number): Set<number> | null {
    if (!this.restringido) return null;
    return new Set(this.tutoriasDelPeriodo(periodo).filter(g => g.id_grado === grado).map(g => g.id_seccion));
  }

  private tutoriasDelPeriodo(periodo: number | null): GrupoAsignado[] {
    return this.tutorias.filter(g => periodo == null || g.id_periodo == null || g.id_periodo === periodo);
  }

  /** ¿Esa sección la ve solo por ser tutor (no dicta ningún curso ahí)? */
  soloTutoria(periodo: number | null, grado: number, seccion: number): boolean {
    if (!this.restringido) return false;
    const dicta = this.grupos(periodo, false).some(g => g.id_grado === grado && g.id_seccion === seccion);
    const tutorea = this.tutorias.some(g => (periodo == null || g.id_periodo == null || g.id_periodo === periodo)
      && g.id_grado === grado && g.id_seccion === seccion);
    return tutorea && !dicta;
  }

  /** ¿Es tutor de alguna sección? (puede consultar cualquier curso de ella). */
  get tieneTutorias(): boolean {
    return this.restringido && this.tutorias.length > 0;
  }

  /** Todos los cursos que dicta, en cualquier grupo (null = sin restricción). */
  cursosAsignados(): Set<number> | null {
    if (!this.restringido) return null;
    return new Set(this.asignaciones.map(g => g.id_curso!));
  }

  /**
   * Cursos permitidos en un grado y una o varias secciones (null = todos: sin restricción o es
   * tutor de alguna de esas secciones, donde puede consultar cualquier curso).
   */
  cursos(periodo: number | null, grado: number, secciones: number[], incluirTutoria: boolean): Set<number> | null {
    if (!this.restringido) return null;
    const tutorea = incluirTutoria && this.tutorias.some(g =>
      (periodo == null || g.id_periodo == null || g.id_periodo === periodo) && g.id_grado === grado && secciones.includes(g.id_seccion));
    if (tutorea) return null;
    return new Set(
      this.asignaciones
        .filter(g => (periodo == null || g.id_periodo === periodo) && g.id_grado === grado && secciones.includes(g.id_seccion))
        .map(g => g.id_curso!)
    );
  }
}

@Injectable({ providedIn: 'root' })
export class AlcanceDocenteService {
  private http = inject(HttpClient);
  private cache$?: Observable<AlcanceFiltros>;

  /** Se pide una vez por sesión. Si falla, no se restringen los filtros: el backend igual protege los datos. */
  cargar(): Observable<AlcanceFiltros> {
    this.cache$ ??= this.http.get<ApiResponse<RespuestaAlcance>>(`${environment.apiUrl}/security/cuenta/alcance/`).pipe(
      map(resp => resp.data?.restringido
        ? new AlcanceFiltros(true, resp.data.asignaciones ?? [], resp.data.tutorias ?? [], resp.data.id_docente ?? null)
        : AlcanceFiltros.sinRestriccion()),
      catchError(err => {
        console.error('No se pudo obtener el alcance del docente para los filtros', err);
        this.cache$ = undefined;
        return of(AlcanceFiltros.sinRestriccion());
      }),
      shareReplay(1)
    );
    return this.cache$;
  }

  /** Al cerrar sesión o cambiar de usuario. */
  invalidar(): void {
    this.cache$ = undefined;
  }
}
