import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { AcademicoService } from '../../services/academico';
import { ReporteService } from '../../services/reporte';
import { AccesoService } from '../../services/acceso';
import { CatalogoCurso, CatalogoGrado, CatalogoSeccion } from '../../models/academico.model';
import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';
import {
  BimestreReporte,
  CatalogoItem,
  EstadoAsistencia,
  EstadoPagoReporte,
  FilaAsistenciaReporte,
  FilaNotaReporte,
  FilaPagoReporte,
  ResumenAsistenciaAlumno,
  ResumenPagos,
  TipoPagoReporte
} from '../../models/reporte.model';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';

type Pestana = 'asistencia' | 'pagos' | 'notas';

const ESTADOS_ASISTENCIA: { value: EstadoAsistencia; label: string }[] = [
  { value: 'ASISTIO', label: 'Asistió' },
  { value: 'FALTA', label: 'Falta' },
  { value: 'TARDANZA', label: 'Tardanza' },
  { value: 'JUSTIFICADO', label: 'Justificado' },
];

const TIPOS_PAGO: { value: TipoPagoReporte; label: string }[] = [
  { value: 'PENSION', label: 'Pensión' },
  { value: 'MATRICULA', label: 'Matrícula' },
  { value: 'OTRO', label: 'Otro' },
];

const ESTADOS_PAGO: { value: EstadoPagoReporte; label: string }[] = [
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'PAGADO', label: 'Pagado' },
  { value: 'ANULADO', label: 'Anulado' },
];

const BIMESTRES: { value: BimestreReporte; label: string }[] = [
  { value: 'I', label: 'Bimestre I' },
  { value: 'II', label: 'Bimestre II' },
  { value: 'III', label: 'Bimestre III' },
  { value: 'IV', label: 'Bimestre IV' },
];

function hoyIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function haceDiasIso(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-lista-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, Paginador, EstadoGrilla],
  templateUrl: './lista-reportes.html',
  styleUrl: './lista-reportes.css'
})
export class ListaReportes implements OnInit {

  // Paginación de cada tabla de resultados (solo visual; la exportación a Excel trae todo).
  pagAsistencia = new Paginacion();
  pagPagos = new Paginacion();
  pagNotas = new Paginacion();

  private academicoService = inject(AcademicoService);
  private reporteService = inject(ReporteService);
  // El reporte de pagos es información económica: solo para ADMIN (el backend también lo exige).
  readonly esAdmin = inject(AccesoService).esAdmin;
  private cdr = inject(ChangeDetectorRef);
  private alcanceDocente = inject(AlcanceDocenteService);

  // Un DOCENTE solo ve en los filtros los grados / secciones donde dicta y los que tutorea (los
  // reportes son de solo lectura; el backend aplica la misma regla). Otros roles: sin restricción.
  private alcance = AlcanceFiltros.sinRestriccion();

  readonly estadosAsistencia = ESTADOS_ASISTENCIA;
  readonly tiposPago = TIPOS_PAGO;
  readonly estadosPago = ESTADOS_PAGO;
  readonly bimestres = BIMESTRES;
  readonly TODAS = 0; // sentinel para "Todas las secciones"

  pestanaActiva: Pestana = 'asistencia';

  cambiarPestana(p: Pestana): void {
    this.pestanaActiva = p;
  }

  // ===== Catálogo =====
  cargandoCatalogo = true;
  errorCatalogo = '';
  periodosDisponibles: CatalogoItem[] = [];
  nivelesDisponibles: CatalogoItem[] = [];
  cursosDisponibles: CatalogoCurso[] = [];
  private cursosRaw: CatalogoCurso[] = [];
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];

  // OJO: estos NO se llaman desde las plantillas (ligarlos directo a un *ngFor crea un array
  // nuevo en cada ciclo de detección de cambios y produce NG0103 "Infinite change detection").
  // Se usan solo para rellenar las listas cacheadas (gradosXxx/seccionesXxx) en los manejadores
  // de cambio de nivel/grado de cada pestaña.
  private calcularGrados(idNivel: number | null): CatalogoItem[] {
    if (idNivel == null) return [];
    const permitidos = this.alcance.grados(null, true);
    return this.gradosRaw
      .filter(g => g.id_level === idNivel && (!permitidos || permitidos.has(g.id)))
      .map(g => ({ id: g.id, nombre: g.nombre }));
  }

  private calcularSecciones(idGrado: number | null): CatalogoItem[] {
    if (idGrado == null) return [];
    const permitidas = this.alcance.secciones(null, idGrado, true);
    return this.seccionesRaw
      .filter(s => s.id_grado === idGrado && (!permitidas || permitidas.has(s.id)))
      .map(s => ({
        id: s.id,
        nombre: this.alcance.soloTutoria(null, idGrado, s.id) ? `${s.nombre} (tutoría)` : s.nombre,
      }));
  }

  ngOnInit(): void {
    this.cargarCatalogo();
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';
    forkJoin({
      periodos: this.academicoService.getPeriodos(),
      niveles: this.academicoService.getNiveles(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      cursos: this.academicoService.getCursos(),
      alcance: this.alcanceDocente.cargar()
    }).subscribe({
      next: ({ periodos, niveles, grados, secciones, cursos, alcance }) => {
        this.alcance = alcance;
        this.periodosDisponibles = periodos ?? [];
        this.gradosRaw = grados ?? [];
        this.seccionesRaw = secciones ?? [];
        // Docente: solo niveles con algún grado donde dicta o es tutor; los cursos de la pestaña Notas
        // se calculan según el grado / sección elegidos (ver actualizarCursosNotas).
        const gradosPermitidos = alcance.grados(null, true);
        this.nivelesDisponibles = (niveles ?? []).filter(n =>
          !gradosPermitidos || this.gradosRaw.some(g => g.id_level === n.id && gradosPermitidos.has(g.id)));
        this.cursosRaw = cursos ?? [];
        this.actualizarCursosNotas();

        const actual = this.academicoService.periodoActual(this.periodosDisponibles)?.id ?? null;
        for (const filtros of [this.fAsistencia, this.fPagos, this.fNotas]) {
          if (filtros.id_periodo == null) filtros.id_periodo = actual;
        }

        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo para los reportes.');
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Asistencia =====
  fAsistencia = {
    id_periodo: null as number | null,
    id_nivel: null as number | null,
    id_grado: null as number | null,
    id_seccion: null as number | null,
    estado: '' as EstadoAsistencia | '',
    fecha_inicio: haceDiasIso(30),
    fecha_fin: hoyIso()
  };

  cargandoAsistencia = false;
  errorAsistencia = '';
  exportandoAsistencia = false;
  filasAsistencia: FilaAsistenciaReporte[] = [];
  resumenAsistencia: ResumenAsistenciaAlumno[] = [];
  buscadoAsistencia = false;

  // Listas cacheadas para los <select> de Grado/Sección (ver nota en calcularGrados/calcularSecciones)
  gradosAsistencia: CatalogoItem[] = [];
  seccionesAsistencia: CatalogoItem[] = [];

  get promedioAsistenciaGeneral(): number | null {
    if (this.resumenAsistencia.length === 0) return null;
    const suma = this.resumenAsistencia.reduce((a, r) => a + r.porcentaje_asistencia, 0);
    return Math.round((suma / this.resumenAsistencia.length) * 10) / 10;
  }

  onNivelAsistenciaChange(): void {
    this.fAsistencia.id_grado = null;
    this.fAsistencia.id_seccion = null;
    this.gradosAsistencia = this.calcularGrados(this.fAsistencia.id_nivel);
    this.seccionesAsistencia = [];
  }

  onGradoAsistenciaChange(): void {
    this.fAsistencia.id_seccion = null;
    this.seccionesAsistencia = this.calcularSecciones(this.fAsistencia.id_grado);
  }

  private filtrosAsistencia() {
    return {
      id_periodo: this.fAsistencia.id_periodo!,
      id_grado: this.fAsistencia.id_grado || null,
      id_seccion: this.fAsistencia.id_seccion || null,
      estado: this.fAsistencia.estado || null,
      fecha_inicio: this.fAsistencia.fecha_inicio || null,
      fecha_fin: this.fAsistencia.fecha_fin || null
    };
  }

  generarAsistencia(): void {
    if (!this.fAsistencia.id_periodo) {
      Swal.fire({ icon: 'info', title: 'Selecciona un período', timer: 1800, showConfirmButton: false });
      return;
    }

    this.cargandoAsistencia = true;
    this.buscadoAsistencia = true;
    this.errorAsistencia = '';
    this.reporteService.obtenerAsistencia(this.filtrosAsistencia()).subscribe({
      next: (resp) => {
        this.filasAsistencia = resp.data?.filas ?? [];
        this.resumenAsistencia = resp.data?.resumen ?? [];
        this.cargandoAsistencia = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoAsistencia = false;
        this.errorAsistencia = notificarErrorCarga(err, 'No se pudo generar el reporte de asistencia.');
        this.cdr.detectChanges();
      }
    });
  }

  exportarAsistencia(): void {
    if (!this.fAsistencia.id_periodo) {
      Swal.fire({ icon: 'info', title: 'Selecciona un período primero', timer: 1800, showConfirmButton: false });
      return;
    }

    this.exportandoAsistencia = true;
    this.reporteService.exportarAsistencia(this.filtrosAsistencia()).subscribe({
      next: (blob) => {
        this.exportandoAsistencia = false;
        this.reporteService.descargar(blob, `reporte_asistencia_${hoyIso()}.xlsx`);
      },
      error: (err) => {
        this.exportandoAsistencia = false;
        notificarErrorAccion(err, 'No se pudo exportar');
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Pagos =====
  fPagos = {
    id_periodo: null as number | null,
    id_nivel: null as number | null,
    id_grado: null as number | null,
    id_seccion: null as number | null,
    tipo: '' as TipoPagoReporte | '',
    estado: '' as EstadoPagoReporte | '',
    fecha_inicio: null as string | null,
    fecha_fin: null as string | null
  };

  cargandoPagos = false;
  errorPagos = '';
  exportandoPagos = false;
  filasPagos: FilaPagoReporte[] = [];
  resumenPagos: ResumenPagos | null = null;
  buscadoPagos = false;

  gradosPagos: CatalogoItem[] = [];
  seccionesPagos: CatalogoItem[] = [];

  onNivelPagosChange(): void {
    this.fPagos.id_grado = null;
    this.fPagos.id_seccion = null;
    this.gradosPagos = this.calcularGrados(this.fPagos.id_nivel);
    this.seccionesPagos = [];
  }

  onGradoPagosChange(): void {
    this.fPagos.id_seccion = null;
    this.seccionesPagos = this.calcularSecciones(this.fPagos.id_grado);
  }

  private filtrosPagos() {
    return {
      id_periodo: this.fPagos.id_periodo || null,
      id_grado: this.fPagos.id_grado || null,
      id_seccion: this.fPagos.id_seccion || null,
      tipo: this.fPagos.tipo || null,
      estado: this.fPagos.estado || null,
      fecha_inicio: this.fPagos.fecha_inicio || null,
      fecha_fin: this.fPagos.fecha_fin || null
    };
  }

  generarPagos(): void {
    this.cargandoPagos = true;
    this.buscadoPagos = true;
    this.errorPagos = '';
    this.reporteService.obtenerPagos(this.filtrosPagos()).subscribe({
      next: (resp) => {
        this.filasPagos = resp.data?.filas ?? [];
        this.resumenPagos = resp.data?.resumen ?? null;
        this.cargandoPagos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoPagos = false;
        this.errorPagos = notificarErrorCarga(err, 'No se pudo generar el reporte de pagos.');
        this.cdr.detectChanges();
      }
    });
  }

  exportarPagos(): void {
    this.exportandoPagos = true;
    this.reporteService.exportarPagos(this.filtrosPagos()).subscribe({
      next: (blob) => {
        this.exportandoPagos = false;
        this.reporteService.descargar(blob, `reporte_pagos_${hoyIso()}.xlsx`);
      },
      error: (err) => {
        this.exportandoPagos = false;
        notificarErrorAccion(err, 'No se pudo exportar');
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Notas =====
  fNotas = {
    id_periodo: null as number | null,
    id_nivel: null as number | null,
    id_grado: null as number | null,
    id_seccion: this.TODAS as number,
    id_curso: null as number | null,
    bimestre: null as BimestreReporte | null
  };

  cargandoNotas = false;
  errorNotas = '';
  exportandoNotas = false;
  filasNotas: FilaNotaReporte[] = [];
  buscadoNotas = false;

  gradosNotas: CatalogoItem[] = [];
  seccionesNotas: CatalogoItem[] = [];

  onNivelNotasChange(): void {
    this.fNotas.id_grado = null;
    this.fNotas.id_seccion = this.TODAS;
    this.gradosNotas = this.calcularGrados(this.fNotas.id_nivel);
    this.seccionesNotas = [];
    this.actualizarCursosNotas();
  }

  onGradoNotasChange(): void {
    this.fNotas.id_seccion = this.TODAS;
    this.seccionesNotas = this.calcularSecciones(this.fNotas.id_grado);
    this.actualizarCursosNotas();
  }

  onSeccionNotasChange(): void {
    this.actualizarCursosNotas();
  }

  /**
   * Cursos del reporte de notas. Docente: los que dicta en el grado / sección elegidos y, si es
   * tutor de alguna de esas secciones, todos. Sin grado elegido: los que dicta en cualquier grupo
   * (o todos, si tutorea alguna sección). Otros roles: todos.
   */
  private actualizarCursosNotas(): void {
    let permitidos: Set<number> | null;
    if (!this.alcance.restringido) {
      permitidos = null;
    } else if (this.fNotas.id_grado == null) {
      permitidos = this.alcance.tieneTutorias ? null : this.alcance.cursosAsignados();
    } else {
      const secciones = this.fNotas.id_seccion === this.TODAS
        ? this.seccionesNotas.map(s => s.id)
        : [this.fNotas.id_seccion];
      permitidos = this.alcance.cursos(null, this.fNotas.id_grado, secciones, true);
    }
    this.cursosDisponibles = this.cursosRaw.filter(c => !permitidos || permitidos.has(c.id));
    if (this.fNotas.id_curso != null && !this.cursosDisponibles.some(c => c.id === this.fNotas.id_curso)) {
      this.fNotas.id_curso = null;
    }
  }

  get filtrosNotasCompletos(): boolean {
    return !!(this.fNotas.id_periodo && this.fNotas.id_grado && this.fNotas.id_curso && this.fNotas.bimestre);
  }

  private filtrosNotas() {
    return {
      id_periodo: this.fNotas.id_periodo!,
      id_grado: this.fNotas.id_grado!,
      id_seccion: this.fNotas.id_seccion === this.TODAS ? null : this.fNotas.id_seccion,
      id_curso: this.fNotas.id_curso!,
      bimestre: this.fNotas.bimestre!
    };
  }

  generarNotas(): void {
    if (!this.filtrosNotasCompletos) {
      Swal.fire({ icon: 'info', title: 'Completa período, grado, curso y bimestre', timer: 2000, showConfirmButton: false });
      return;
    }

    this.cargandoNotas = true;
    this.buscadoNotas = true;
    this.errorNotas = '';
    this.reporteService.obtenerNotas(this.filtrosNotas()).subscribe({
      next: (resp) => {
        this.filasNotas = resp.data?.filas ?? [];
        this.cargandoNotas = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoNotas = false;
        this.errorNotas = notificarErrorCarga(err, 'No se pudo generar el reporte de notas.');
        this.cdr.detectChanges();
      }
    });
  }

  exportarNotas(): void {
    if (!this.filtrosNotasCompletos) {
      Swal.fire({ icon: 'info', title: 'Completa período, grado, curso y bimestre', timer: 2000, showConfirmButton: false });
      return;
    }

    this.exportandoNotas = true;
    this.reporteService.exportarNotas(this.filtrosNotas()).subscribe({
      next: (blob) => {
        this.exportandoNotas = false;
        this.reporteService.descargar(blob, `reporte_notas_${hoyIso()}.xlsx`);
      },
      error: (err) => {
        this.exportandoNotas = false;
        notificarErrorAccion(err, 'No se pudo exportar');
        this.cdr.detectChanges();
      }
    });
  }

  claseAsistencia(estado: string): string {
    switch (estado) {
      case 'ASISTIO': return 'chip-asistio';
      case 'FALTA': return 'chip-falta';
      case 'TARDANZA': return 'chip-tardanza';
      case 'JUSTIFICADO': return 'chip-justificado';
      default: return '';
    }
  }

  claseEstadoPago(estado: string): string {
    switch (estado) {
      case 'PAGADO': return 'chip-pagado';
      case 'PENDIENTE': return 'chip-pendiente';
      case 'ANULADO': return 'chip-anulado';
      default: return '';
    }
  }
}
