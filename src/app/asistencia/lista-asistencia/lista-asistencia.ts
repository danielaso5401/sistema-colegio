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
  ValidationErrors,
  Validators
} from '@angular/forms';
import { distinctUntilChanged, forkJoin, map, Observable } from 'rxjs';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTimepickerModule } from '@angular/material/timepicker';

import Swal from 'sweetalert2';
import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { mensajeErrorHttp, notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';

import { AcademicoService } from '../../services/academico';
import { AsistenciaService } from '../../services/asistencia';
import { AsistenciaRealtimeService } from '../../services/asistencia-realtime';
import { CatalogoGrado, CatalogoSeccion } from '../../models/academico.model';
import {
  AlumnoAusentismo,
  AsistenciaBulkPayload,
  CatalogoItem,
  DiaHistorial,
  EstadoAsistencia,
  EstadoConexion,
  FiltrosAsistencia,
  RegistroAsistencia,
  RegistroAsistenciaRealtime,
  ResumenAsistencia
} from '../../models/asistencia.model';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';

// Valida que la hora de salida no sea anterior a la de entrada (ambas son Date del mat-timepicker)
function horaSalidaValidator(grupo: FormGroup): ValidationErrors | null {
  const entrada: Date | null = grupo.get('hora_entrada')?.value;
  const salida: Date | null = grupo.get('hora_salida')?.value;
  return entrada && salida && salida.getTime() < entrada.getTime() ? { horaInvalida: true } : null;
}

// Valida que "Desde" no sea posterior a "Hasta" (ambas son strings 'YYYY-MM-DD', comparables como texto).
// Tipado con AbstractControl (en vez de FormGroup) para que el FormBuilder infiera un grupo
// fuertemente tipado; con el parámetro como FormGroup, TS cae al overload no tipado (AbstractControl genérico).
function rangoFechasValidator(control: AbstractControl): ValidationErrors | null {
  const inicio: string | null = control.get('fechaInicio')?.value;
  const fin: string | null = control.get('fechaFin')?.value;
  return inicio && fin && inicio > fin ? { rangoInvalido: true } : null;
}

@Component({
  selector: 'app-lista-asistencia',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatTableModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    MatTimepickerModule,
    Paginador,
    EstadoGrilla
  ],
  templateUrl: './lista-asistencia.html',
  styleUrl: './lista-asistencia.css'
})
export class ListaAsistencia implements OnInit {

  // Paginación (solo visual: guardar asistencia y los KPIs usan todas las filas).
  pag = new Paginacion(25);
  pagHistorial = new Paginacion();
  pagRanking = new Paginacion();

  private fb = inject(FormBuilder);
  private academicoService = inject(AcademicoService);
  private asistenciaService = inject(AsistenciaService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private realtime = inject(AsistenciaRealtimeService);
  private alcanceDocente = inject(AlcanceDocenteService);

  // Un DOCENTE solo ve en los filtros las secciones de las que es TUTOR: solo el tutor ve y marca
  // la asistencia (el backend aplica la misma regla). Otros roles: sin restricción.
  private alcance = AlcanceFiltros.sinRestriccion();
  private nivelesRaw: CatalogoItem[] = [];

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

  readonly estadosDisponibles: { value: EstadoAsistencia; label: string }[] = [
    { value: 'ASISTIO', label: 'Asistió' },
    { value: 'TARDANZA', label: 'Tardanza' },
    { value: 'FALTA', label: 'Falta' },
    { value: 'JUSTIFICADO', label: 'Justificado' }
  ];

  readonly fechaMaxima: string = this.hoyISO();

  // Sentinel para "Todas las secciones" en el select (0 nunca es un id real de sección)
  readonly TODAS_SECCIONES = 0;

  // Navegación superior
  vistaActiva: 'diario' | 'historial' | 'estadisticas' = 'diario';

  cambiarVista(vista: 'diario' | 'historial' | 'estadisticas'): void {
    this.vistaActiva = vista;
  }

  get columnas(): string[] {
    const cols = ['foto', 'alumno', 'codigo'];
    if (this.filtrosForm.value.seccion === this.TODAS_SECCIONES) cols.push('seccion');
    cols.push('estado', 'hora_entrada', 'hora_salida', 'observacion', 'acciones');
    return cols;
  }

  // Catálogo real: Niveles (global) y Períodos (multi-tenant) son independientes entre sí;
  // Grado depende de Nivel (id_level) y Sección depende de Grado (id_grado).
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];
  cargandoCatalogo = false;
  errorCatalogo = '';

  // Se recalculan explícitamente (no como getters) para no generar arrays nuevos en cada
  // detección de cambios: dentro de un mat-select eso dispara un bucle de resize/CD que cuelga el navegador.
  periodosDisponibles: CatalogoItem[] = [];
  nivelesDisponibles: CatalogoItem[] = [];
  gradosDisponibles: CatalogoItem[] = [];
  seccionesDisponibles: CatalogoItem[] = [];

  filtrosForm = this.fb.group({
    periodo: [null as number | null, Validators.required],
    nivel: [null as number | null, Validators.required],
    grado: [{ value: null as number | null, disabled: true }, Validators.required],
    seccion: [{ value: null as number | null, disabled: true }, Validators.required],
    fecha: [this.hoyISO(), Validators.required]
  });

  // Rango de fechas para Historial/Estadísticas (comparten período/nivel/grado/sección con filtrosForm)
  rangoForm = this.fb.group({
    fechaInicio: [this.haceDiasISO(6), Validators.required],
    fechaFin: [this.hoyISO(), Validators.required]
  }, { validators: rangoFechasValidator });

  filasForm: FormArray<FormGroup> = this.fb.array<FormGroup>([]);
  busquedaLocal = '';

  cargandoGrupo = false;
  errorGrupo = '';
  guardando = false;
  guardandoFilaId: number | null = null;

  resumen: ResumenAsistencia | null = null;

  // ===== Historial / Estadísticas =====
  cargandoHistorial = false;
  errorHistorial = '';
  historialBuscado = false;
  registrosHistorial: RegistroAsistencia[] = [];
  historialDias: DiaHistorial[] = [];
  resumenHistorial: ResumenAsistencia | null = null;
  rankingAusentismo: AlumnoAusentismo[] = [];

  ngOnInit(): void {
    this.cargarCatalogo();

    const gradoCtrl = this.filtrosForm.get('grado')!;
    const seccionCtrl = this.filtrosForm.get('seccion')!;

    // Período y Nivel son catálogos independientes: cambiarlos solo reinicia los resultados cargados.
    this.filtrosForm.get('periodo')!.valueChanges.pipe(distinctUntilChanged()).subscribe(() => {
      this.aplicarAlcanceNiveles();
      this.limpiarResultados();
    });

    this.filtrosForm.get('nivel')!.valueChanges.pipe(distinctUntilChanged()).subscribe((nivel) => {
      this.filtrosForm.patchValue({ grado: null, seccion: null }, { emitEvent: false });
      seccionCtrl.disable({ emitEvent: false });

      if (nivel == null) {
        gradoCtrl.disable({ emitEvent: false });
        this.gradosDisponibles = [];
      } else {
        gradoCtrl.enable({ emitEvent: false });
        const permitidos = this.alcance.gradosTutoria(this.filtrosForm.value.periodo ?? null);
        this.gradosDisponibles = this.gradosRaw
          .filter(g => g.id_level === nivel && (!permitidos || permitidos.has(g.id)))
          .map(g => ({ id: g.id, nombre: g.nombre }));
      }
      this.seccionesDisponibles = [];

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
        const permitidas = this.alcance.seccionesTutoria(this.filtrosForm.value.periodo ?? null, grado);
        this.seccionesDisponibles = this.seccionesRaw
          .filter(s => s.id_grado === grado && (!permitidas || permitidas.has(s.id)))
          .map(s => ({ id: s.id, nombre: s.nombre }));
      }

      this.limpiarResultados();
      this.autoSeleccionar('seccion', this.seccionesDisponibles);
    });

    seccionCtrl.valueChanges.pipe(distinctUntilChanged()).subscribe(() => this.limpiarResultados());
    this.filtrosForm.get('fecha')!.valueChanges.pipe(distinctUntilChanged()).subscribe(() => this.limpiarResultados());

    this.rangoForm.valueChanges.subscribe(() => this.limpiarHistorial());

    this.iniciarTiempoReal();
  }

  // ===== Tiempo real (WebSocket ws/attendance/) =====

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

  // Fusiona en pantalla los registros que otro cliente (p. ej. la app móvil) acaba de guardar.
  // Las filas con ediciones locales sin guardar NO se pisan: el usuario las guarda o descarta él.
  private aplicarCambiosRemotos(registros: RegistroAsistenciaRealtime[]): void {
    const fechaActual = this.filtrosForm.value.fecha;
    let filasCambiadas = false;
    let historialCambiado = false;
    let conflictos = 0;

    registros.forEach(r => {
      if (r.fecha === fechaActual) {
        const fila = this.filasForm.controls.find(f => f.value.id_asistencia === r.id_asistencia);

        if (fila) {
          if (!fila.dirty) {
            this.actualizarFilaDesdeServidor(fila, r);
            this.filasActualizadas.add(r.id_asistencia);
            filasCambiadas = true;
          } else if (fila.value.estado !== r.estado) {
            conflictos++;
          }
        }
      }

      const registroHistorial = this.registrosHistorial.find(x => x.id_asistencia === r.id_asistencia);
      if (registroHistorial) {
        registroHistorial.estado = r.estado;
        registroHistorial.hora_entrada = r.hora_entrada;
        registroHistorial.hora_salida = r.hora_salida;
        registroHistorial.observacion = r.observacion;
        historialCambiado = true;
      }
    });

    if (filasCambiadas) {
      this.calcularResumenLocal();
      clearTimeout(this.timerResaltado);
      this.timerResaltado = setTimeout(() => {
        this.filasActualizadas.clear();
        this.cdr.detectChanges();
      }, 2600);
    }

    if (historialCambiado) {
      this.construirHistorialDias(this.historialDias.map(d => d.fecha));
      this.calcularEstadisticasHistorial();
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

  private actualizarFilaDesdeServidor(fila: FormGroup, r: RegistroAsistenciaRealtime): void {
    // El estado va primero: su valueChanges aplica las reglas (FALTA bloquea horas, JUSTIFICADO exige observación)
    fila.get('estado')!.setValue(r.estado);
    fila.get('hora_entrada')!.setValue(this.horaADate(r.hora_entrada));
    fila.get('hora_salida')!.setValue(this.horaADate(r.hora_salida));
    fila.get('observacion')!.setValue(r.observacion);
    fila.markAsPristine();
  }

  private hoyISO(): string {
    return new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD en horario local
  }

  private haceDiasISO(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - dias);
    return fecha.toLocaleDateString('sv-SE');
  }

  formatearFecha(fecha: string): string {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })
      .format(new Date(anio, mes - 1, dia));
  }

  // "domingo, 27 de septiembre de 2026"
  formatearFechaLarga(fecha: string): string {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    return new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(anio, mes - 1, dia));
  }

  // "27 sep" (etiquetas cortas para la tabla/gráfico de tendencia)
  formatearFechaCorta(fecha: string): string {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })
      .format(new Date(anio, mes - 1, dia));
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

  etiquetaEstado(estado: EstadoAsistencia): string {
    return this.estadosDisponibles.find(e => e.value === estado)?.label ?? estado;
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
    this.resumen = null;
    this.busquedaLocal = '';
    this.limpiarHistorial();
  }

  private limpiarHistorial(): void {
    this.registrosHistorial = [];
    this.errorHistorial = '';
    this.historialDias = [];
    this.resumenHistorial = null;
    this.rankingAusentismo = [];
    this.historialBuscado = false;
  }

  // ===== Catálogo (Período / Nivel / Grado / Sección) =====

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';

    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      alcance: this.alcanceDocente.cargar()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones, alcance }) => {
        this.periodosDisponibles = periodos ?? [];
        this.nivelesRaw = niveles ?? [];
        this.nivelesDisponibles = this.nivelesRaw;
        this.alcance = alcance;

        // Se guardan completos (con su FK) para filtrarlos en el navegador cuando cambie Nivel/Grado,
        // sin volver a pedirlos al backend en cada paso de la cascada.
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

  // ===== Filtros según lo asignado al docente =====

  /** Docente sin ninguna sección de tutoría: no tiene asistencia que ver ni marcar. */
  get docenteSinTutoria(): boolean {
    return this.alcance.restringido && this.alcance.gruposTutoria.length === 0;
  }

  /** Niveles con alguna sección que tutorea en el período elegido; si hay uno solo, se elige solo. */
  private aplicarAlcanceNiveles(): void {
    const permitidos = this.alcance.gradosTutoria(this.filtrosForm.value.periodo ?? null);
    this.nivelesDisponibles = !permitidos ? this.nivelesRaw : this.nivelesRaw.filter(n =>
      this.gradosRaw.some(g => g.id_level === n.id && permitidos.has(g.id)));

    const nivel = this.filtrosForm.value.nivel;
    if (nivel != null && !this.nivelesDisponibles.some(n => n.id === nivel)) {
      this.filtrosForm.get('nivel')!.setValue(null);
    }
    this.autoSeleccionar('nivel', this.nivelesDisponibles);
  }

  /** Si el docente tiene una sola opción en un filtro, se selecciona sola. */
  private autoSeleccionar(campo: 'nivel' | 'grado' | 'seccion', opciones: { id: number }[]): void {
    const control = this.filtrosForm.get(campo)!;
    if (this.alcance.restringido && opciones.length === 1 && control.value == null && control.enabled) {
      control.setValue(opciones[0].id);
    }
  }

  // Arma los filtros para una sección puntual (útil al recorrer "Todas las secciones" una por una).
  // Admite una fecha explícita para reutilizarlo en Historial/Estadísticas, que recorren varios días.
  private filtrosPara(seccionId: number, fecha?: string): FiltrosAsistencia {
    const v = this.filtrosForm.value;
    return {
      period_id: v.periodo!,
      level_id: v.nivel!,
      grade_id: v.grado!,
      section_id: seccionId,
      date: fecha ?? v.fecha!
    };
  }

  get filtrosActuales(): FiltrosAsistencia {
    return this.filtrosPara(this.filtrosForm.value.seccion!);
  }

  seccionNombre(idSeccion: number): string {
    return this.seccionesDisponibles.find(s => s.id === idSeccion)?.nombre ?? '';
  }

  // ===== Listado de asistencia =====

  // El mat-timepicker trabaja con Date; el backend manda/recibe 'HH:mm' como texto.
  private horaADate(hora: string | null): Date | null {
    if (!hora) return null;
    const [h, m] = hora.split(':').map(Number);
    const fecha = new Date();
    fecha.setHours(h, m, 0, 0);
    return fecha;
  }

  private dateAHora(fecha: Date | null): string | null {
    if (!fecha) return null;
    const hh = fecha.getHours().toString().padStart(2, '0');
    const mm = fecha.getMinutes().toString().padStart(2, '0');
    return `${hh}:${mm}`;
  }

  private crearFilaForm(registro: RegistroAsistencia): FormGroup {
    const fila = this.fb.group({
      id_asistencia: [registro.id_asistencia],
      id_estudiante: [registro.id_estudiante],
      id_seccion: [registro.id_seccion],
      codigo: [registro.codigo],
      nombres: [registro.nombres],
      foto: [registro.foto],
      estado: [registro.estado, Validators.required],
      hora_entrada: [this.horaADate(registro.hora_entrada)],
      hora_salida: [this.horaADate(registro.hora_salida)],
      observacion: [registro.observacion]
    }, { validators: horaSalidaValidator });

    this.aplicarReglasEstado(fila, registro.estado);

    fila.get('estado')!.valueChanges.subscribe((estado: EstadoAsistencia | null) => {
      this.aplicarReglasEstado(fila, estado);
    });

    return fila;
  }

  // FALTA: no aplica registrar horas. JUSTIFICADO: exige observación. null = aún sin marcar.
  private aplicarReglasEstado(fila: FormGroup, estado: EstadoAsistencia | null): void {
    const horaEntrada = fila.get('hora_entrada')!;
    const horaSalida = fila.get('hora_salida')!;
    const observacion = fila.get('observacion')!;

    if (estado === 'FALTA') {
      horaEntrada.setValue(null, { emitEvent: false });
      horaSalida.setValue(null, { emitEvent: false });
      horaEntrada.disable({ emitEvent: false });
      horaSalida.disable({ emitEvent: false });
    } else {
      horaEntrada.enable({ emitEvent: false });
      horaSalida.enable({ emitEvent: false });
    }

    if (estado === 'JUSTIFICADO') {
      observacion.setValidators([Validators.required]);
    } else {
      observacion.clearValidators();
    }
    observacion.updateValueAndValidity({ emitEvent: false });
  }

  get filasFiltradas(): FormGroup[] {
    const texto = this.busquedaLocal.trim().toLowerCase();
    if (!texto) return this.filasForm.controls;

    return this.filasForm.controls.filter(fila => {
      const v = fila.value;
      return (v.nombres ?? '').toLowerCase().includes(texto) ||
             (v.codigo ?? '').toLowerCase().includes(texto);
    });
  }

  // Asegura (idempotente) la asistencia base de una sección puntual y la trae ya armada.
  private generarGrupoUnaSeccion(seccionId: number): Observable<{ registros: RegistroAsistencia[]; creados: number }> {
    return this.asistenciaService.generarGrupo(this.filtrosPara(seccionId)).pipe(
      map(resp => ({
        registros: resp?.data?.grupo ?? [],
        creados: resp?.data?.registros_creados ?? 0
      }))
    );
  }

  // Cuando se elige "Todas las secciones" se asegura/trae el grupo de cada una y se combinan en una sola tabla.
  private generarGrupoActual(): Observable<{ registros: RegistroAsistencia[]; creados: number }[]> {
    const seccion = this.filtrosForm.value.seccion!;

    if (seccion === this.TODAS_SECCIONES) {
      if (this.seccionesDisponibles.length === 0) return forkJoin([]);
      return forkJoin(this.seccionesDisponibles.map(s => this.generarGrupoUnaSeccion(s.id)));
    }

    return forkJoin([this.generarGrupoUnaSeccion(seccion)]);
  }

  // POST /group/generate/ asegura la asistencia base del grupo (idempotente, a prueba de
  // condiciones de carrera) y devuelve el grupo ya armado en una sola llamada: ya no hace
  // falta el viejo GET + generate-daily/ + reintento.
  buscarAsistencia(): void {
    if (this.filtrosForm.invalid) {
      this.filtrosForm.markAllAsTouched();
      return;
    }

    this.cargandoGrupo = true;
    this.limpiarResultados();

    this.generarGrupoActual().subscribe({
      next: (resultados) => {
        this.cargandoGrupo = false;

        const registros = resultados.flatMap(r => r.registros);
        const totalCreados = resultados.reduce((acc, r) => acc + r.creados, 0);

        registros.forEach(r => this.filasForm.push(this.crearFilaForm(r)));
        this.calcularResumenLocal();

        if (totalCreados > 0) {
          Swal.fire({
            icon: 'success',
            title: 'Asistencia del día generada',
            text: `Se generaron ${totalCreados} registro(s) de asistencia nuevos para el ${this.formatearFecha(this.filtrosForm.value.fecha!)}.`,
            timer: 2200,
            showConfirmButton: false
          });
        }

        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoGrupo = false;

        if (err.status === 403) {
          // Sin permiso para generar/consultar el grupo: se avisa en la grilla, sin notificación.
          this.errorGrupo = 'No tienes permiso para consultar la asistencia de este grupo.';
        } else if (err.status === 400) {
          Swal.fire({
            icon: 'warning',
            title: 'No se pudo generar la asistencia del grupo',
            text: mensajeErrorHttp(err, 'La fecha seleccionada está fuera del período académico o es inválida.')
          });
        } else {
          this.errorGrupo = notificarErrorCarga(err, 'No se pudo cargar la asistencia.');
        }

        this.cdr.detectChanges();
      }
    });
  }

  // Los indicadores se calculan localmente (en vez de pedir /summary/) porque en modo
  // "Todas las secciones" no hay un único section_id que enviarle a ese endpoint.
  private calcularResumenLocal(): void {
    const estados = this.filasForm.controls.map(f => f.value.estado as EstadoAsistencia | null);
    const total = estados.length;
    const asistieron = estados.filter(e => e === 'ASISTIO').length;

    this.resumen = total === 0 ? null : {
      total,
      asistieron,
      tardanzas: estados.filter(e => e === 'TARDANZA').length,
      faltas: estados.filter(e => e === 'FALTA').length,
      justificados: estados.filter(e => e === 'JUSTIFICADO').length,
      porcentaje_asistencia: Math.round((asistieron / total) * 1000) / 10
    };
  }

  // ===== Historial / Estadísticas =====

  private fechasEnRango(inicio: string, fin: string): string[] {
    const [ai, mi, di] = inicio.split('-').map(Number);
    const [af, mf, df] = fin.split('-').map(Number);
    const cursor = new Date(ai, mi - 1, di);
    const final = new Date(af, mf - 1, df);

    const fechas: string[] = [];
    while (cursor <= final) {
      fechas.push(cursor.toLocaleDateString('sv-SE'));
      cursor.setDate(cursor.getDate() + 1);
    }
    return fechas;
  }

  // Trae, día por día y sección por sección (GET /group/, solo lectura, no genera nada), la
  // asistencia ya guardada en el rango elegido. Se arma en el navegador porque no existe un
  // endpoint que devuelva un rango de fechas de una sola vez.
  buscarHistorial(): void {
    if (this.filtrosForm.invalid) {
      this.filtrosForm.markAllAsTouched();
      return;
    }
    if (this.rangoForm.invalid) {
      this.rangoForm.markAllAsTouched();
      return;
    }

    const fechas = this.fechasEnRango(this.rangoForm.value.fechaInicio!, this.rangoForm.value.fechaFin!);

    if (fechas.length > 62) {
      Swal.fire({
        icon: 'warning',
        title: 'Rango muy amplio',
        text: 'Elige un rango de máximo 62 días para consultar el historial.'
      });
      return;
    }

    const seccion = this.filtrosForm.value.seccion!;
    const secciones = seccion === this.TODAS_SECCIONES
      ? this.seccionesDisponibles.map(s => s.id)
      : [seccion];

    this.cargandoHistorial = true;
    this.errorHistorial = '';
    this.historialBuscado = true;

    if (secciones.length === 0) {
      this.registrosHistorial = [];
      this.construirHistorialDias(fechas);
      this.calcularEstadisticasHistorial();
      this.cargandoHistorial = false;
      return;
    }

    const peticiones = fechas.flatMap(fecha =>
      secciones.map(idSeccion =>
        this.asistenciaService.obtenerGrupo(this.filtrosPara(idSeccion, fecha)).pipe(
          map(resp => (resp?.data ?? []).map(r => ({ ...r, fecha })))
        )
      )
    );

    forkJoin(peticiones).subscribe({
      next: (resultados) => {
        this.registrosHistorial = resultados.flat();
        this.construirHistorialDias(fechas);
        this.calcularEstadisticasHistorial();
        this.cargandoHistorial = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoHistorial = false;
        this.errorHistorial = notificarErrorCarga(err, 'No se pudo cargar el historial de asistencia.');
        this.cdr.detectChanges();
      }
    });
  }

  private construirHistorialDias(fechas: string[]): void {
    this.historialDias = fechas.map(fecha => {
      const estados = this.registrosHistorial
        .filter(r => r.fecha === fecha)
        .map(r => r.estado);

      const total = estados.length;
      const asistieron = estados.filter(e => e === 'ASISTIO').length;

      return {
        fecha,
        total,
        asistieron,
        tardanzas: estados.filter(e => e === 'TARDANZA').length,
        faltas: estados.filter(e => e === 'FALTA').length,
        justificados: estados.filter(e => e === 'JUSTIFICADO').length,
        porcentaje: total === 0 ? 0 : Math.round((asistieron / total) * 1000) / 10
      };
    });
  }

  private calcularEstadisticasHistorial(): void {
    const total = this.registrosHistorial.length;
    const asistieron = this.registrosHistorial.filter(r => r.estado === 'ASISTIO').length;

    this.resumenHistorial = total === 0 ? null : {
      total,
      asistieron,
      tardanzas: this.registrosHistorial.filter(r => r.estado === 'TARDANZA').length,
      faltas: this.registrosHistorial.filter(r => r.estado === 'FALTA').length,
      justificados: this.registrosHistorial.filter(r => r.estado === 'JUSTIFICADO').length,
      porcentaje_asistencia: Math.round((asistieron / total) * 1000) / 10
    };

    const porAlumno = new Map<number, { nombres: string; foto: string | null; faltas: number; tardanzas: number; justificados: number; total: number }>();

    this.registrosHistorial.forEach(r => {
      if (!porAlumno.has(r.id_estudiante)) {
        porAlumno.set(r.id_estudiante, { nombres: r.nombres, foto: r.foto, faltas: 0, tardanzas: 0, justificados: 0, total: 0 });
      }
      const acc = porAlumno.get(r.id_estudiante)!;
      acc.total++;
      if (r.estado === 'FALTA') acc.faltas++;
      if (r.estado === 'TARDANZA') acc.tardanzas++;
      if (r.estado === 'JUSTIFICADO') acc.justificados++;
    });

    this.rankingAusentismo = Array.from(porAlumno.entries())
      .map(([id_estudiante, v]) => ({
        id_estudiante,
        nombres: v.nombres,
        foto: v.foto,
        faltas: v.faltas,
        tardanzas: v.tardanzas,
        justificados: v.justificados,
        porcentajeAsistencia: v.total === 0 ? 0 : Math.round(((v.total - v.faltas) / v.total) * 1000) / 10
      }))
      .filter(a => a.faltas > 0 || a.tardanzas > 0)
      .sort((a, b) => (b.faltas * 2 + b.tardanzas) - (a.faltas * 2 + a.tardanzas))
      .slice(0, 10);
  }

  // ===== Acciones masivas =====

  marcarTodos(estado: EstadoAsistencia): void {
    if (this.filasForm.length === 0) return;

    Swal.fire({
      icon: 'question',
      title: `¿Marcar a todos como ${this.etiquetaEstado(estado)}?`,
      text: 'Esto sobrescribirá el estado marcado individualmente en cada alumno de la lista.',
      showCancelButton: true,
      confirmButtonText: 'Sí, marcar todos',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;
      this.filasForm.controls.forEach(fila => fila.get('estado')!.setValue(estado));
    });
  }

  // ===== Guardado =====

  guardarAsistencia(): void {
    if (this.filasForm.length === 0) return;

    if (this.filasForm.invalid) {
      this.filasForm.markAllAsTouched();
      Swal.fire({
        icon: 'warning',
        title: 'Revisa los datos',
        text: 'Hay filas con datos inválidos (hora de salida anterior a la de entrada, u observación requerida en Justificado).'
      });
      return;
    }

    // Como /generate-daily/ crea el registro base de cada alumno de antemano, id_asistencia
    // ya viene asignado desde la primera carga: no hay forma fiable de distinguir "nuevo" de
    // "ya guardado" solo con eso, así que se guarda directo (el backend hace upsert por fila).
    this.enviarGuardadoMasivo();
  }

  private enviarGuardadoMasivo(): void {
    this.guardando = true;

    // Se agrupa por sección porque /bulk/ solo acepta un section_id por llamada: en modo
    // "Todas las secciones" las filas cargadas pueden pertenecer a secciones distintas.
    const porSeccion = new Map<number, FormGroup[]>();
    this.filasForm.controls.forEach(f => {
      const idSeccion = f.value.id_seccion;
      if (!porSeccion.has(idSeccion)) porSeccion.set(idSeccion, []);
      porSeccion.get(idSeccion)!.push(f);
    });

    const peticiones = Array.from(porSeccion.entries()).map(([idSeccion, filas]) => {
      const payload: AsistenciaBulkPayload = {
        ...this.filtrosPara(idSeccion),
        registros: filas.map(f => {
          const v = f.getRawValue();
          return {
            id_asistencia: v.id_asistencia,
            id_estudiante: v.id_estudiante,
            estado: v.estado,
            hora_entrada: this.dateAHora(v.hora_entrada),
            hora_salida: this.dateAHora(v.hora_salida),
            observacion: v.observacion
          };
        })
      };
      return this.asistenciaService.guardarMasivo(payload);
    });

    forkJoin(peticiones).subscribe({
      next: () => {
        this.guardando = false;
        Swal.fire({
          icon: 'success',
          title: 'Asistencia guardada',
          text: 'Se guardó correctamente la asistencia de todos los alumnos.',
          timer: 2200,
          showConfirmButton: false
        });
        this.buscarAsistencia(); // refresca ids y estados confirmados desde el backend
      },
      error: (err) => {
        this.guardando = false;
        notificarErrorAccion(err, 'No se pudo guardar');
      }
    });
  }

  // Edición puntual de una fila ya persistida, sin reenviar toda la lista
  guardarFila(fila: FormGroup): void {
    const raw = fila.getRawValue();

    if (!raw.id_asistencia) {
      Swal.fire({
        icon: 'info',
        title: 'Registro nuevo',
        text: 'Usa "Guardar Asistencia" para registrar por primera vez a todos los alumnos de la lista.'
      });
      return;
    }

    if (fila.invalid) {
      fila.markAllAsTouched();
      return;
    }

    this.guardandoFilaId = raw.id_asistencia;

    this.asistenciaService.actualizar(raw.id_asistencia, {
      id_estudiante: raw.id_estudiante,
      estado: raw.estado,
      hora_entrada: this.dateAHora(raw.hora_entrada),
      hora_salida: this.dateAHora(raw.hora_salida),
      observacion: raw.observacion
    }).subscribe({
      next: () => {
        this.guardandoFilaId = null;
        fila.markAsPristine();
        Swal.fire({ icon: 'success', title: 'Registro actualizado', timer: 1500, showConfirmButton: false });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoFilaId = null;
        notificarErrorAccion(err, 'No se pudo actualizar el registro');
        this.cdr.detectChanges();
      }
    });
  }
}
