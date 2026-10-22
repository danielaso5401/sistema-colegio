import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { from, concatMap, tap, toArray } from 'rxjs';
import Swal from 'sweetalert2';

import { PeriodoService } from '../../../services/periodo';
import {
  FilaPromocion, PeriodoAcademico, ResultadoPromocion, SituacionPromocion, VistaPreviaPromocion,
} from '../../../models/periodo.model';
import { mensajeErrorHttp } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

export interface PromoverAlumnosData {
  /** Período al que pasan los alumnos. */
  periodo: PeriodoAcademico;
  /** Todos los períodos, para elegir de cuál se promueve (por defecto, el anterior). */
  periodos: PeriodoAcademico[];
}

/** Lo que decide quien promueve para cada alumno. */
export type Decision = 'PASA' | 'REPITE' | 'NO_CONTINUA';
type Filtro = 'todos' | 'PROMOVIDO' | 'REPITE' | 'NO_CONTINUA' | 'EGRESA' | 'problemas' | 'YA_MATRICULADO';

/** Una fila ya calculada: lo que pasará con el alumno con la decisión actual. */
export interface FilaVista extends FilaPromocion {
  decision: Decision | null;     // null = lo que propone el sistema
  final: SituacionPromocion;
  destinoTexto: string | null;
  opciones: Decision[];
  grupo: string;                 // "1°|A"
}

interface Grupo {
  clave: string;
  titulo: string;                // 1° "A"
  destino: string | null;        // a dónde va la mayoría
  filas: FilaVista[];            // las que pasan el filtro
  total: number;                 // todas las del grupo
  conProblemas: number;
}

const ETIQUETAS: Record<SituacionPromocion, string> = {
  PROMOVIDO: 'Pasa de grado', REPITE: 'Repite', EGRESA: 'Egresa (terminó Secundaria)', SIN_GRADO: 'Sin grado siguiente',
  SIN_SECCION: 'Sin su sección', YA_MATRICULADO: 'Ya matriculado', NO_CONTINUA: 'No continúa',
};
const PROBLEMAS: SituacionPromocion[] = ['SIN_GRADO', 'SIN_SECCION'];
/** Alumnos por petición al confirmar: cada lote es todo o nada y se puede reintentar sin duplicar. */
export const TAMANO_LOTE = 100;
/** Con más alumnos que esto, los grupos empiezan cerrados. */
const ABRIR_TODO_HASTA = 60;

/**
 * Pasa a los alumnos del período anterior al siguiente grado (misma sección) en el período nuevo.
 * Pensado para muchos alumnos: resumen, problemas agrupados por motivo, grupos por grado y sección
 * (plegables, con acciones para todo el grupo), selección múltiple, filtros y matrícula por lotes.
 */
@Component({
  selector: 'app-promover-alumnos',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './promover-alumnos.html',
  styleUrl: './promover-alumnos.css',
})
export class PromoverAlumnos implements OnInit {
  private dialogRef = inject(MatDialogRef<PromoverAlumnos>);
  readonly data = inject<PromoverAlumnosData>(MAT_DIALOG_DATA);
  private periodoService = inject(PeriodoService);
  private cdr = inject(ChangeDetectorRef);

  vista: VistaPreviaPromocion | null = null;
  cargando = true;
  error = '';
  idOrigen: number | null = null;

  filas: FilaVista[] = [];
  grupos: Grupo[] = [];
  abiertos = new Set<string>();
  seleccion = new Set<number>();

  // Filtros
  filtro: Filtro = 'todos';
  motivoFiltro: string | null = null;
  grupoFiltro = '';
  busqueda = '';

  // Contadores (se recalculan solo cuando cambia algo)
  conteo: Partial<Record<SituacionPromocion, number>> = {};
  problemas: { motivo: string; cantidad: number }[] = [];
  aMatricular = 0;

  // Matrícula por lotes
  promoviendo = false;
  progreso = { hechos: 0, total: 0 };

  readonly etiquetas = ETIQUETAS;
  readonly filtros: { valor: Filtro; texto: string }[] = [
    { valor: 'todos', texto: 'Todos' }, { valor: 'PROMOVIDO', texto: 'Pasan' }, { valor: 'REPITE', texto: 'Repiten' },
    { valor: 'NO_CONTINUA', texto: 'No continúan' }, { valor: 'EGRESA', texto: 'Egresan' },
    { valor: 'problemas', texto: 'Con problemas' }, { valor: 'YA_MATRICULADO', texto: 'Ya matriculados' },
  ];

  /** Períodos anteriores al nuevo (de los que se puede promover), del más reciente al más antiguo.
   * Arreglos fijos (no getters): dentro de un <select> con ngModel, un arreglo nuevo en cada dibujado
   * recrea las opciones y provoca detección de cambios sin fin. */
  readonly origenesPosibles: PeriodoAcademico[] = this.data.periodos
    .filter(p => p.fecha_inicio < this.data.periodo.fecha_inicio)
    .sort((a, b) => b.fecha_inicio.localeCompare(a.fecha_inicio));
  gruposOrigen: { clave: string; titulo: string }[] = [];

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck();
    this.periodoService.vistaPreviaPromocion(this.data.periodo.id_periodo, this.idOrigen).subscribe({
      next: (vista) => {
        this.vista = vista;
        this.idOrigen = vista.origen.id_periodo;
        this.filas = vista.alumnos.map(f => this.calcular({ ...f, decision: null } as FilaVista));
        const vistos = new Map<string, string>();
        this.filas.forEach(f => vistos.set(f.grupo, `${f.grado_origen} "${f.seccion_origen}"`));
        this.gruposOrigen = [...vistos].map(([clave, titulo]) => ({ clave, titulo }));
        this.seleccion.clear();
        this.abiertos = new Set(this.filas.length <= ABRIR_TODO_HASTA ? this.filas.map(f => f.grupo) : []);
        this.recalcular();
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = mensajeErrorHttp(err, 'No se pudo preparar la promoción.');
        this.cdr.detectChanges();
      },
    });
  }

  // ===== Cálculo de cada fila y de los totales =====

  private calcular(f: FilaVista): FilaVista {
    f.grupo = `${f.grado_origen}|${f.seccion_origen}`;
    f.opciones = f.situacion === 'PROMOVIDO' ? ['PASA', 'REPITE', 'NO_CONTINUA']
      : (f.situacion === 'EGRESA' || PROBLEMAS.includes(f.situacion)) ? ['REPITE', 'NO_CONTINUA'] : [];
    if (f.decision === 'REPITE') {
      f.final = 'REPITE';
      f.destinoTexto = `${f.grado_origen} "${f.seccion_origen}"`;
    } else if (f.decision === 'NO_CONTINUA') {
      f.final = 'NO_CONTINUA';
      f.destinoTexto = null;
    } else {
      f.final = f.situacion;
      f.destinoTexto = f.grado_destino ? `${f.grado_destino}${f.seccion_destino ? ` "${f.seccion_destino}"` : ''}` : null;
    }
    return f;
  }

  /** Contadores, problemas por motivo y grupos visibles (después de cada cambio). */
  recalcular(): void {
    const conteo: Partial<Record<SituacionPromocion, number>> = {};
    const motivos = new Map<string, number>();
    for (const f of this.filas) {
      conteo[f.final] = (conteo[f.final] ?? 0) + 1;
      if (PROBLEMAS.includes(f.final) && f.motivo) motivos.set(f.motivo, (motivos.get(f.motivo) ?? 0) + 1);
    }
    this.conteo = conteo;
    this.problemas = [...motivos].map(([motivo, cantidad]) => ({ motivo, cantidad })).sort((a, b) => b.cantidad - a.cantidad);
    this.aMatricular = (conteo.PROMOVIDO ?? 0) + (conteo.REPITE ?? 0);
    this.armarGrupos();
  }

  private pasaFiltro(f: FilaVista): boolean {
    if (this.grupoFiltro && f.grupo !== this.grupoFiltro) return false;
    if (this.filtro === 'problemas') {
      if (!PROBLEMAS.includes(f.final)) return false;
      if (this.motivoFiltro && f.motivo !== this.motivoFiltro) return false;
    } else if (this.filtro !== 'todos' && f.final !== this.filtro) return false;
    const texto = this.busqueda.trim().toLowerCase();
    return !texto || `${f.nombre} ${f.codigo ?? ''}`.toLowerCase().includes(texto);
  }

  private armarGrupos(): void {
    const porClave = new Map<string, Grupo>();
    for (const f of this.filas) {
      let g = porClave.get(f.grupo);
      if (!g) {
        g = { clave: f.grupo, titulo: `${f.grado_origen} "${f.seccion_origen}"`, destino: null, filas: [], total: 0, conProblemas: 0 };
        porClave.set(f.grupo, g);
      }
      g.total++;
      if (PROBLEMAS.includes(f.final)) g.conProblemas++;
      if (!g.destino && f.final === 'PROMOVIDO') g.destino = f.destinoTexto;
      if (this.pasaFiltro(f)) g.filas.push(f);
    }
    this.grupos = [...porClave.values()].filter(g => g.filas.length);
  }

  /** Al filtrar o buscar, los grupos con resultados se abren solos. */
  get filtrando(): boolean {
    return this.filtro !== 'todos' || !!this.busqueda.trim() || !!this.grupoFiltro;
  }


  aplicarFiltros(): void {
    if (this.filtro !== 'problemas') this.motivoFiltro = null;
    this.armarGrupos();
  }

  verProblema(motivo: string): void {
    this.filtro = 'problemas';
    this.motivoFiltro = motivo;
    this.armarGrupos();
  }

  limpiarFiltros(): void {
    this.filtro = 'todos';
    this.motivoFiltro = null;
    this.grupoFiltro = '';
    this.busqueda = '';
    this.armarGrupos();
  }

  // ===== Grupos =====

  abierto(g: Grupo): boolean {
    return this.filtrando || this.abiertos.has(g.clave);
  }

  alternarGrupo(g: Grupo): void {
    if (this.abiertos.has(g.clave)) this.abiertos.delete(g.clave);
    else this.abiertos.add(g.clave);
  }

  abrirTodos(abrir: boolean): void {
    this.abiertos = new Set(abrir ? this.grupos.map(g => g.clave) : []);
  }

  porClave(_: number, g: Grupo): string {
    return g.clave;
  }

  porId(_: number, f: FilaVista): number {
    return f.id_estudiante;
  }

  // ===== Decisiones =====

  /** Aplica la decisión a las filas que la admiten (PASA = volver a lo propuesto). */
  private decidirVarias(filas: FilaVista[], d: Decision): number {
    let cambiadas = 0;
    for (const f of filas) {
      if (!f.opciones.includes(d) && !(d === 'PASA' && f.decision)) continue;
      f.decision = d === 'PASA' ? null : d;
      this.calcular(f);
      cambiadas++;
    }
    this.recalcular();
    return cambiadas;
  }

  decidir(f: FilaVista, d: Decision | null): void {
    this.decidirVarias([f], d ?? 'PASA');
  }

  decidirGrupo(g: Grupo, d: Decision): void {
    this.decidirVarias(this.filas.filter(f => f.grupo === g.clave), d);
  }

  decidirSeleccion(d: Decision): void {
    this.decidirVarias(this.filas.filter(f => this.seleccion.has(f.id_estudiante)), d);
    this.seleccion.clear();
  }

  valorDecision(f: FilaVista): Decision | null {
    return f.decision ?? (f.situacion === 'PROMOVIDO' ? 'PASA' : null);
  }

  // ===== Selección =====

  alternarSeleccion(f: FilaVista): void {
    if (this.seleccion.has(f.id_estudiante)) this.seleccion.delete(f.id_estudiante);
    else this.seleccion.add(f.id_estudiante);
  }

  seleccionables(g: Grupo): FilaVista[] {
    return g.filas.filter(f => f.opciones.length || f.decision);
  }

  grupoSeleccionado(g: Grupo): boolean {
    const filas = this.seleccionables(g);
    return filas.length > 0 && filas.every(f => this.seleccion.has(f.id_estudiante));
  }

  seleccionarGrupo(g: Grupo, marcar: boolean): void {
    this.seleccionables(g).forEach(f => marcar ? this.seleccion.add(f.id_estudiante) : this.seleccion.delete(f.id_estudiante));
  }

  // ===== Confirmar (por lotes) =====

  promover(): void {
    if (!this.vista || this.promoviendo || this.aMatricular === 0) return;
    const destino = this.vista.destino.anio;
    Swal.fire({
      icon: 'question',
      title: `¿Matricular ${this.aMatricular} alumno(s) en ${destino}?`,
      text: 'Se crean sus matrículas en el nuevo período (y sus cobros, si el nivel tiene plan de costos). '
        + `Las matrículas de ${this.vista.origen.anio} no cambian.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, matricular',
      cancelButtonText: 'Cancelar',
    }).then(r => { if (r.isConfirmed) this.matricularPorLotes(); });
  }

  private matricularPorLotes(): void {
    const ids = this.filas.filter(f => f.final === 'PROMOVIDO' || f.final === 'REPITE').map(f => f.id_estudiante);
    const repiten = this.filas.filter(f => f.decision === 'REPITE').map(f => f.id_estudiante);
    const noContinuan = this.filas.filter(f => f.decision === 'NO_CONTINUA').map(f => f.id_estudiante);
    const lotes: number[][] = [];
    for (let i = 0; i < ids.length; i += TAMANO_LOTE) lotes.push(ids.slice(i, i + TAMANO_LOTE));

    this.promoviendo = true;
    this.progreso = { hechos: 0, total: ids.length };
    this.cdr.detectChanges();

    const resultados: ResultadoPromocion[] = [];
    from(lotes).pipe(
      concatMap(lote => this.periodoService.promover(this.data.periodo.id_periodo,
        { desde: this.idOrigen, repiten, no_continuan: noContinuan, alumnos: lote }).pipe(
        tap(res => {
          resultados.push(res);
          this.progreso.hechos += lote.length;
          this.cdr.detectChanges();
        }),
      )),
      toArray(),
    ).subscribe({
      next: () => {
        this.promoviendo = false;
        const total = this.sumar(resultados);
        this.dialogRef.close(total);
        Swal.fire({
          icon: total.sin_plan_de_costos ? 'warning' : 'success',
          title: `${total.matriculados} alumno(s) matriculados en ${this.vista!.destino.anio}`,
          text: `Pasan de grado: ${this.conteo.PROMOVIDO ?? 0} · Repiten: ${this.conteo.REPITE ?? 0} · Egresan: ${this.conteo.EGRESA ?? 0}.`
            + (total.cobros_generados ? ` Se generaron ${total.cobros_generados} cobros.` : '')
            + (total.sin_plan_de_costos ? ` ${total.sin_plan_de_costos} alumno(s) son de un nivel sin plan de costos: sus cobros se generan desde Pagos.` : ''),
        });
      },
      error: (err) => {
        // Lo hecho queda hecho (cada lote es todo o nada); al reintentar, los ya matriculados se saltan.
        this.promoviendo = false;
        const hechos = this.sumar(resultados).matriculados;
        Swal.fire({
          icon: 'error',
          title: 'La promoción se detuvo',
          text: `${mensajeErrorHttp(err, 'Ocurrió un error.')} Se matricularon ${hechos} de ${ids.length} alumnos. `
            + 'Puedes volver a confirmar: los que ya quedaron matriculados no se duplican.',
        });
        this.cargar();
      },
    });
  }

  private sumar(resultados: ResultadoPromocion[]): ResultadoPromocion {
    return resultados.reduce((acc, r) => ({
      ...acc, matriculados: acc.matriculados + r.matriculados, cobros_generados: acc.cobros_generados + r.cobros_generados,
      sin_plan_de_costos: acc.sin_plan_de_costos + r.sin_plan_de_costos,
    }), {
      origen: this.vista!.origen, destino: this.vista!.destino, matriculados: 0, promovidos: this.conteo.PROMOVIDO ?? 0,
      repiten: this.conteo.REPITE ?? 0, egresan: this.conteo.EGRESA ?? 0, cobros_generados: 0, sin_plan_de_costos: 0,
      no_matriculados: [],
    } as ResultadoPromocion);
  }

  get porcentaje(): number {
    return this.progreso.total ? Math.round((this.progreso.hechos / this.progreso.total) * 100) : 0;
  }

  cerrar(): void {
    if (!this.promoviendo) this.dialogRef.close(null);
  }
}
