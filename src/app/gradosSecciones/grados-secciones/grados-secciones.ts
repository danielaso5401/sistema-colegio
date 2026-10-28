import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { AcademicoService } from '../../services/academico';
import { EnrollmentService } from '../../services/enrollment';
import { ProfesoresService } from '../../services/profesores';
import { AccesoService } from '../../services/acceso';
import { CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../models/academico.model';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorCarga } from '../../shared/notificar-error';
import { compararGrados, gradosFaltantes, ordenDeNivel } from '../estructura';
import { GradoForm, GradoFormData } from '../modales/grado-form/grado-form';
import { SeccionForm, SeccionFormData } from '../modales/seccion-form/seccion-form';
import { ConfirmarEliminacion, ConfirmarEliminacionData } from '../modales/confirmar-eliminacion/confirmar-eliminacion';

export type Ocupacion = 'libre' | 'alta' | 'llena';

export interface SeccionVista {
  id: number;
  nombre: string;
  capacidad: number;
  matriculados: number;
  porcentaje: number;
  ocupacion: Ocupacion;
  id_tutor: number | null;
  tutor: string | null;
}

export interface GradoVista {
  id: number;
  nombre: string;
  id_level: number;
  secciones: SeccionVista[];
  matriculados: number;
  capacidad: number;
}

export interface NivelVista {
  id: number;
  nombre: string;
  grados: GradoVista[];
  /** Grados de la estructura escolar que este nivel aún no tiene ("6°"). */
  faltantes: string[];
}

const MODAL = { width: '480px', maxWidth: '95vw', disableClose: true };

/** Porcentaje de ocupación y su semáforo: libre < 85 %, alta hasta 99 %, llena desde 100 %. */
export function ocupacionDe(matriculados: number, capacidad: number): { porcentaje: number; ocupacion: Ocupacion } {
  const porcentaje = capacidad > 0 ? Math.round((matriculados / capacidad) * 100) : 0;
  const ocupacion: Ocupacion = porcentaje >= 100 ? 'llena' : porcentaje >= 85 ? 'alta' : 'libre';
  return { porcentaje, ocupacion };
}

@Component({
  selector: 'app-grados-secciones',
  standalone: true,
  imports: [FormsModule, MatIconModule, EstadoGrilla],
  templateUrl: './grados-secciones.html',
  styleUrl: './grados-secciones.css',
})
export class GradosSecciones implements OnInit {

  private academicoService = inject(AcademicoService);
  private enrollmentService = inject(EnrollmentService);
  private profesoresService = inject(ProfesoresService);
  private dialog = inject(MatDialog);
  private accesoService = inject(AccesoService);

  // ===== Estado =====
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly cargandoMatriculas = signal(false);
  /** Permisos del módulo; se actualizan al llegar los del usuario (sin zone.js no hay otro aviso). */
  readonly puede = signal(this.permisos());

  private readonly niveles = signal<CatalogoNivel[]>([]);
  private readonly grados = signal<CatalogoGrado[]>([]);
  private readonly secciones = signal<CatalogoSeccion[]>([]);
  private readonly tutores = signal(new Map<number, string>());
  /** Matriculados (estado MATRICULADO) por sección en el período elegido. */
  private readonly matriculadosPorSeccion = signal(new Map<number, number>());

  readonly periodos = signal<CatalogoPeriodo[]>([]);
  readonly idPeriodo = signal<number | null>(null);

  // ===== Filtros =====
  readonly filtroNivel = signal<number | null>(null);
  readonly busqueda = signal('');

  // ===== Vista =====
  /** Toda la estructura, agrupada por nivel en el orden escolar. */
  readonly estructura = computed<NivelVista[]>(() => {
    const conteo = this.matriculadosPorSeccion();
    const tutores = this.tutores();
    const seccionesPorGrado = new Map<number, SeccionVista[]>();
    for (const s of this.secciones()) {
      const matriculados = conteo.get(s.id) ?? 0;
      const lista = seccionesPorGrado.get(s.id_grado) ?? [];
      lista.push({
        id: s.id, nombre: s.nombre, capacidad: s.capacidad, matriculados, ...ocupacionDe(matriculados, s.capacidad),
        id_tutor: s.id_tutor, tutor: s.id_tutor != null ? tutores.get(s.id_tutor) ?? null : null,
      });
      seccionesPorGrado.set(s.id_grado, lista);
    }

    const grados: GradoVista[] = this.grados().map(g => {
      const secciones = (seccionesPorGrado.get(g.id) ?? []).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      return {
        id: g.id, nombre: g.nombre, id_level: g.id_level, secciones,
        matriculados: secciones.reduce((t, s) => t + s.matriculados, 0),
        capacidad: secciones.reduce((t, s) => t + s.capacidad, 0),
      };
    });

    return [...this.niveles()]
      .sort((a, b) => ordenDeNivel(a.nombre) - ordenDeNivel(b.nombre) || a.nombre.localeCompare(b.nombre, 'es'))
      .map(n => {
        const delNivel = grados.filter(g => g.id_level === n.id).sort((a, b) => compararGrados(a.nombre, b.nombre));
        return { id: n.id, nombre: n.nombre, grados: delNivel, faltantes: gradosFaltantes(n.nombre, delNivel.map(g => g.nombre)) };
      });
  });

  /** Lo que se muestra: nivel elegido y búsqueda por grado, sección o tutor. */
  readonly visibles = computed<NivelVista[]>(() => {
    const nivel = this.filtroNivel();
    const texto = this.normalizar(this.busqueda());
    return this.estructura()
      .filter(n => nivel == null || n.id === nivel)
      .map(n => {
        if (!texto) return n;
        const grados = n.grados
          .map(g => this.normalizar(g.nombre).includes(texto)
            ? g
            : { ...g, secciones: g.secciones.filter(s => this.normalizar(`${g.nombre} ${s.nombre} ${s.tutor ?? ''}`).includes(texto)) })
          .filter(g => g.secciones.length > 0 || this.normalizar(g.nombre).includes(texto));
        return { ...n, grados };
      })
      .filter(n => !texto || n.grados.length > 0);
  });

  readonly resumen = computed(() => {
    const grados = this.estructura().flatMap(n => n.grados);
    const secciones = grados.flatMap(g => g.secciones);
    return {
      grados: grados.length,
      secciones: secciones.length,
      matriculados: secciones.reduce((t, s) => t + s.matriculados, 0),
      capacidad: secciones.reduce((t, s) => t + s.capacidad, 0),
      sinTutor: secciones.filter(s => s.id_tutor == null).length,
      llenas: secciones.filter(s => s.ocupacion === 'llena').length,
    };
  });

  readonly nombrePeriodo = computed(() => this.periodos().find(p => p.id === this.idPeriodo())?.nombre ?? '');

  ngOnInit(): void {
    this.cargarDatos();
    this.accesoService.cargar().subscribe(() => this.puede.set(this.permisos()));
  }

  private permisos() {
    const modulo = 'gradosSecciones';
    return {
      crear: this.accesoService.puedeCrear(modulo),
      editar: this.accesoService.puedeEditar(modulo),
      eliminar: this.accesoService.puedeEliminar(modulo),
    };
  }

  cargarDatos(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      profesores: this.profesoresService.getProfesores(),
      periodos: this.academicoService.getPeriodos(),
    }).subscribe({
      next: ({ niveles, grados, secciones, profesores, periodos }) => {
        this.niveles.set(niveles);
        this.grados.set(grados);
        this.secciones.set(secciones);
        this.tutores.set(new Map(profesores.map(p => [p.id_docente, `${p.nombres} ${p.apellidos}`])));
        this.periodos.set([...periodos].sort((a, b) => (b.anio ?? 0) - (a.anio ?? 0)));
        if (this.idPeriodo() == null || !periodos.some(p => p.id === this.idPeriodo())) {
          this.idPeriodo.set(this.academicoService.periodoActual(periodos)?.id ?? null);
        }
        this.cargando.set(false);
        this.cargarMatriculas();
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(notificarErrorCarga(err, 'No se pudo cargar la estructura académica.'));
      }
    });
  }

  /** Solo cuenta las matrículas activas del período elegido (un alumno tiene una por año). */
  cargarMatriculas(): void {
    const idPeriodo = this.idPeriodo();
    if (idPeriodo == null) {
      this.matriculadosPorSeccion.set(new Map());
      return;
    }
    this.cargandoMatriculas.set(true);
    this.enrollmentService.listar({ estado: 'MATRICULADO', id_periodo: idPeriodo }).subscribe({
      next: (respuesta) => {
        const lista: any[] = Array.isArray(respuesta) ? respuesta : (Array.isArray(respuesta?.data) ? respuesta.data : []);
        const conteo = new Map<number, number>();
        for (const m of lista) {
          if (m.id_seccion != null) conteo.set(m.id_seccion, (conteo.get(m.id_seccion) ?? 0) + 1);
        }
        this.matriculadosPorSeccion.set(conteo);
        this.cargandoMatriculas.set(false);
      },
      error: (err) => {
        this.cargandoMatriculas.set(false);
        this.matriculadosPorSeccion.set(new Map());
        notificarErrorCarga(err, 'No se pudieron contar los alumnos matriculados.');
      }
    });
  }

  cambiarPeriodo(id: number | null): void {
    this.idPeriodo.set(id);
    this.cargarMatriculas();
  }

  limpiarFiltros(): void {
    this.filtroNivel.set(null);
    this.busqueda.set('');
  }

  totalGradosDe(idNivel: number): number {
    return this.estructura().find(n => n.id === idNivel)?.grados.length ?? 0;
  }

  // ===== Grados =====

  agregarGrado(idNivel: number | null = null): void {
    const gradosPorNivel: Record<number, string[]> = {};
    for (const n of this.estructura()) gradosPorNivel[n.id] = n.grados.map(g => g.nombre);
    this.abrir(GradoForm, { id_level: idNivel, gradosPorNivel } satisfies GradoFormData, 'Grado creado');
  }

  editarGrado(grado: GradoVista): void {
    this.abrir(GradoForm, { id_grado: grado.id, nombre: grado.nombre, id_level: grado.id_level } satisfies GradoFormData, 'Grado actualizado');
  }

  eliminarGrado(grado: GradoVista): void {
    const n = grado.secciones.length;
    this.abrir(ConfirmarEliminacion, {
      tipo: 'grado', id: grado.id, nombre: grado.nombre,
      advertencia: n ? `Este grado tiene ${n} ${n === 1 ? 'sección' : 'secciones'}.` : undefined,
    } satisfies ConfirmarEliminacionData, 'Grado eliminado', '440px');
  }

  // ===== Secciones =====

  agregarSeccion(grado: GradoVista): void {
    this.abrir(SeccionForm, {
      id_grado: grado.id, gradoNombre: grado.nombre, nombresUsados: grado.secciones.map(s => s.nombre),
    } satisfies SeccionFormData, 'Sección creada');
  }

  editarSeccion(grado: GradoVista, seccion: SeccionVista): void {
    this.abrir(SeccionForm, {
      id_grado: grado.id, gradoNombre: grado.nombre,
      nombresUsados: grado.secciones.filter(s => s.id !== seccion.id).map(s => s.nombre),
      id_seccion: seccion.id, nombre: seccion.nombre, capacidad: seccion.capacidad, id_tutor: seccion.id_tutor,
      matriculados: seccion.matriculados,
    } satisfies SeccionFormData, 'Sección actualizada');
  }

  eliminarSeccion(grado: GradoVista, seccion: SeccionVista): void {
    const n = seccion.matriculados;
    this.abrir(ConfirmarEliminacion, {
      tipo: 'seccion', id: seccion.id, nombre: `${grado.nombre} «${seccion.nombre}»`,
      advertencia: n ? `Tiene ${n} ${n === 1 ? 'alumno matriculado' : 'alumnos matriculados'} en ${this.nombrePeriodo()}.` : undefined,
    } satisfies ConfirmarEliminacionData, 'Sección eliminada', '440px');
  }

  private abrir(componente: any, data: object, exito: string, width = MODAL.width): void {
    this.dialog.open(componente, { ...MODAL, width, data }).afterClosed().subscribe((ok: boolean) => {
      if (!ok) return;
      this.cargarDatos();
      Swal.fire({ icon: 'success', title: exito, timer: 1600, showConfirmButton: false });
    });
  }

  private normalizar(texto: string): string {
    return (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
