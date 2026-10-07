import { Component, ChangeDetectorRef, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { distinctUntilChanged, forkJoin, map, Observable } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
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
  Componente,
  FiltrosGrupoNotas,
  NotaGrupoBulkPayload,
  RegistroNotaGrupo,
  RegistroNotaRealtime
} from '../../models/nota.model';

const NOTA_APROBATORIA = 11;

// Los 3 componentes fijos de todo bimestre, en el orden en que se muestran las columnas
const COMPONENTES: Componente[] = ['EC1', 'EC2', 'EXAMEN'];

@Component({
  selector: 'app-lista-notas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatTableModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  templateUrl: './lista-notas.html',
  styleUrl: './lista-notas.css'
})
export class ListaNotas implements OnInit {

  private fb = inject(FormBuilder);
  private academicoService = inject(AcademicoService);
  private notaService = inject(NotaService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private realtime = inject(NotaRealtimeService);

  readonly COMPONENTES = COMPONENTES;

  readonly bimestresDisponibles: { value: Bimestre; label: string }[] = [
    { value: 'I', label: 'Bimestre I' },
    { value: 'II', label: 'Bimestre II' },
    { value: 'III', label: 'Bimestre III' },
    { value: 'IV', label: 'Bimestre IV' }
  ];

  // Sentinel para "Todas las secciones" en el select (0 nunca es un id real de sección)
  readonly TODAS_SECCIONES = 0;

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

  get columnas(): string[] {
    const cols = ['numero', 'alumno', 'codigo'];
    if (this.filtrosForm.value.seccion === this.TODAS_SECCIONES) cols.push('seccion');
    cols.push('ec1', 'ec2', 'examen', 'promedio', 'logro', 'condicion', 'observacion');
    return cols;
  }

  // Catálogo real: Niveles (global) y Períodos (multi-tenant) son independientes entre sí;
  // Grado depende de Nivel (id_level) y Sección depende de Grado (id_grado). Curso es independiente.
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];
  cargandoCatalogo = false;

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
  guardando = false;

  ngOnInit(): void {
    this.cargarCatalogo();

    const gradoCtrl = this.filtrosForm.get('grado')!;
    const seccionCtrl = this.filtrosForm.get('seccion')!;

    this.filtrosForm.get('periodo')!.valueChanges.pipe(distinctUntilChanged()).subscribe(() => this.limpiarResultados());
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
        this.gradosDisponibles = this.gradosRaw
          .filter(g => g.id_level === nivel)
          .map(g => ({ id: g.id, nombre: g.nombre }));
      }
      this.seccionesDisponibles = [];

      this.limpiarResultados();
    });

    gradoCtrl.valueChanges.pipe(distinctUntilChanged()).subscribe((grado) => {
      this.filtrosForm.patchValue({ seccion: null }, { emitEvent: false });

      if (grado == null) {
        seccionCtrl.disable({ emitEvent: false });
        this.seccionesDisponibles = [];
      } else {
        seccionCtrl.enable({ emitEvent: false });
        this.seccionesDisponibles = this.seccionesRaw
          .filter(s => s.id_grado === grado)
          .map(s => ({ id: s.id, nombre: s.nombre }));
      }

      this.limpiarResultados();
    });

    seccionCtrl.valueChanges.pipe(distinctUntilChanged()).subscribe(() => this.limpiarResultados());

    this.iniciarTiempoReal();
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
    let filasCambiadas = false;
    let conflictos = 0;

    registros.forEach(r => {
      if (r.id_curso !== cursoActual || r.bimestre !== bimestreActual) return;
      if (!COMPONENTES.includes(r.tipo_evaluacion as Componente)) return;

      const fila = this.filasForm.controls.find(f => f.value.id_matricula === r.id_matricula);
      if (!fila) return;

      const componenteCtrl = fila.get(r.tipo_evaluacion.toLowerCase());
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
    this.busquedaLocal = '';
  }

  // ===== Catálogo (Período / Nivel / Grado / Sección / Curso) =====

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;

    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      cursos: this.academicoService.getCursos()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones, cursos }) => {
        this.periodosDisponibles = periodos ?? [];
        this.nivelesDisponibles = niveles ?? [];
        this.cursosDisponibles = cursos ?? [];

        this.gradosRaw = grados ?? [];
        this.seccionesRaw = secciones ?? [];

        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el catálogo académico', err);
        this.cargandoCatalogo = false;
        Swal.fire({
          icon: 'error',
          title: 'No se pudo cargar el catálogo académico',
          text: err?.error?.message || 'Verifica la conexión con el servidor e intenta nuevamente.'
        });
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

  claseNota(nota: number | null): 'nota-ad' | 'nota-a' | 'nota-b' | 'nota-c' | 'nota-vacia' {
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

  private crearComponenteGroup(comp?: { id_nota: number | null; nota: number | null }): FormGroup {
    return this.fb.group({
      id_nota: [comp?.id_nota ?? null],
      nota: [comp?.nota ?? null, [Validators.min(0), Validators.max(20)]]
    });
  }

  private crearFilaForm(registro: RegistroNotaGrupo): FormGroup {
    return this.fb.group({
      id_matricula: [registro.id_matricula],
      id_estudiante: [registro.id_estudiante],
      id_seccion: [registro.id_seccion],
      codigo: [registro.codigo],
      nombres: [registro.nombres],
      apellidos: [registro.apellidos],
      foto: [registro.foto],
      ec1: this.crearComponenteGroup(registro.notas.EC1),
      ec2: this.crearComponenteGroup(registro.notas.EC2),
      examen: this.crearComponenteGroup(registro.notas.EXAMEN),
      observacion: [registro.notas.EXAMEN?.observacion ?? registro.notas.EC2?.observacion ?? registro.notas.EC1?.observacion ?? null]
    });
  }

  // Promedio del alumno = promedio de los componentes que ya tengan nota (ignora los vacíos)
  promedioFila(fila: FormGroup): number | null {
    const valores = [fila.value.ec1?.nota, fila.value.ec2?.nota, fila.value.examen?.nota]
      .filter((n): n is number => n !== null && n !== undefined);

    if (valores.length === 0) return null;
    return Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 100) / 100;
  }

  condicionFila(fila: FormGroup): 'aprobado' | 'desaprobado' | 'pendiente' {
    const promedio = this.promedioFila(fila);
    if (promedio === null) return 'pendiente';
    return promedio >= NOTA_APROBATORIA ? 'aprobado' : 'desaprobado';
  }

  nombreCompletoFila(fila: FormGroup): string {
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
        registros.forEach(r => this.filasForm.push(this.crearFilaForm(r)));

        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoGrupo = false;

        if (err.status === 403) {
          console.warn('El usuario no tiene permiso para consultar las notas de este grupo.');
        } else if (err.status === 400) {
          Swal.fire({
            icon: 'warning',
            title: 'No se pudo obtener el grupo de notas',
            text: err?.error?.message || 'Verifica los datos seleccionados.'
          });
        } else {
          console.error('Error al cargar las notas', err);
          Swal.fire({
            icon: 'error',
            title: 'No se pudieron cargar las notas',
            text: err?.error?.message || 'Verifica la conexión con el servidor e intenta nuevamente.'
          });
        }

        this.cdr.detectChanges();
      }
    });
  }

  // ===== Guardado =====

  guardarNotas(): void {
    if (this.filasForm.length === 0) return;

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

    this.filasForm.controls.forEach(f => {
      const v = f.getRawValue();

      (['ec1', 'ec2', 'examen'] as const).forEach((clave, index) => {
        const comp = v[clave];
        // Solo se envía si ya existía (para poder actualizarlo, incluso a null) o si ahora tiene un valor
        if (comp.id_nota === null && comp.nota === null) return;

        registros.push({
          id_nota: comp.id_nota,
          id_matricula: v.id_matricula,
          tipo_evaluacion: COMPONENTES[index],
          nota: comp.nota,
          // La observación visible es una sola por alumno: se guarda en el componente EXAMEN
          observacion: clave === 'examen' ? v.observacion : null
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
        Swal.fire({
          icon: 'error',
          title: 'No se pudo guardar',
          text: err?.error?.message || 'Intenta nuevamente.'
        });
      }
    });
  }
}
