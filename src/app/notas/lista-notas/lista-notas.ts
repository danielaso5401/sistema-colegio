import { Component, ChangeDetectorRef, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { distinctUntilChanged, forkJoin, map, Observable } from 'rxjs';

import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

import Swal from 'sweetalert2';

import { AcademicoService } from '../../services/academico';
import { NotaService } from '../../services/nota';
import { NotaRealtimeService } from '../../services/nota-realtime';
import { CatalogoCurso, CatalogoGrado, CatalogoSeccion } from '../../models/academico.model';
import { EstadoConexion } from '../../models/asistencia.model';
import {
  Bimestre,
  CatalogoItem,
  ComponenteGrupo,
  FiltrosGrupoNotas,
  NotaGrupoBulkPayload,
  ParametrosActa,
  RegistroNotaGrupo,
  RegistroNotaRealtime
} from '../../models/nota.model';
import {
  ConfigurarEvaluaciones,
  ConfigurarEvaluacionesData
} from '../modales/configurar-evaluaciones/configurar-evaluaciones';
import { NotasAlumno, NotasAlumnoData } from '../modales/notas-alumno/notas-alumno';
import { NotasPorAlumno } from '../notas-por-alumno/notas-por-alumno';
import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { mensajeErrorHttp, notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';

const NOTA_APROBATORIA = 11;

@Component({
  selector: 'app-lista-notas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    Paginador,
    NotasPorAlumno,
    EstadoGrilla
  ],
  templateUrl: './lista-notas.html',
  styleUrl: './lista-notas.css'
})
export class ListaNotas implements OnInit {

  // Pestaña activa: registro de notas por curso (grilla) o consulta de las notas de un alumno.
  vista: 'curso' | 'alumno' = 'curso';

  // Paginación de la grilla (solo visual: guardar y los KPIs usan todas las filas).
  pag = new Paginacion(25);

  private fb = inject(FormBuilder);
  private academicoService = inject(AcademicoService);
  private notaService = inject(NotaService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private realtime = inject(NotaRealtimeService);
  private dialog = inject(MatDialog);
  private alcanceDocente = inject(AlcanceDocenteService);

  // Un DOCENTE solo ve en los filtros sus grados / secciones / cursos (y las secciones que tutorea,
  // para consultar notas en solo lectura). Otros roles: sin restricción.
  private alcance = AlcanceFiltros.sinRestriccion();
  private nivelesRaw: CatalogoItem[] = [];
  private cursosRaw: CatalogoCurso[] = [];

  readonly bimestresDisponibles: { value: Bimestre; label: string }[] = [
    { value: 'I', label: 'Bimestre I' },
    { value: 'II', label: 'Bimestre II' },
    { value: 'III', label: 'Bimestre III' },
    { value: 'IV', label: 'Bimestre IV' }
  ];

  // Sentinel para "Todas las secciones" en el select (0 nunca es un id real de sección)
  readonly TODAS_SECCIONES = 0;

  // Componentes del grupo actual (los define la configuración de pesos del curso y bimestre)
  componentesActuales: ComponenteGrupo[] = [];
  // true si el curso/bimestre ya tiene pesos configurados (si no, el promedio es simple)
  configurada = false;
  // true si el acta de este grupo ya está cerrada: las notas quedan de solo lectura
  actaCerrada = false;
  cerrandoActa = false;

  // Tiempo real (WebSocket): estado de la conexión y filas recién actualizadas por otro cliente
  estadoConexion: EstadoConexion = 'desconectado';
  filasActualizadas = new Set<number>();
  private timerResaltado?: ReturnType<typeof setTimeout>;

  get etiquetaConexion(): string {
    switch (this.estadoConexion) {
      case 'conectado': return 'En vivo';
      case 'conectando': return 'Conectando...';
      default: return 'Sin conexión en vivo';
    }
  }

  // Texto de la fórmula ponderada que se muestra al pie, p. ej. "EC1 × 20% + EC2 × 30% + EXAMEN × 50%"
  get formulaPonderada(): string {
    return this.componentesActuales
      .map(c => `${c.codigo} × ${c.peso ?? 0}%`)
      .join(' + ');
  }

  get seccionEsUnica(): boolean {
    return this.filtrosForm.value.seccion !== this.TODAS_SECCIONES;
  }

  // Catálogo real: Niveles (global) y Períodos (multi-tenant) son independientes entre sí;
  // Grado depende de Nivel (id_level) y Sección depende de Grado (id_grado). Curso es independiente.
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];
  cargandoCatalogo = false;
  errorCatalogo = '';

  periodosDisponibles: CatalogoItem[] = [];
  nivelesDisponibles: CatalogoItem[] = [];
  gradosDisponibles: CatalogoItem[] = [];
  seccionesDisponibles: CatalogoItem[] = [];
  cursosDisponibles: CatalogoCurso[] = [];

  filtrosForm = this.fb.group({
    periodo: [null as number | null, Validators.required],
    nivel: [null as number | null, Validators.required],
    grado: [{ value: null as number | null, disabled: true }, Validators.required],
    seccion: [{ value: null as number | null, disabled: true }, Validators.required],
    curso: [null as number | null, Validators.required],
    bimestre: [null as Bimestre | null, Validators.required]
  });

  filasForm: FormArray<FormGroup> = this.fb.array<FormGroup>([]);
  busquedaLocal = '';

  cargandoGrupo = false;
  errorGrupo = '';
  guardando = false;

  ngOnInit(): void {
    this.cargarCatalogo();

    const gradoCtrl = this.filtrosForm.get('grado')!;
    const seccionCtrl = this.filtrosForm.get('seccion')!;

    this.filtrosForm.get('periodo')!.valueChanges.pipe(distinctUntilChanged()).subscribe(() => {
      this.aplicarAlcanceNiveles();
      this.limpiarResultados();
    });
    this.filtrosForm.get('curso')!.valueChanges.pipe(distinctUntilChanged()).subscribe(() => this.limpiarResultados());
    this.filtrosForm.get('bimestre')!.valueChanges.pipe(distinctUntilChanged()).subscribe(() => this.limpiarResultados());

    this.filtrosForm.get('nivel')!.valueChanges.pipe(distinctUntilChanged()).subscribe((nivel) => {
      this.filtrosForm.patchValue({ grado: null, seccion: null }, { emitEvent: false });
      seccionCtrl.disable({ emitEvent: false });

      if (nivel == null) {
        gradoCtrl.disable({ emitEvent: false });
        this.gradosDisponibles = [];
      } else {
        gradoCtrl.enable({ emitEvent: false });
        const permitidos = this.alcance.grados(this.filtrosForm.value.periodo ?? null, true);
        this.gradosDisponibles = this.gradosRaw
          .filter(g => g.id_level === nivel && (!permitidos || permitidos.has(g.id)))
          .map(g => ({ id: g.id, nombre: g.nombre }));
      }
      this.seccionesDisponibles = [];
      this.actualizarCursos();

      this.limpiarResultados();
      this.autoSeleccionar('grado', this.gradosDisponibles);
    });

    gradoCtrl.valueChanges.pipe(distinctUntilChanged()).subscribe((grado) => {
      this.filtrosForm.patchValue({ seccion: null }, { emitEvent: false });

      if (grado == null) {
        seccionCtrl.disable({ emitEvent: false });
        this.seccionesDisponibles = [];
      } else {
        seccionCtrl.enable({ emitEvent: false });
        const periodo = this.filtrosForm.value.periodo ?? null;
        const permitidas = this.alcance.secciones(periodo, grado, true);
        this.seccionesDisponibles = this.seccionesRaw
          .filter(s => s.id_grado === grado && (!permitidas || permitidas.has(s.id)))
          .map(s => ({
            id: s.id,
            // Las que solo tutorea se marcan: ahí puede consultar notas, no editarlas.
            nombre: this.alcance.soloTutoria(periodo, grado, s.id) ? `${s.nombre} (tutoría · solo lectura)` : s.nombre,
          }));
      }
      this.actualizarCursos();

      this.limpiarResultados();
      this.autoSeleccionar('seccion', this.seccionesDisponibles);
    });

    seccionCtrl.valueChanges.pipe(distinctUntilChanged()).subscribe(() => {
      this.actualizarCursos();
      this.limpiarResultados();
    });

    this.iniciarTiempoReal();
  }

  // ===== Filtros según lo asignado al docente =====

  /** Niveles con algún grado permitido en el período elegido; si hay uno solo, se elige solo. */
  private aplicarAlcanceNiveles(): void {
    const permitidos = this.alcance.grados(this.filtrosForm.value.periodo ?? null, true);
    this.nivelesDisponibles = !permitidos ? this.nivelesRaw : this.nivelesRaw.filter(n =>
      this.gradosRaw.some(g => g.id_level === n.id && permitidos.has(g.id)));

    const nivel = this.filtrosForm.value.nivel;
    if (nivel != null && !this.nivelesDisponibles.some(n => n.id === nivel)) {
      this.filtrosForm.get('nivel')!.setValue(null);
    }
    this.autoSeleccionar('nivel', this.nivelesDisponibles);
  }

  /** Cursos del grupo elegido: los que dicta ahí, o todos si es tutor (para consultar). */
  private actualizarCursos(): void {
    const { periodo, grado, seccion } = this.filtrosForm.getRawValue();
    if (!this.alcance.restringido) {
      this.cursosDisponibles = this.cursosRaw;
    } else if (grado == null || seccion == null) {
      this.cursosDisponibles = [];
    } else {
      const secciones = seccion === this.TODAS_SECCIONES ? this.seccionesDisponibles.map(s => s.id) : [seccion];
      const permitidos = this.alcance.cursos(periodo ?? null, grado, secciones, true);
      this.cursosDisponibles = this.cursosRaw.filter(c => !permitidos || permitidos.has(c.id));
    }

    const curso = this.filtrosForm.value.curso;
    if (curso != null && !this.cursosDisponibles.some(c => c.id === curso)) {
      this.filtrosForm.patchValue({ curso: null });
    }
    if (this.alcance.restringido) this.autoSeleccionar('curso', this.cursosDisponibles);
  }

  /** Si el docente tiene una sola opción en un filtro, se selecciona sola. */
  private autoSeleccionar(campo: 'nivel' | 'grado' | 'seccion' | 'curso', opciones: { id: number }[]): void {
    const control = this.filtrosForm.get(campo)!;
    if (this.alcance.restringido && opciones.length === 1 && control.value == null && control.enabled) {
      control.setValue(opciones[0].id);
    }
  }

  // ===== Tiempo real (WebSocket ws/grades/) =====

  private iniciarTiempoReal(): void {
    this.destroyRef.onDestroy(() => clearTimeout(this.timerResaltado));

    this.realtime.estado$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(estado => {
      this.estadoConexion = estado;
      this.cdr.markForCheck();
    });

    this.realtime.cambios$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(evento => {
      this.aplicarCambiosRemotos(evento.registros);
    });
  }

  // Fusiona en pantalla las notas que otro cliente acaba de guardar para el mismo curso/bimestre.
  // Las filas con ediciones locales sin guardar NO se pisan: el usuario las guarda o descarta él.
  private aplicarCambiosRemotos(registros: RegistroNotaRealtime[]): void {
    const cursoActual = this.filtrosForm.value.curso;
    const bimestreActual = this.filtrosForm.value.bimestre;
    const codigos = this.componentesActuales.map(c => c.codigo);
    let filasCambiadas = false;
    let conflictos = 0;

    registros.forEach(r => {
      if (r.id_curso !== cursoActual || r.bimestre !== bimestreActual) return;
      if (!codigos.includes(r.tipo_evaluacion)) return;

      const fila = this.filasForm.controls.find(f => f.value.id_matricula === r.id_matricula);
      if (!fila) return;

      const componenteCtrl = this.notaCtrl(fila, r.tipo_evaluacion);
      if (!componenteCtrl) return;

      const notaNumerica = r.nota !== null ? Number(r.nota) : null;

      if (!componenteCtrl.dirty) {
        componenteCtrl.get('id_nota')!.setValue(r.id_nota);
        componenteCtrl.get('nota')!.setValue(notaNumerica);
        componenteCtrl.markAsPristine();
        this.filasActualizadas.add(r.id_matricula);
        filasCambiadas = true;
      } else if (componenteCtrl.value.nota !== notaNumerica) {
        conflictos++;
      }
    });

    if (filasCambiadas) {
      clearTimeout(this.timerResaltado);
      this.timerResaltado = setTimeout(() => {
        this.filasActualizadas.clear();
        this.cdr.detectChanges();
      }, 2600);
    }

    if (conflictos > 0) {
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'info',
        title: `${conflictos} alumno(s) cambiaron en otro lado; se conservan tus ediciones sin guardar.`,
        showConfirmButton: false,
        timer: 3500
      });
    }

    this.cdr.detectChanges();
  }

  // ===== Ruta de contexto (breadcrumb) =====

  get mostrarContexto(): boolean {
    return this.filtrosForm.valid;
  }

  get periodoSeleccionadoNombre(): string {
    return this.periodosDisponibles.find(p => p.id === this.filtrosForm.value.periodo)?.nombre ?? '';
  }

  get nivelSeleccionadoNombre(): string {
    return this.nivelesDisponibles.find(n => n.id === this.filtrosForm.value.nivel)?.nombre ?? '';
  }

  get gradoSeleccionadoNombre(): string {
    return this.gradosDisponibles.find(g => g.id === this.filtrosForm.value.grado)?.nombre ?? '';
  }

  get seccionSeleccionadaNombre(): string {
    const seccion = this.filtrosForm.value.seccion;
    if (seccion === this.TODAS_SECCIONES) return 'Todas';
    return this.seccionesDisponibles.find(s => s.id === seccion)?.nombre ?? '';
  }

  get cursoSeleccionadoNombre(): string {
    return this.cursosDisponibles.find(c => c.id === this.filtrosForm.value.curso)?.nombre ?? '';
  }

  get bimestreSeleccionadoNombre(): string {
    return this.bimestresDisponibles.find(b => b.value === this.filtrosForm.value.bimestre)?.label ?? '';
  }

  // Texto de ayuda para el candado que se muestra sobre un campo aún bloqueado
  tooltipBloqueo(campo: 'grado' | 'seccion'): string {
    switch (campo) {
      case 'grado': return 'Primero selecciona un nivel';
      case 'seccion': return 'Primero selecciona un grado';
    }
  }

  private limpiarResultados(): void {
    this.filasForm.clear();
    this.errorGrupo = '';
    this.busquedaLocal = '';
    this.componentesActuales = [];
    this.configurada = false;
    this.actaCerrada = false;
  }

  // ===== Catálogo (Período / Nivel / Grado / Sección / Curso) =====

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';

    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      cursos: this.academicoService.getCursos(),
      alcance: this.alcanceDocente.cargar()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones, cursos, alcance }) => {
        this.periodosDisponibles = periodos ?? [];
        this.nivelesRaw = niveles ?? [];
        this.nivelesDisponibles = this.nivelesRaw;
        this.cursosRaw = cursos ?? [];
        this.cursosDisponibles = this.cursosRaw;
        this.alcance = alcance;

        this.gradosRaw = grados ?? [];
        this.seccionesRaw = secciones ?? [];

        const periodoCtrl = this.filtrosForm.get('periodo')!;
        if (periodoCtrl.value == null) {
          periodoCtrl.setValue(this.academicoService.periodoActual(this.periodosDisponibles)?.id ?? null);
        }
        this.aplicarAlcanceNiveles();

        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo académico.');
        this.cdr.detectChanges();
      }
    });
  }

  // Arma los filtros para una sección puntual (útil al recorrer "Todas las secciones" una por una)
  private filtrosPara(seccionId: number): FiltrosGrupoNotas {
    const v = this.filtrosForm.value;
    return {
      period_id: v.periodo!,
      level_id: v.nivel!,
      grade_id: v.grado!,
      section_id: seccionId,
      course_id: v.curso!,
      bimestre: v.bimestre!
    };
  }

  seccionNombre(idSeccion: number): string {
    return this.seccionesDisponibles.find(s => s.id === idSeccion)?.nombre ?? '';
  }

  // ===== Listado de notas =====

  claseNota(nota: number | null | undefined): 'nota-ad' | 'nota-a' | 'nota-b' | 'nota-c' | 'nota-vacia' {
    if (nota === null || nota === undefined) return 'nota-vacia';
    if (nota >= 18) return 'nota-ad';
    if (nota >= 14) return 'nota-a';
    if (nota >= NOTA_APROBATORIA) return 'nota-b';
    return 'nota-c';
  }

  logroDeNota(nota: number | null): 'AD' | 'A' | 'B' | 'C' | '—' {
    if (nota === null || nota === undefined) return '—';
    if (nota >= 18) return 'AD';
    if (nota >= 14) return 'A';
    if (nota >= NOTA_APROBATORIA) return 'B';
    return 'C';
  }

  // Grupo de control de un componente (EC1, EC2, EXAMEN, ...) dentro de una fila
  notaCtrl(fila: AbstractControl, codigo: string): FormGroup | null {
    return (fila.get('notas')?.get(codigo) as FormGroup) ?? null;
  }

  private crearComponenteGroup(comp?: { id_nota: number | null; nota: number | null }): FormGroup {
    return this.fb.group({
      id_nota: [comp?.id_nota ?? null],
      nota: [comp?.nota ?? null, [Validators.min(0), Validators.max(20)]]
    });
  }

  // Código que lleva la observación visible: EXAMEN si existe, si no el último componente
  private get codigoObservacion(): string | null {
    const codigos = this.componentesActuales.map(c => c.codigo);
    if (codigos.includes('EXAMEN')) return 'EXAMEN';
    return codigos.length ? codigos[codigos.length - 1] : null;
  }

  private crearFilaForm(registro: RegistroNotaGrupo): FormGroup {
    const notas = this.fb.group({});
    this.componentesActuales.forEach(c => {
      notas.addControl(c.codigo, this.crearComponenteGroup(registro.notas[c.codigo]));
    });

    const observacion = registro.notas[this.codigoObservacion ?? '']?.observacion ?? null;

    return this.fb.group({
      id_matricula: [registro.id_matricula],
      id_estudiante: [registro.id_estudiante],
      id_seccion: [registro.id_seccion],
      codigo: [registro.codigo],
      nombres: [registro.nombres],
      apellidos: [registro.apellidos],
      foto: [registro.foto],
      notas,
      observacion: [observacion],
      solo_lectura: [registro.solo_lectura ?? false]
    });
  }

  // ===== Solo lectura (tutor de la sección que no dicta este curso) =====

  /** Todas las filas son solo de consulta: se ocultan guardar, cerrar acta y configurar pesos. */
  get todoSoloLectura(): boolean {
    return this.filasForm.length > 0 && this.filasForm.controls.every(f => f.value.solo_lectura);
  }

  /** Mezcla de secciones editables y de solo consulta ("Todas las secciones"). */
  get algunoSoloLectura(): boolean {
    return !this.todoSoloLectura && this.filasForm.controls.some(f => f.value.solo_lectura);
  }

  filaBloqueada(fila: AbstractControl): boolean {
    return this.actaCerrada || !!fila.value.solo_lectura;
  }

  // Promedio del alumno. Con pesos configurados: sum(nota × peso) / 100, solo si ya están todas
  // las notas (igual que el backend). Sin pesos: promedio simple de las notas registradas.
  promedioFila(fila: AbstractControl): number | null {
    const valores = this.componentesActuales.map(c => this.notaCtrl(fila, c.codigo)?.value?.nota);

    if (this.configurada) {
      if (valores.some(v => v === null || v === undefined)) return null;
      const suma = this.componentesActuales.reduce(
        (acc, c, i) => acc + Number(valores[i]) * (c.peso ?? 0), 0
      );
      return Math.round((suma / 100) * 100) / 100;
    }

    const presentes = valores.filter((n): n is number => n !== null && n !== undefined);
    if (presentes.length === 0) return null;
    return Math.round((presentes.reduce((a, b) => a + Number(b), 0) / presentes.length) * 100) / 100;
  }

  condicionFila(fila: AbstractControl): 'aprobado' | 'desaprobado' | 'pendiente' {
    const promedio = this.promedioFila(fila);
    if (promedio === null) return 'pendiente';
    return promedio >= NOTA_APROBATORIA ? 'aprobado' : 'desaprobado';
  }

  nombreCompletoFila(fila: AbstractControl): string {
    const v = fila.value;
    return `${v.apellidos ?? ''}, ${v.nombres ?? ''}`.replace(/^, /, '').replace(/, $/, '');
  }

  get filasFiltradas(): FormGroup[] {
    const texto = this.busquedaLocal.trim().toLowerCase();
    if (!texto) return this.filasForm.controls;

    return this.filasForm.controls.filter(fila => {
      const v = fila.value;
      return (v.nombres ?? '').toLowerCase().includes(texto) ||
             (v.apellidos ?? '').toLowerCase().includes(texto) ||
             (v.codigo ?? '').toLowerCase().includes(texto);
    });
  }

  // ===== KPIs =====

  get promedioAula(): number | null {
    const promedios = this.filasForm.controls
      .map(f => this.promedioFila(f))
      .filter((n): n is number => n !== null);

    if (promedios.length === 0) return null;
    return Math.round((promedios.reduce((a, b) => a + b, 0) / promedios.length) * 100) / 100;
  }

  get totalAprobados(): number {
    return this.filasForm.controls.filter(f => this.condicionFila(f) === 'aprobado').length;
  }

  get totalDesaprobados(): number {
    return this.filasForm.controls.filter(f => this.condicionFila(f) === 'desaprobado').length;
  }

  get totalSinNota(): number {
    return this.filasForm.controls.filter(f => this.condicionFila(f) === 'pendiente').length;
  }

  private obtenerGrupoUnaSeccion(seccionId: number): Observable<RegistroNotaGrupo[]> {
    return this.notaService.obtenerGrupo(this.filtrosPara(seccionId)).pipe(
      map(resp => resp?.data ?? [])
    );
  }

  private obtenerGrupoActual(): Observable<RegistroNotaGrupo[][]> {
    const seccion = this.filtrosForm.value.seccion!;

    if (seccion === this.TODAS_SECCIONES) {
      if (this.seccionesDisponibles.length === 0) return forkJoin([]);
      return forkJoin(this.seccionesDisponibles.map(s => this.obtenerGrupoUnaSeccion(s.id)));
    }

    return forkJoin([this.obtenerGrupoUnaSeccion(seccion)]);
  }

  buscarNotas(): void {
    if (this.filtrosForm.invalid) {
      this.filtrosForm.markAllAsTouched();
      return;
    }

    this.cargandoGrupo = true;
    this.limpiarResultados();

    this.obtenerGrupoActual().subscribe({
      next: (resultados) => {
        this.cargandoGrupo = false;

        const registros = resultados.flat();

        // Los componentes y el estado de la configuración vienen en cada fila; se toman del primero
        const primero = registros[0];
        this.componentesActuales = primero?.componentes ?? [];
        this.configurada = primero?.configurada ?? false;
        this.actaCerrada = registros.length > 0 && registros.every(r => r.acta_cerrada);

        registros.forEach(r => this.filasForm.push(this.crearFilaForm(r)));

        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoGrupo = false;

        if (err.status === 403) {
          this.errorGrupo = 'No tienes permiso para consultar las notas de este grupo.';
        } else if (err.status === 400) {
          Swal.fire({
            icon: 'warning',
            title: 'No se pudo obtener el grupo de notas',
            text: mensajeErrorHttp(err, 'Verifica los datos seleccionados.')
          });
        } else {
          this.errorGrupo = notificarErrorCarga(err, 'No se pudieron cargar las notas.');
        }

        this.cdr.detectChanges();
      }
    });
  }

  // ===== Evaluaciones, pesos y acta =====

  private datosConfiguracion(): ConfigurarEvaluacionesData {
    return {
      idCurso: this.filtrosForm.value.curso!,
      nombreCurso: this.cursoSeleccionadoNombre,
      bimestre: this.filtrosForm.value.bimestre!,
      nombreBimestre: this.bimestreSeleccionadoNombre
    };
  }

  configurarEvaluaciones(): void {
    if (this.todoSoloLectura) return;
    const ref = this.dialog.open(ConfigurarEvaluaciones, {
      width: '640px',
      maxWidth: '95vw',
      disableClose: true,
      data: this.datosConfiguracion()
    });

    ref.afterClosed().subscribe((guardado: boolean) => {
      if (guardado && this.filasForm.length > 0) this.buscarNotas();
    });
  }

  // Libreta del alumno: todas sus notas guardadas (todos los cursos, los cuatro bimestres).
  verNotasAlumno(fila: AbstractControl): void {
    const data: NotasAlumnoData = {
      idMatricula: fila.value.id_matricula,
      nombre: this.nombreCompletoFila(fila),
      idCurso: this.filtrosForm.value.curso ?? null,
      bimestre: this.filtrosForm.value.bimestre ?? null
    };

    this.dialog.open(NotasAlumno, {
      width: '920px',
      maxWidth: '96vw',
      data
    });
  }

  private parametrosActa(): ParametrosActa {
    const v = this.filtrosForm.value;
    return {
      id_curso: v.curso!,
      id_periodo: v.periodo!,
      id_grado: v.grado!,
      id_seccion: v.seccion!,
      bimestre: v.bimestre!
    };
  }

  // Cerrar solo tiene sentido si el grupo está completo: el backend lo vuelve a validar
  get puedeCerrarActa(): boolean {
    return this.seccionEsUnica
      && this.configurada
      && !this.actaCerrada
      && !this.todoSoloLectura
      && this.filasForm.length > 0
      && this.filasForm.controls.every(f => this.promedioFila(f) !== null);
  }

  cerrarActa(): void {
    if (!this.puedeCerrarActa) return;

    Swal.fire({
      icon: 'warning',
      title: '¿Cerrar el acta?',
      text: 'Una vez cerrada, las notas de este grupo no podrán modificarse ni eliminarse.',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar acta',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;

      this.cerrandoActa = true;
      this.notaService.cerrarActa(this.parametrosActa()).subscribe({
        next: () => {
          this.cerrandoActa = false;
          Swal.fire({ icon: 'success', title: 'Acta cerrada', timer: 1800, showConfirmButton: false });
          this.buscarNotas();
        },
        error: (err) => {
          this.cerrandoActa = false;
          notificarErrorAccion(err, 'No se pudo cerrar el acta');
          this.cdr.detectChanges();
        }
      });
    });
  }

  imprimirActa(): void {
    if (!this.seccionEsUnica) return;

    this.notaService.descargarActaPdf(this.parametrosActa()).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
      error: () => {
        Swal.fire({ icon: 'error', title: 'No se pudo generar el acta', text: 'Intenta nuevamente.' });
      }
    });
  }

  // ===== Guardado =====

  guardarNotas(): void {
    if (this.filasForm.length === 0 || this.actaCerrada || this.todoSoloLectura) return;

    if (this.filasForm.invalid) {
      this.filasForm.markAllAsTouched();
      Swal.fire({
        icon: 'warning',
        title: 'Revisa los datos',
        text: 'Hay notas fuera del rango permitido (0 a 20).'
      });
      return;
    }

    this.guardando = true;

    const registros: NotaGrupoBulkPayload['registros'] = [];
    const codigoObs = this.codigoObservacion;

    this.filasForm.controls.forEach(f => {
      const v = f.getRawValue();
      if (v.solo_lectura) return; // secciones que solo tutorea: no se envían (el backend las rechazaría)

      this.componentesActuales.forEach(c => {
        const comp = v.notas[c.codigo];
        // Solo se envía si ya existía (para poder actualizarlo, incluso a null) o si ahora tiene un valor
        if (comp.id_nota === null && comp.nota === null) return;

        registros.push({
          id_nota: comp.id_nota,
          id_matricula: v.id_matricula,
          tipo_evaluacion: c.codigo,
          nota: comp.nota,
          // La observación visible es una sola por alumno: se guarda en el componente de observación
          observacion: c.codigo === codigoObs ? v.observacion : null
        });
      });
    });

    if (registros.length === 0) {
      this.guardando = false;
      Swal.fire({ icon: 'info', title: 'Nada que guardar', text: 'Ingresa al menos una nota.' });
      return;
    }

    const payload: NotaGrupoBulkPayload = {
      id_curso: this.filtrosForm.value.curso!,
      id_periodo: this.filtrosForm.value.periodo!,
      id_grado: this.filtrosForm.value.grado!,
      id_seccion: this.filtrosForm.value.seccion!,
      bimestre: this.filtrosForm.value.bimestre!,
      registros
    };

    this.notaService.guardarGrupo(payload).subscribe({
      next: () => {
        this.guardando = false;
        Swal.fire({
          icon: 'success',
          title: 'Notas guardadas',
          text: 'Se guardaron correctamente las notas de todos los alumnos.',
          timer: 2200,
          showConfirmButton: false
        });
        this.buscarNotas(); // refresca ids confirmados desde el backend
      },
      error: (err) => {
        this.guardando = false;
        notificarErrorAccion(err, 'No se pudo guardar');
      }
    });
  }
}
