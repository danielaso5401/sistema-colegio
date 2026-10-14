import { Component, ChangeDetectorRef, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';

import Swal from 'sweetalert2';
import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';

import { AcademicoService } from '../../services/academico';
import { StudentService } from '../../services/student';
import { PagoService } from '../../services/pago';
import { PagoRealtimeService } from '../../services/pago-realtime';
import { RegistrarPago } from '../modales/registrar-pago/registrar-pago';
import { GenerarCobros } from '../modales/generar-cobros/generar-cobros';
import { CatalogoGrado } from '../../models/academico.model';
import { EstadoConexion } from '../../models/asistencia.model';
import {
  CatalogoItem,
  PagoItemPayload,
  PagoRaw,
  RegistroPagoRealtime,
  TipoPago
} from '../../models/pago.model';

// Clasificación visual de la fila (combina estado + vencimiento); ver claseEstado()
type PestanaPagos = 'deudores' | 'porVencer' | 'completos';

// Fila de /academic/student-list/ (vw_students), solo los campos que usamos para cruzar por
// id_matricula con los pagos. Trae el nombre ya concatenado y el id_grado/id_seccion reales.
interface AlumnoVista {
  id_estudiante: number;
  codigo: string;
  estudiante: string;
  foto: string | null;
  id_grado: number;
  grado: string;
  id_seccion: number;
  seccion: string;
  id_periodo: number;
}

@Component({
  selector: 'app-lista-pagos',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    MatTableModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    Paginador
  ],
  templateUrl: './lista-pagos.html',
  styleUrl: './lista-pagos.css'
})
export class ListaPagos implements OnInit {

  // Paginación de la grilla (solo visual: guardar cambios y los KPIs usan todas las filas).
  pag = new Paginacion(25);

  private fb = inject(FormBuilder);
  private academicoService = inject(AcademicoService);
  private studentService = inject(StudentService);
  private pagoService = inject(PagoService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private realtime = inject(PagoRealtimeService);
  private dialog = inject(MatDialog);

  readonly pestanas: { value: PestanaPagos; label: string; icono: string }[] = [
    { value: 'deudores', label: 'Deudores', icono: 'error' },
    { value: 'porVencer', label: 'Pagos por Vencer', icono: 'schedule' },
    { value: 'completos', label: 'Pagos Completos', icono: 'check_circle' }
  ];

  pestanaActiva: PestanaPagos = 'deudores';

  cambiarPestana(pestana: PestanaPagos): void {
    this.pestanaActiva = pestana;
    this.busquedaLocal = '';
    this.pag.reiniciar();
  }

  readonly tiposDisponibles: { value: TipoPago; label: string }[] = [
    { value: 'MATRICULA', label: 'Matrícula' },
    { value: 'PENSION', label: 'Pensión' },
    { value: 'OTRO', label: 'Otro' }
  ];

  // Tiempo real (WebSocket): estado de la conexión y filas recién actualizadas por otro cliente
  estadoConexion: EstadoConexion = 'desconectado';
  filasActualizadas = new Set<number>(); // claves por id_pago (varios pagos pueden ser del mismo alumno)
  private timerResaltado?: ReturnType<typeof setTimeout>;

  get etiquetaConexion(): string {
    switch (this.estadoConexion) {
      case 'conectado': return 'En vivo';
      case 'conectando': return 'Conectando...';
      default: return 'Sin conexión en vivo';
    }
  }

  readonly columnas = ['numero', 'alumno', 'codigo', 'grado', 'tipo', 'monto', 'fecha', 'estado', 'acciones'];

  // Catálogo (solo para el filtro opcional y para el modal de Generar Cobros)
  private gradosRaw: CatalogoGrado[] = [];
  cargandoCatalogo = false;

  periodosDisponibles: CatalogoItem[] = [];
  nivelesDisponibles: CatalogoItem[] = [];
  gradosDisponibles: CatalogoItem[] = [];
  seccionesDisponibles: CatalogoItem[] = [];
  private seccionesRawCache: { id: number; nombre: string; id_grado: number }[] = [];

  // Período que se preselecciona al cargar y al limpiar filtros (AcademicoService.periodoActual).
  private periodoActualId: number | null = null;

  // Filtro opcional: el período arranca en el actual; el resto null = sin filtrar.
  filtrosForm = this.fb.group({
    periodo: [null as number | null],
    nivel: [null as number | null],
    grado: [{ value: null as number | null, disabled: true }],
    seccion: [{ value: null as number | null, disabled: true }],
    tipo: [null as TipoPago | null]
  });

  // Alumno (vw_students) por id_matricula, para cruzar con los pagos y para agregar en vivo
  // los pagos nuevos que lleguen por WebSocket sin tener que recargar todo.
  private alumnoPorMatricula = new Map<number, AlumnoVista>();

  filasForm = this.fb.array<FormGroup>([]);
  busquedaLocal = '';

  cargandoPagos = false;
  guardando = false;

  ngOnInit(): void {
    this.cargarCatalogo();
    this.cargarPagos();

    const gradoCtrl = this.filtrosForm.get('grado')!;
    const seccionCtrl = this.filtrosForm.get('seccion')!;

    this.filtrosForm.get('nivel')!.valueChanges.subscribe((nivel) => {
      this.filtrosForm.patchValue({ grado: null, seccion: null }, { emitEvent: false });
      seccionCtrl.disable({ emitEvent: false });

      if (nivel == null) {
        gradoCtrl.disable({ emitEvent: false });
        this.gradosDisponibles = [];
      } else {
        gradoCtrl.enable({ emitEvent: false });
        this.gradosDisponibles = this.gradosRaw.filter(g => g.id_level === nivel).map(g => ({ id: g.id, nombre: g.nombre }));
      }
      this.seccionesDisponibles = [];
    });

    gradoCtrl.valueChanges.subscribe((grado) => {
      this.filtrosForm.patchValue({ seccion: null }, { emitEvent: false });

      if (grado == null) {
        seccionCtrl.disable({ emitEvent: false });
        this.seccionesDisponibles = [];
      } else {
        seccionCtrl.enable({ emitEvent: false });
        this.seccionesDisponibles = this.seccionesRawCache
          .filter(s => s.id_grado === grado)
          .map(s => ({ id: s.id, nombre: s.nombre }));
      }
    });

    this.iniciarTiempoReal();
  }

  // ===== Tiempo real (WebSocket ws/payments/) =====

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

  // Fusiona en pantalla los cobros que cambiaron en otro cliente. Las filas con ediciones
  // locales sin guardar NO se pisan: el usuario las guarda o descarta él. Si llega un pago
  // nuevo (p. ej. "Generar Cobros" desde otro dispositivo) y tenemos al alumno en caché, se
  // agrega a la lista sin tener que recargar todo.
  private aplicarCambiosRemotos(registros: RegistroPagoRealtime[]): void {
    let filasCambiadas = false;
    let conflictos = 0;

    registros.forEach(r => {
      const montoNumerico = r.monto !== null ? Number(r.monto) : null;
      const fila = this.filasForm.controls.find(f => f.value.id_pago === r.id_pago);

      if (fila) {
        if (!fila.dirty) {
          fila.get('id_voucher')!.setValue(r.id_voucher);
          fila.get('monto')!.setValue(montoNumerico);
          fila.get('fecha_pago')!.setValue(r.fecha_pago);
          fila.get('estado')!.setValue(r.estado);
          fila.markAsPristine();
          this.filasActualizadas.add(r.id_pago);
          filasCambiadas = true;
        } else if (fila.value.estado !== r.estado || fila.value.monto !== montoNumerico) {
          conflictos++;
        }
        return;
      }

      const alumno = this.alumnoPorMatricula.get(r.id_matricula);
      if (!alumno) return; // alumno fuera de caché: aparecerá al refrescar

      this.filasForm.push(this.crearFilaForm({
        id_pago: r.id_pago,
        id_estudiante: r.id_estudiante ?? alumno.id_estudiante,
        id_matricula: r.id_matricula,
        id_voucher: r.id_voucher,
        fecha_pago: r.fecha_pago,
        monto: montoNumerico,
        tipo: r.tipo,
        estado: r.estado
      }));
      this.filasActualizadas.add(r.id_pago);
      filasCambiadas = true;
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
        title: `${conflictos} cobro(s) cambiaron en otro lado; se conservan tus ediciones sin guardar.`,
        showConfirmButton: false,
        timer: 3500
      });
    }

    this.cdr.detectChanges();
  }

  // ===== Filtro opcional =====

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
    return this.seccionesDisponibles.find(s => s.id === this.filtrosForm.value.seccion)?.nombre ?? '';
  }

  get tipoSeleccionadoNombre(): string {
    return this.tiposDisponibles.find(t => t.value === this.filtrosForm.value.tipo)?.label ?? '';
  }

  get hayFiltrosActivos(): boolean {
    const v = this.filtrosForm.value;
    const periodoDistinto = !!v.periodo && v.periodo !== this.periodoActualId;
    return !!(periodoDistinto || v.nivel || v.grado || v.seccion || v.tipo);
  }

  limpiarFiltros(): void {
    this.filtrosForm.get('nivel')!.setValue(null, { emitEvent: true });
    this.filtrosForm.patchValue({ periodo: this.periodoActualId, tipo: null });
    this.pestanaActiva = 'deudores';
  }

  // Texto de ayuda para el candado que se muestra sobre un campo aún bloqueado
  tooltipBloqueo(campo: 'grado' | 'seccion'): string {
    switch (campo) {
      case 'grado': return 'Primero selecciona un nivel';
      case 'seccion': return 'Primero selecciona un grado';
    }
  }

  // ===== Catálogo (para el filtro opcional) =====

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;

    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones }) => {
        this.periodosDisponibles = periodos ?? [];
        this.nivelesDisponibles = niveles ?? [];
        this.gradosRaw = grados ?? [];
        this.seccionesRawCache = secciones ?? [];

        this.periodoActualId = this.academicoService.periodoActual(periodos ?? [])?.id ?? null;
        if (this.filtrosForm.value.periodo == null) {
          this.filtrosForm.patchValue({ periodo: this.periodoActualId });
        }

        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar el catálogo académico', err);
        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Carga de pagos (sin acotar a ningún grado/sección/tipo) =====

  claseEstado(fila: FormGroup): 'pagado' | 'vencido' | 'pendiente' | 'anulado' | 'sin-generar' {
    const v = fila.value;
    if (!v.estado) return 'sin-generar';
    if (v.estado === 'PAGADO') return 'pagado';
    if (v.estado === 'ANULADO') return 'anulado';
    const hoy = new Date().toLocaleDateString('sv-SE');
    return v.fecha_pago && v.fecha_pago < hoy ? 'vencido' : 'pendiente';
  }

  etiquetaEstado(fila: FormGroup): string {
    switch (this.claseEstado(fila)) {
      case 'pagado': return 'Pagado';
      case 'vencido': return 'Vencido';
      case 'pendiente': return 'Pendiente';
      case 'anulado': return 'Anulado';
      default: return 'Sin generar';
    }
  }

  tipoLabel(tipo: TipoPago): string {
    return this.tiposDisponibles.find(t => t.value === tipo)?.label ?? tipo;
  }

  gradoSeccionFila(fila: FormGroup): string {
    const v = fila.value;
    if (!v.grado) return '—';
    return v.seccion ? `${v.grado} "${v.seccion}"` : v.grado;
  }

  private crearFilaForm(pago: PagoRaw): FormGroup {
    const alumno = this.alumnoPorMatricula.get(pago.id_matricula);
    const soloLectura = pago.estado === 'PAGADO' || pago.estado === 'ANULADO';

    return this.fb.group({
      id_pago: [pago.id_pago],
      id_voucher: [pago.id_voucher],
      id_matricula: [pago.id_matricula],
      id_estudiante: [pago.id_estudiante],
      tipo: [pago.tipo],
      codigo: [alumno?.codigo ?? '—'],
      nombreCompleto: [alumno?.estudiante ?? 'Estudiante no encontrado'],
      foto: [alumno?.foto ?? null],
      id_grado: [alumno?.id_grado ?? null],
      grado: [alumno?.grado ?? null],
      id_seccion: [alumno?.id_seccion ?? null],
      seccion: [alumno?.seccion ?? null],
      id_periodo: [alumno?.id_periodo ?? null],
      estado: [pago.estado],
      // El backend manda el Decimal como string: se convierte igual que en aplicarCambiosRemotos.
      monto: [{ value: pago.monto !== null ? Number(pago.monto) : null, disabled: soloLectura }, [Validators.min(0.01)]],
      fecha_pago: [{ value: pago.fecha_pago, disabled: soloLectura }]
    });
  }

  cargarPagos(): void {
    this.cargandoPagos = true;

    forkJoin({
      pagos: this.pagoService.listarTodos(),
      estudiantes: this.studentService.getAllView()
    }).subscribe({
      next: ({ pagos, estudiantes }) => {
        const lista: any[] = Array.isArray(estudiantes)
          ? estudiantes
          : (Array.isArray((estudiantes as any)?.data) ? (estudiantes as any).data : []);

        this.alumnoPorMatricula = new Map(
          lista
            .filter(e => e?.id_matricula != null)
            .map(e => [e.id_matricula, {
              id_estudiante: e.id_estudiante,
              codigo: e.codigo,
              estudiante: e.estudiante,
              foto: e.photo_url ?? null,
              id_grado: e.id_grado,
              grado: e.grado,
              id_seccion: e.id_seccion,
              seccion: e.seccion,
              id_periodo: e.id_periodo
            } as AlumnoVista])
        );

        this.filasForm.clear();
        (pagos?.data ?? []).forEach(p => this.filasForm.push(this.crearFilaForm(p)));

        this.cargandoPagos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al cargar los pagos', err);
        this.cargandoPagos = false;
        Swal.fire({
          icon: 'error',
          title: 'No se pudieron cargar los pagos',
          text: err?.error?.message || 'Verifica la conexión con el servidor e intenta nuevamente.'
        });
        this.cdr.detectChanges();
      }
    });
  }

  nombreCompletoFila(fila: FormGroup): string {
    return fila.value.nombreCompleto ?? '';
  }

  // ===== Filtro opcional + pestañas + búsqueda local (se componen en cascada) =====

  get filasFiltroOpcional(): FormGroup[] {
    const v = this.filtrosForm.value;

    return this.filasForm.controls.filter(f => {
      const fv = f.value;
      if (v.periodo && fv.id_periodo !== v.periodo) return false;
      if (v.grado && fv.id_grado !== v.grado) return false;
      if (v.seccion && fv.id_seccion !== v.seccion) return false;
      if (v.tipo && fv.tipo !== v.tipo) return false;
      if (v.nivel) {
        const grado = this.gradosRaw.find(g => g.id === fv.id_grado);
        if (!grado || grado.id_level !== v.nivel) return false;
      }
      return true;
    });
  }

  get filasDeudores(): FormGroup[] {
    return this.filasFiltroOpcional.filter(f => this.claseEstado(f) === 'vencido');
  }

  get filasPorVencer(): FormGroup[] {
    return this.filasFiltroOpcional.filter(f => this.claseEstado(f) === 'pendiente');
  }

  get filasCompletos(): FormGroup[] {
    return this.filasFiltroOpcional.filter(f => this.claseEstado(f) === 'pagado');
  }

  get filasPestanaActiva(): FormGroup[] {
    switch (this.pestanaActiva) {
      case 'deudores': return this.filasDeudores;
      case 'porVencer': return this.filasPorVencer;
      case 'completos': return this.filasCompletos;
    }
  }

  get tituloPestanaActiva(): string {
    return this.pestanas.find(p => p.value === this.pestanaActiva)?.label ?? '';
  }

  totalPorPestana(pestana: PestanaPagos): number {
    switch (pestana) {
      case 'deudores': return this.filasDeudores.length;
      case 'porVencer': return this.filasPorVencer.length;
      case 'completos': return this.filasCompletos.length;
    }
  }

  get filasFiltradas(): FormGroup[] {
    const base = this.filasPestanaActiva;
    const texto = this.busquedaLocal.trim().toLowerCase();
    if (!texto) return base;

    return base.filter(fila => {
      const v = fila.value;
      return (v.nombreCompleto ?? '').toLowerCase().includes(texto) ||
             (v.codigo ?? '').toLowerCase().includes(texto);
    });
  }

  // ===== KPIs (sobre el total filtrado por el filtro opcional, antes de pestañas/búsqueda) =====

  // getRawValue(): en las filas PAGADO/ANULADO el control `monto` está deshabilitado y
  // `value` lo omite, con lo que el recaudado siempre daba 0.
  private sumarMontos(estado: string): number {
    const total = this.filasFiltroOpcional
      .map(f => f.getRawValue())
      .filter(v => v.estado === estado)
      .reduce((acc, v) => acc + (Number(v.monto) || 0), 0);
    return Math.round(total * 100) / 100;
  }

  get montoRecaudado(): number {
    return this.sumarMontos('PAGADO');
  }

  get montoPendiente(): number {
    return this.sumarMontos('PENDIENTE');
  }

  get totalCobros(): number {
    return this.filasFiltroOpcional.length;
  }

  // ===== Generar cobros (modal aparte: necesita un grado/sección puntual) =====

  abrirGenerarCobros(): void {
    const dialogRef = this.dialog.open(GenerarCobros, {
      width: '560px',
      maxWidth: '95vw',
      disableClose: true
    });

    dialogRef.afterClosed().subscribe((totalCreados: number | false | undefined) => {
      if (totalCreados === false || totalCreados === undefined) return;

      Swal.fire({
        icon: 'success',
        title: 'Cobros generados',
        text: totalCreados > 0
          ? `Se generaron ${totalCreados} cobro(s) nuevo(s).`
          : 'Todos los alumnos de ese grupo ya tenían un cobro generado.',
        timer: 2400,
        showConfirmButton: false
      });

      this.cargarPagos();
    });
  }

  // ===== Guardado de ediciones (monto/fecha), una petición por fila editada =====

  guardarCambios(): void {
    const editables = this.filasForm.controls.filter(f => f.value.estado === 'PENDIENTE' && f.dirty);

    if (editables.length === 0) {
      Swal.fire({ icon: 'info', title: 'Nada que guardar', text: 'No hay cambios pendientes de monto o fecha.' });
      return;
    }

    if (editables.some(f => f.invalid)) {
      editables.forEach(f => f.markAllAsTouched());
      Swal.fire({ icon: 'warning', title: 'Revisa los datos', text: 'Hay montos fuera de rango.' });
      return;
    }

    this.guardando = true;

    const peticiones = editables.map(f => {
      const v = f.getRawValue();
      const payload: Partial<PagoItemPayload> = { monto: v.monto, fecha_pago: v.fecha_pago };
      return this.pagoService.actualizar(v.id_pago, payload);
    });

    forkJoin(peticiones).subscribe({
      next: () => {
        this.guardando = false;
        Swal.fire({ icon: 'success', title: 'Cambios guardados', timer: 1800, showConfirmButton: false });
        this.cargarPagos();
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

  // ===== Acciones por fila =====

  marcarComoPagado(fila: FormGroup): void {
    const v = fila.value;

    const dialogRef = this.dialog.open(RegistrarPago, {
      width: '480px',
      disableClose: true,
      data: { idPago: v.id_pago, alumno: this.nombreCompletoFila(fila), monto: v.monto }
    });

    dialogRef.afterClosed().subscribe((confirmado: boolean) => {
      if (confirmado) {
        Swal.fire({ icon: 'success', title: 'Pago registrado', timer: 1800, showConfirmButton: false });
        this.cargarPagos();
      }
    });
  }

  anularPago(fila: FormGroup): void {
    const v = fila.value;

    Swal.fire({
      icon: 'question',
      title: '¿Anular este cobro?',
      text: `${this.nombreCompletoFila(fila)} — esta acción no se puede deshacer desde aquí.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, anular',
      cancelButtonText: 'Cancelar'
    }).then(res => {
      if (!res.isConfirmed) return;

      this.pagoService.anular(v.id_pago).subscribe({
        next: () => {
          Swal.fire({ icon: 'success', title: 'Cobro anulado', timer: 1500, showConfirmButton: false });
          this.cargarPagos();
        },
        error: (err) => {
          Swal.fire({
            icon: 'error',
            title: 'No se pudo anular el cobro',
            text: err?.error?.message || 'Intenta nuevamente.'
          });
        }
      });
    });
  }
}
