import { ChangeDetectorRef, Component, DestroyRef, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { catchError, forkJoin, of, switchMap, throwError } from 'rxjs';
import Swal from 'sweetalert2';

import { AcademicoService } from '../../services/academico';
import { ProfesoresService } from '../../services/profesores';
import { HorarioService } from '../../services/horario';
import { HorarioModal, HorarioModalData } from '../modales/horario-modal/horario-modal';
import { CatalogoGrado, CatalogoSeccion } from '../../models/academico.model';
import { Profesor } from '../../models/profesor.model';
import { Asignacion, Aula, BloqueHorario, DiaSemana, HorarioRaw, Recreo } from '../../models/horario.model';
import { AccesoService } from '../../services/acceso';
import { AlcanceDocenteService, AlcanceFiltros } from '../../services/alcance-docente';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';

type ModoVista = 'seccion' | 'profesor' | 'aula';

interface CatalogoItem { id: number; nombre: string; }

@Component({
  selector: 'app-lista-horarios',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatTooltipModule, EstadoGrilla],
  templateUrl: './lista-horarios.html',
  styleUrl: './lista-horarios.css'
})
export class ListaHorarios implements OnInit {

  private academicoService = inject(AcademicoService);
  private profesoresService = inject(ProfesoresService);
  private horarioService = inject(HorarioService);
  private cdr = inject(ChangeDetectorRef);
  private dialog = inject(MatDialog);
  accesoService = inject(AccesoService);
  private alcanceDocente = inject(AlcanceDocenteService);

  // ===== Docente: "Mi horario" (sus cursos) y "Mi sección de tutoría" (horario completo de la
  // sección que tutorea). El backend solo le entrega esos horarios (security/alcance.py).
  private alcance = AlcanceFiltros.sinRestriccion();
  opcionesTutoria: { id_level: number | null; id_grado: number; id_seccion: number; etiqueta: string }[] = [];
  tutoriaSeleccionada = 0;

  get esDocente(): boolean {
    return this.alcance.restringido;
  }

  // ===== Configuración de la grilla =====
  readonly HORA_INICIO = 7;   // 07:00
  readonly HORA_FIN = 20;     // 20:00
  readonly INTERVALO_MIN = 30;
  readonly ALTURA_FILA = 30;  // px por cada bloque de 30 min

  readonly dias: { value: DiaSemana; label: string; corto: string }[] = [
    { value: 'LUNES', label: 'Lunes', corto: 'LUN' },
    { value: 'MARTES', label: 'Martes', corto: 'MAR' },
    { value: 'MIERCOLES', label: 'Miércoles', corto: 'MIÉ' },
    { value: 'JUEVES', label: 'Jueves', corto: 'JUE' },
    { value: 'VIERNES', label: 'Viernes', corto: 'VIE' },
    { value: 'SABADO', label: 'Sábado', corto: 'SÁB' }
  ];

  filasIndices: number[] = [];

  get totalFilas(): number {
    return ((this.HORA_FIN - this.HORA_INICIO) * 60) / this.INTERVALO_MIN;
  }

  // ===== Modo de vista + filtros =====
  modoVista: ModoVista = 'seccion';

  cambiarModoVista(modo: ModoVista): void {
    this.modoVista = modo;
    if (this.esDocente && modo === 'seccion') this.aplicarTutoria(this.tutoriaSeleccionada);
  }

  /** Docente: deja elegida su sección de tutoría (nivel / grado / sección) para el tablero. */
  aplicarTutoria(indice: number): void {
    const t = this.opcionesTutoria[indice];
    if (!t) return;
    this.tutoriaSeleccionada = indice;
    this.nivelFiltro = t.id_level;
    this.gradoFiltro = t.id_grado;
    this.seccionFiltro = t.id_seccion;
  }

  // Sin acceso a la lista de profesores (docente, auxiliar): los nombres salen de las asignaciones.
  private nombresDesdeAsignaciones = false;

  private completarProfesoresDesdeAsignaciones(): void {
    const porId = new Map<number, Profesor>();
    this.asignacionesTodas.forEach(a => porId.set(a.id_docente, {
      id_docente: a.id_docente, nombres: a.docente, apellidos: '', status: 'ACTIVO',
    } as Profesor));
    this.profesoresDisponibles = [...porId.values()].sort((x, y) => x.nombres.localeCompare(y.nombres, 'es'));
  }

  private configurarVistaDocente(): void {
    const nombreGrado = new Map(this.gradosRaw.map(g => [g.id, g]));
    const nombreSeccion = new Map(this.seccionesRaw.map(s => [s.id, s.nombre]));
    this.opcionesTutoria = this.alcance.gruposTutoria.map(t => {
      const grado = nombreGrado.get(t.id_grado);
      return {
        id_level: grado?.id_level ?? null,
        id_grado: t.id_grado,
        id_seccion: t.id_seccion,
        etiqueta: `${grado?.nombre ?? 'Grado'} "${nombreSeccion.get(t.id_seccion) ?? ''}"`,
      };
    });
    // Arranca en "Mi horario": sus propios cursos.
    this.modoVista = 'profesor';
    this.profesorFiltro = this.alcance.idDocente;
  }

  periodosDisponibles: CatalogoItem[] = [];
  periodoSeleccionado: number | null = null;

  nivelesDisponibles: CatalogoItem[] = [];
  nivelFiltro: number | null = null;

  gradosFiltrados: CatalogoItem[] = [];
  gradoFiltro: number | null = null;

  seccionesFiltradas: CatalogoItem[] = [];
  seccionFiltro: number | null = null;

  profesoresDisponibles: Profesor[] = [];
  profesorFiltro: number | null = null;

  aulasDisponibles: Aula[] = [];
  aulaFiltro: number | null = null;

  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];

  onNivelFiltroChange(): void {
    this.gradoFiltro = null;
    this.seccionFiltro = null;
    this.gradosFiltrados = this.nivelFiltro
      ? this.gradosRaw.filter(g => g.id_level === this.nivelFiltro).map(g => ({ id: g.id, nombre: g.nombre }))
      : [];
    this.seccionesFiltradas = [];
  }

  onGradoFiltroChange(): void {
    this.seccionFiltro = null;
    this.seccionesFiltradas = this.gradoFiltro
      ? this.seccionesRaw.filter(s => s.id_grado === this.gradoFiltro).map(s => ({ id: s.id, nombre: s.nombre }))
      : [];
  }

  // ===== Datos =====
  cargandoCatalogo = true;
  errorCatalogo = '';
  cargando = true;
  error = '';

  private horariosRaw: HorarioRaw[] = [];
  // Todas las asignaciones (activas e inactivas): hace falta tener las inactivas igual para
  // poder RESOLVER y mostrar horarios ya creados cuya asignación quedó inactiva después; si no,
  // esos bloques desaparecían del todo y no había nada que clickear para editarlos/eliminarlos.
  private asignacionesTodas: Asignacion[] = [];
  // Solo las activas: para los combos de selección (filtro "Por Profesor", nueva asignación, etc.)
  asignaciones: Asignacion[] = [];
  private asignacionPorId = new Map<number, Asignacion>();
  private aulaPorId = new Map<number, Aula>();

  // Recreos: aplican a todos los días por igual.
  recesos: Recreo[] = [];

  ngOnInit(): void {
    this.filasIndices = Array.from({ length: this.totalFilas }, (_, i) => i);
    this.iniciarReloj();
    this.cargarCatalogo();
    this.cargarDatos();
    this.accesoService.cargar().subscribe(() => this.cdr.detectChanges());
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';

    this.alcanceDocente.cargar().pipe(
      switchMap(alcance => forkJoin({
        alcance: of(alcance),
        niveles: this.academicoService.getNiveles(),
        periodos: this.academicoService.getPeriodos(),
        grados: this.academicoService.getGrados(),
        secciones: this.academicoService.getSecciones(),
        // Quien no tiene el módulo Profesores (docente, auxiliar...) no necesita los datos personales
        // de todos: los nombres salen de las asignaciones del horario (ver cargarDatos). null = así.
        profesores: alcance.restringido
          ? of(null)
          : this.profesoresService.getProfesores().pipe(
              catchError(err => err?.status === 403 ? of(null) : throwError(() => err))
            )
      }))
    ).subscribe({
      next: ({ alcance, niveles, periodos, grados, secciones, profesores }) => {
        this.alcance = alcance;
        this.nivelesDisponibles = niveles ?? [];
        this.periodosDisponibles = periodos ?? [];
        this.gradosRaw = grados ?? [];
        this.seccionesRaw = secciones ?? [];
        this.nombresDesdeAsignaciones = profesores === null;
        if (profesores) this.profesoresDisponibles = profesores;
        if (this.nombresDesdeAsignaciones) this.completarProfesoresDesdeAsignaciones();
        if (alcance.restringido) this.configurarVistaDocente();

        if (this.periodoSeleccionado == null) {
          this.periodoSeleccionado = this.academicoService.periodoActual(this.periodosDisponibles)?.id ?? null;
        }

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

  cargarDatos(): void {
    this.cargando = true;
    this.error = '';

    forkJoin({
      horarios: this.horarioService.listar(),
      asignaciones: this.horarioService.listarAsignaciones(),
      aulas: this.horarioService.listarAulas(),
      recesos: this.horarioService.listarRecesos()
    }).subscribe({
      next: ({ horarios, asignaciones, aulas, recesos }) => {
        this.horariosRaw = horarios?.data ?? [];
        this.asignacionesTodas = asignaciones ?? [];
        this.asignaciones = this.asignacionesTodas.filter(a => a.status !== 'INACTIVO');
        this.aulasDisponibles = aulas?.data ?? [];
        this.recesos = recesos?.data ?? [];

        // Con TODAS (no solo activas): un horario ya creado debe poder verse y gestionarse
        // aunque la asignación detrás haya quedado inactiva después.
        this.asignacionPorId = new Map(this.asignacionesTodas.map(a => [a.id_asignacion, a]));
        this.aulaPorId = new Map(this.aulasDisponibles.map(a => [a.id_aula, a]));

        if (this.nombresDesdeAsignaciones) this.completarProfesoresDesdeAsignaciones();

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudieron cargar los horarios.');
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Bloques visibles según el modo de vista =====

  // Solo docentes activos que además tengan al menos una asignación (grado/sección) vigente;
  // de lo contrario aparecían en el combo profesores sin ninguna clase que mostrar.
  get profesoresConAsignacion(): Profesor[] {
    const idsConAsignacion = new Set(this.asignaciones.map(a => a.id_docente));
    return this.profesoresDisponibles.filter(p => p.status === 'ACTIVO' && idsConAsignacion.has(p.id_docente));
  }

  get hayContextoSeleccionado(): boolean {
    if (!this.periodoSeleccionado) return false;
    if (this.modoVista === 'seccion') return !!this.seccionFiltro;
    if (this.modoVista === 'profesor') return !!this.profesorFiltro;
    return !!this.aulaFiltro;
  }

  private colorPorCurso(curso: string): string {
    const paleta = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#ef4444', '#6366f1', '#84cc16', '#f97316'];
    let hash = 0;
    for (let i = 0; i < curso.length; i++) hash = (hash * 31 + curso.charCodeAt(i)) >>> 0;
    return paleta[hash % paleta.length];
  }

  private enriquecer(h: HorarioRaw): BloqueHorario | null {
    const asignacion = this.asignacionPorId.get(h.id_asignacion);
    if (!asignacion) return null;
    const aula = this.aulaPorId.get(h.id_aula);

    return {
      id_horario: h.id_horario,
      id_asignacion: h.id_asignacion,
      id_aula: h.id_aula,
      aula: aula?.nombre ?? '—',
      dia_semana: h.dia_semana,
      hora_inicio: h.hora_inicio,
      hora_fin: h.hora_fin,
      docente: asignacion.docente,
      curso: asignacion.curso,
      grado: asignacion.grado,
      seccion: asignacion.seccion,
      color: this.colorPorCurso(asignacion.curso)
    };
  }

  get bloquesVisibles(): BloqueHorario[] {
    if (!this.hayContextoSeleccionado) return [];

    let base: HorarioRaw[];

    if (this.modoVista === 'aula') {
      base = this.horariosRaw.filter(h => {
        if (h.id_aula !== this.aulaFiltro) return false;
        const asignacion = this.asignacionPorId.get(h.id_asignacion);
        return asignacion?.id_periodo === this.periodoSeleccionado;
      });
    } else {
      // Se usa asignacionesTodas (no solo activas) para que un horario ya creado con una
      // asignación hoy inactiva se siga viendo al navegar su sección/profesor original.
      const idsValidos = new Set(
        this.asignacionesTodas
          .filter(a => a.id_periodo === this.periodoSeleccionado)
          .filter(a => this.modoVista === 'seccion' ? a.id_seccion === this.seccionFiltro : a.id_docente === this.profesorFiltro)
          .map(a => a.id_asignacion)
      );
      base = this.horariosRaw.filter(h => idsValidos.has(h.id_asignacion));
    }

    return base
      .map(h => this.enriquecer(h))
      .filter((b): b is BloqueHorario => b !== null);
  }

  get leyendaCursos(): { curso: string; color: string }[] {
    const vistos = new Map<string, string>();
    this.bloquesVisibles.forEach(b => {
      if (!vistos.has(b.curso)) vistos.set(b.curso, b.color);
    });
    return Array.from(vistos.entries()).map(([curso, color]) => ({ curso, color }));
  }

  // ===== Geometría de la grilla =====

  diaIndex(dia: DiaSemana): number {
    return this.dias.findIndex(d => d.value === dia);
  }

  private minutosDesdeInicio(horaStr: string): number {
    const [h, m] = horaStr.split(':').map(Number);
    return (h - this.HORA_INICIO) * 60 + m;
  }

  filaDeHora(horaStr: string): number {
    return this.minutosDesdeInicio(horaStr) / this.INTERVALO_MIN;
  }

  esHoraEnPunto(fila: number): boolean {
    return (fila * this.INTERVALO_MIN) % 60 === 0;
  }

  etiquetaHora(fila: number): string {
    const minutosTotales = fila * this.INTERVALO_MIN;
    const hora = this.HORA_INICIO + Math.floor(minutosTotales / 60);
    return `${hora.toString().padStart(2, '0')}:00`;
  }

  formatearHora(horaStr: string): string {
    return horaStr.slice(0, 5);
  }

  private minutosAHora(minutosDesdeInicioGrilla: number): string {
    const totalMin = this.HORA_INICIO * 60 + minutosDesdeInicioGrilla;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  // ===== Ahora: línea, columna de hoy y clase en curso =====

  private destroyRef = inject(DestroyRef);
  /** Hora de referencia. Sin zone.js la vista no se refresca sola: el reloj la avanza cada 30 s. */
  ahora = new Date();

  private iniciarReloj(): void {
    const timer = setInterval(() => {
      this.ahora = new Date();
      this.cdr.markForCheck();
    }, 30_000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  /** Día de la semana de hoy en la grilla (null el domingo). */
  get diaHoy(): DiaSemana | null {
    const mapaDias: Record<number, DiaSemana> = {
      1: 'LUNES', 2: 'MARTES', 3: 'MIERCOLES', 4: 'JUEVES', 5: 'VIERNES', 6: 'SABADO'
    };
    return mapaDias[this.ahora.getDay()] ?? null;
  }

  /** "HH:MM" de ahora, comparable con hora_inicio / hora_fin. */
  private get horaAhora(): string {
    return `${String(this.ahora.getHours()).padStart(2, '0')}:${String(this.ahora.getMinutes()).padStart(2, '0')}`;
  }

  /** Solo en la vista por profesor: la clase que está dando en este momento. */
  esClaseEnCurso(b: BloqueHorario): boolean {
    if (this.modoVista !== 'profesor' || b.dia_semana !== this.diaHoy) return false;
    const hora = this.horaAhora;
    return this.formatearHora(b.hora_inicio) <= hora && hora < this.formatearHora(b.hora_fin);
  }

  get claseEnCurso(): BloqueHorario | null {
    return this.bloquesVisibles.find(b => this.esClaseEnCurso(b)) ?? null;
  }

  /** La siguiente clase de hoy (si no hay una en curso o para mostrar qué sigue). */
  get proximaClase(): BloqueHorario | null {
    if (this.modoVista !== 'profesor' || !this.diaHoy) return null;
    const hora = this.horaAhora;
    return this.bloquesVisibles
      .filter(b => b.dia_semana === this.diaHoy && this.formatearHora(b.hora_inicio) > hora)
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))[0] ?? null;
  }

  /** Clases que tuvo o tiene hoy (para decir "hoy no tiene clases" vs "ya terminó"). */
  get clasesDeHoy(): number {
    return this.bloquesVisibles.filter(b => b.dia_semana === this.diaHoy).length;
  }

  minutosParaFin(b: BloqueHorario): number {
    const [h, m] = this.formatearHora(b.hora_fin).split(':').map(Number);
    return h * 60 + m - (this.ahora.getHours() * 60 + this.ahora.getMinutes());
  }

  minutosParaInicio(b: BloqueHorario): number {
    const [h, m] = this.formatearHora(b.hora_inicio).split(':').map(Number);
    return h * 60 + m - (this.ahora.getHours() * 60 + this.ahora.getMinutes());
  }

  /** "25 min" o "1 h 10 min". */
  duracion(minutos: number): string {
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  }

  // Línea de "ahora" (como en Google Calendar), solo si hoy es un día visible y está en rango
  get lineaAhora(): { top: number; diaIndex: number } | null {
    const ahora = this.ahora;
    const diaActual = this.diaHoy;
    if (!diaActual) return null;

    const minutos = (ahora.getHours() - this.HORA_INICIO) * 60 + ahora.getMinutes();
    if (minutos < 0 || minutos > (this.HORA_FIN - this.HORA_INICIO) * 60) return null;

    return { top: (minutos / this.INTERVALO_MIN) * this.ALTURA_FILA, diaIndex: this.diaIndex(diaActual) };
  }

  // ===== Interacción =====

  celdaClick(dia: DiaSemana, fila: number): void {
    if (!this.accesoService.puedeCrear('horarios')) return;

    if (!this.hayContextoSeleccionado) {
      Swal.fire({
        icon: 'info',
        title: 'Selecciona primero el contexto',
        text: this.modoVista === 'seccion'
          ? 'Elige nivel, grado y sección para poder agregar un horario.'
          : this.modoVista === 'profesor'
            ? 'Elige un profesor para poder agregar un horario.'
            : 'Elige un aula para poder agregar un horario.',
        timer: 2200,
        showConfirmButton: false
      });
      return;
    }

    const minutosInicio = fila * this.INTERVALO_MIN;
    const minutosFin = Math.min(minutosInicio + 60, (this.HORA_FIN - this.HORA_INICIO) * 60);

    this.abrirModal({
      diaSemana: dia,
      horaInicio: this.minutosAHora(minutosInicio),
      horaFin: this.minutosAHora(minutosFin)
    });
  }

  nuevoHorario(): void {
    this.abrirModal({});
  }

  abrirEditar(bloque: BloqueHorario, evento: Event): void {
    evento.stopPropagation();
    this.cerrarMenuContextual();

    if (!this.accesoService.puedeEditar('horarios')) return;

    this.abrirModal({
      idHorario: bloque.id_horario,
      idAsignacion: bloque.id_asignacion,
      idAula: bloque.id_aula,
      diaSemana: bloque.dia_semana,
      horaInicio: this.formatearHora(bloque.hora_inicio),
      horaFin: this.formatearHora(bloque.hora_fin)
    });
  }

  // ===== Menú contextual (clic derecho) =====
  menuContextual: { visible: boolean; x: number; y: number; bloque: BloqueHorario | null } = {
    visible: false, x: 0, y: 0, bloque: null
  };

  abrirMenuContextual(bloque: BloqueHorario, evento: MouseEvent): void {
    evento.preventDefault();
    evento.stopPropagation();

    // Se ajusta para que el menú no se salga de la ventana.
    const anchoMenu = 190;
    const altoMenu = 100;
    const x = Math.min(evento.clientX, window.innerWidth - anchoMenu - 8);
    const y = Math.min(evento.clientY, window.innerHeight - altoMenu - 8);

    this.menuContextual = { visible: true, x, y, bloque };
  }

  cerrarMenuContextual(): void {
    if (this.menuContextual.visible) {
      this.menuContextual = { visible: false, x: 0, y: 0, bloque: null };
    }
  }

  editarDesdeMenu(): void {
    const bloque = this.menuContextual.bloque;
    this.cerrarMenuContextual();
    if (bloque) this.abrirEditar(bloque, new Event('click'));
  }

  eliminarDesdeMenu(): void {
    const bloque = this.menuContextual.bloque;
    this.cerrarMenuContextual();
    if (bloque) this.eliminarRapido(bloque, new Event('click'));
  }

  // Cierra el menú contextual al hacer clic en cualquier otro lugar de la página o al presionar Escape.
  @HostListener('document:click')
  onDocumentClick(): void {
    this.cerrarMenuContextual();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.cerrarMenuContextual();
  }

  eliminarRapido(bloque: BloqueHorario, evento: Event): void {
    evento.stopPropagation();

    if (!this.accesoService.puedeEliminar('horarios')) return;

    Swal.fire({
      icon: 'question',
      title: '¿Eliminar esta clase del horario?',
      text: `${bloque.curso} — ${this.formatearHora(bloque.hora_inicio)} a ${this.formatearHora(bloque.hora_fin)}`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;

      this.horarioService.eliminar(bloque.id_horario).subscribe({
        next: () => {
          Swal.fire({ icon: 'success', title: 'Horario eliminado', timer: 1500, showConfirmButton: false });
          this.cargarDatos();
        },
        error: (err) => {
          notificarErrorAccion(err, 'No se pudo eliminar el horario');
        }
      });
    });
  }

  // ===== Recreos =====

  nuevoReceso(): void {
    Swal.fire({
      title: 'Nuevo recreo',
      html: `
        <input id="receso-nombre" class="swal2-input" placeholder="Nombre (ej. Recreo)" value="Recreo">
        <div style="display:flex; gap:8px; justify-content:center; margin-top:8px;">
          <input id="receso-inicio" type="time" class="swal2-input" style="margin:0;" value="09:15">
          <input id="receso-fin" type="time" class="swal2-input" style="margin:0;" value="09:30">
        </div>
        <p style="color:#94a3b8; font-size:12.5px; margin-top:10px;">Se aplicará a todos los días de la semana en esta grilla.</p>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Crear recreo',
      cancelButtonText: 'Cancelar',
      preConfirm: () => {
        const nombre = (document.getElementById('receso-nombre') as HTMLInputElement)?.value?.trim();
        const horaInicio = (document.getElementById('receso-inicio') as HTMLInputElement)?.value;
        const horaFin = (document.getElementById('receso-fin') as HTMLInputElement)?.value;

        if (!horaInicio || !horaFin) {
          Swal.showValidationMessage('Completa la hora de inicio y de fin.');
          return;
        }
        if (horaFin <= horaInicio) {
          Swal.showValidationMessage('La hora de fin debe ser posterior a la de inicio.');
          return;
        }

        return { nombre: nombre || 'Recreo', hora_inicio: horaInicio, hora_fin: horaFin };
      }
    }).then(res => {
      if (!res.isConfirmed || !res.value) return;

      this.horarioService.crearReceso(res.value).subscribe({
        next: () => {
          Swal.fire({ icon: 'success', title: 'Recreo creado', timer: 1500, showConfirmButton: false });
          this.cargarDatos();
        },
        error: (err) => {
          notificarErrorAccion(err, 'No se pudo crear el recreo');
        }
      });
    });
  }

  eliminarReceso(receso: Recreo, evento: Event): void {
    evento.stopPropagation();

    if (!this.accesoService.puedeEliminar('horarios')) return;

    Swal.fire({
      icon: 'question',
      title: '¿Eliminar este recreo?',
      text: `${receso.nombre} — ${this.formatearHora(receso.hora_inicio)} a ${this.formatearHora(receso.hora_fin)}`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;

      this.horarioService.eliminarReceso(receso.id_recreo).subscribe({
        next: () => {
          Swal.fire({ icon: 'success', title: 'Recreo eliminado', timer: 1500, showConfirmButton: false });
          this.cargarDatos();
        },
        error: (err) => {
          notificarErrorAccion(err, 'No se pudo eliminar el recreo');
        }
      });
    });
  }

  private abrirModal(extra: Partial<HorarioModalData>): void {
    const data: HorarioModalData = {
      periodoFiltro: this.periodoSeleccionado,
      idAula: this.modoVista === 'aula' ? this.aulaFiltro : null,
      idSeccionFiltro: this.modoVista === 'seccion' ? this.seccionFiltro : null,
      idDocenteFiltro: this.modoVista === 'profesor' ? this.profesorFiltro : null,
      ...extra
    };

    const dialogRef = this.dialog.open(HorarioModal, {
      width: '560px',
      maxWidth: '95vw',
      disableClose: true,
      data
    });

    dialogRef.afterClosed().subscribe((guardado: boolean) => {
      if (guardado) {
        Swal.fire({ icon: 'success', title: 'Horario guardado', timer: 1600, showConfirmButton: false });
        this.cargarDatos();
      }
    });
  }
}
