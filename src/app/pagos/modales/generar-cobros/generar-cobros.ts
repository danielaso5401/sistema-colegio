import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin, merge } from 'rxjs';

import { AcademicoService } from '../../../services/academico';
import { PagoService } from '../../../services/pago';
import { PeriodoService } from '../../../services/periodo';
import { MESES, PlanCostos } from '../../../models/periodo.model';
import { CatalogoGrado, CatalogoSeccion } from '../../../models/academico.model';
import { CatalogoItem, TipoPago } from '../../../models/pago.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

@Component({
  selector: 'app-generar-cobros',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatProgressSpinnerModule, MatTooltipModule, EstadoFormulario],
  templateUrl: './generar-cobros.html',
  styleUrl: './generar-cobros.css'
})
export class GenerarCobros {

  private fb = inject(FormBuilder);
  private academicoService = inject(AcademicoService);
  private pagoService = inject(PagoService);
  private periodoService = inject(PeriodoService);
  private cdr = inject(ChangeDetectorRef);

  /** Planes de costos ya consultados, por período (null = no se pudo leer: sin sugerencia). */
  private planesPorPeriodo = new Map<number, PlanCostos[] | null>();
  /** Último monto sugerido: si el usuario no lo cambió, se reemplaza al cambiar nivel/tipo. */
  private montoSugerido: number | null = null;
  /** Texto bajo el monto: de dónde salió la sugerencia o por qué no aplica. */
  avisoPlan = '';
  avisoFueraDePlan = false;

  readonly tiposDisponibles: { value: TipoPago; label: string }[] = [
    { value: 'MATRICULA', label: 'Matrícula' },
    { value: 'PENSION', label: 'Pensión' },
    { value: 'OTRO', label: 'Otro' }
  ];

  readonly TODAS_SECCIONES = 0;
  readonly mesActualISO: string = new Date().toLocaleDateString('sv-SE').slice(0, 7);

  cargandoCatalogo = true;
  // Sin el catálogo (período / nivel / grado / sección) no se permite generar cobros.
  errorCatalogo = '';

  get datosListos(): boolean {
    return !this.cargandoCatalogo && !this.errorCatalogo;
  }
  generando = false;
  errorMensaje = '';

  periodosDisponibles: CatalogoItem[] = [];
  nivelesDisponibles: CatalogoItem[] = [];
  gradosDisponibles: CatalogoItem[] = [];
  seccionesDisponibles: CatalogoItem[] = [];

  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];

  form = this.fb.group({
    periodo: [null as number | null, Validators.required],
    nivel: [null as number | null, Validators.required],
    grado: [{ value: null as number | null, disabled: true }, Validators.required],
    seccion: [{ value: null as number | null, disabled: true }, Validators.required],
    tipo: [null as TipoPago | null, Validators.required],
    mes: [this.mesActualISO],
    monto: [null as number | null, [Validators.required, Validators.min(0.01)]],
    fecha: [this.mesActualISO + '-05', Validators.required],
    // Concepto: obligatorio en «Otro»; en matrícula/pensión, si queda vacío se arma solo.
    descripcion: ['']
  });

  /** Concepto que se usa si no se escribe uno («Pensión de marzo 2026», «Matrícula 2026»). */
  get conceptoPorDefecto(): string {
    const v = this.form.getRawValue();
    if (v.tipo === 'PENSION' && v.mes) {
      const [anio, mes] = v.mes.split('-').map(Number);
      return `Pensión de ${MESES[mes - 1].toLowerCase()} ${anio}`;
    }
    if (v.tipo === 'MATRICULA') {
      const periodo = this.periodosDisponibles.find(p => p.id === v.periodo)?.nombre ?? '';
      const anio = periodo.match(/\d{4}/)?.[0];
      return anio ? `Matrícula ${anio}` : 'Matrícula';
    }
    return '';
  }

  get conceptoObligatorio(): boolean {
    return this.form.value.tipo === 'OTRO';
  }

  get requiereMes(): boolean {
    return this.form.value.tipo === 'PENSION';
  }

  constructor(private dialogRef: MatDialogRef<GenerarCobros>) {
    const gradoCtrl = this.form.get('grado')!;
    const seccionCtrl = this.form.get('seccion')!;

    this.form.get('nivel')!.valueChanges.subscribe((nivel) => {
      this.form.patchValue({ grado: null, seccion: null }, { emitEvent: false });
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
      this.form.patchValue({ seccion: null }, { emitEvent: false });

      if (grado == null) {
        seccionCtrl.disable({ emitEvent: false });
        this.seccionesDisponibles = [];
      } else {
        seccionCtrl.enable({ emitEvent: false });
        this.seccionesDisponibles = this.seccionesRaw.filter(s => s.id_grado === grado).map(s => ({ id: s.id, nombre: s.nombre }));
      }
    });

    const c = this.form.controls;
    // Pensión: el vencimiento acompaña al mes elegido (día 5, como las que se generan al matricular).
    c.mes.valueChanges.subscribe(mes => {
      if (mes && !(c.fecha.value ?? '').startsWith(mes)) c.fecha.setValue(`${mes}-05`);
    });
    c.tipo.valueChanges.subscribe(tipo => {
      const mes = c.mes.value;
      if (tipo === 'PENSION' && mes && !(c.fecha.value ?? '').startsWith(mes)) c.fecha.setValue(`${mes}-05`);
    });

    merge(c.periodo.valueChanges, c.nivel.valueChanges, c.tipo.valueChanges, c.mes.valueChanges)
      .subscribe(() => this.sugerirMontoDelPlan());

    this.cargarCatalogo();
  }

  /**
   * Toma la matrícula o la pensión del plan de costos del período para el nivel elegido.
   * No pisa un monto escrito a mano; en pensiones avisa si el mes cae fuera de los meses del plan.
   */
  private sugerirMontoDelPlan(): void {
    const { periodo, nivel, tipo } = this.form.getRawValue();
    if (periodo == null || nivel == null || (tipo !== 'MATRICULA' && tipo !== 'PENSION')) {
      this.aplicarSugerencia(null, '');
      return;
    }
    if (!this.planesPorPeriodo.has(periodo)) {
      this.planesPorPeriodo.set(periodo, null);
      this.periodoService.obtenerPlanCostos(periodo).subscribe({
        next: planes => { this.planesPorPeriodo.set(periodo, planes); this.sugerirMontoDelPlan(); },
        // Sin plan legible se genera igual, con el monto que escriba el usuario.
        error: () => this.planesPorPeriodo.delete(periodo),
      });
      return;
    }
    const plan = this.planesPorPeriodo.get(periodo)?.find(p => p.id_nivel === nivel);
    const nombreNivel = this.nivelesDisponibles.find(n => n.id === nivel)?.nombre ?? 'este nivel';
    if (!plan) {
      this.aplicarSugerencia(null, `El período no tiene plan de costos para ${nombreNivel}: ingresa el monto.`);
      return;
    }
    if (tipo === 'MATRICULA') {
      this.aplicarSugerencia(Number(plan.monto_matricula), `Matrícula del plan de costos de ${nombreNivel}.`);
      return;
    }
    const mes = Number((this.form.controls.mes.value ?? '').slice(5, 7));
    const rango = `${MESES[plan.mes_primera_pension - 1]} a ${MESES[plan.mes_ultima_pension - 1]}`;
    const fuera = !!mes && (mes < plan.mes_primera_pension || mes > plan.mes_ultima_pension);
    this.aplicarSugerencia(Number(plan.monto_pension), fuera
      ? `Según el plan de costos, en ${MESES[mes - 1]} no se cobra pensión (${rango}).`
      : `Pensión del plan de costos de ${nombreNivel} (${rango}).`, fuera);
  }

  private aplicarSugerencia(monto: number | null, aviso: string, fuera = false): void {
    const actual = this.form.controls.monto.value;
    if (monto != null && (actual == null || actual === this.montoSugerido)) {
      this.form.controls.monto.setValue(monto, { emitEvent: false });
    }
    this.montoSugerido = monto;
    this.avisoPlan = aviso;
    this.avisoFueraDePlan = fuera;
    this.cdr.markForCheck();
  }

  // Se llama desde el constructor: solo markForCheck (detectChanges antes de que exista la vista
  // lanza "Should be run in update mode"). Sin zone.js, markForCheck igual agenda el redibujado.
  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';
    this.cdr.markForCheck();
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones }) => {
        this.nivelesDisponibles = niveles;
        this.periodosDisponibles = periodos;
        this.gradosRaw = grados;
        this.seccionesRaw = secciones;
        if (this.form.controls.periodo.value == null) {
          this.form.controls.periodo.setValue(this.academicoService.periodoActual(periodos)?.id ?? null);
        }
        this.cargandoCatalogo = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo académico.');
        this.cdr.markForCheck();
      }
    });
  }

  tooltipBloqueo(campo: 'grado' | 'seccion'): string {
    switch (campo) {
      case 'grado': return 'Primero selecciona un nivel';
      case 'seccion': return 'Primero selecciona un grado';
    }
  }

  cancelar(): void {
    if (this.generando) return;
    this.dialogRef.close(false);
  }

  generar(): void {
    if (!this.datosListos) return;
    if (this.form.invalid || (this.requiereMes && !this.form.value.mes)) {
      this.form.markAllAsTouched();
      this.errorMensaje = 'Completa todos los campos obligatorios.';
      return;
    }
    if (this.conceptoObligatorio && !(this.form.value.descripcion ?? '').trim()) {
      this.errorMensaje = 'Indica el concepto del cobro (p. ej. Uniforme, Paseo).';
      return;
    }
    // La pensión es la del mes elegido: su vencimiento tiene que caer en ese mes.
    if (this.requiereMes && !(this.form.value.fecha ?? '').startsWith(this.form.value.mes!)) {
      this.errorMensaje = 'La fecha de vencimiento debe estar dentro del mes de la pensión.';
      return;
    }

    const v = this.form.value;
    const seccion = v.seccion!;
    const secciones = seccion === this.TODAS_SECCIONES
      ? this.seccionesDisponibles.map(s => s.id)
      : [seccion];

    if (secciones.length === 0) return;

    this.generando = true;
    this.errorMensaje = '';

    const payload = {
      tipo: v.tipo!,
      monto: v.monto!,
      fecha_pago: v.fecha!,
      descripcion: (v.descripcion ?? '').trim() || this.conceptoPorDefecto || undefined
    };

    const peticiones = secciones.map(idSeccion =>
      this.pagoService.generarGrupo(
        { period_id: v.periodo!, level_id: v.nivel!, grade_id: v.grado!, section_id: idSeccion },
        payload
      )
    );

    forkJoin(peticiones).subscribe({
      next: (resultados) => {
        this.generando = false;
        const totalCreados = resultados.reduce((acc, r) => acc + (r?.data?.cobros_creados ?? 0), 0);
        this.dialogRef.close(totalCreados);
      },
      error: (err) => {
        this.generando = false;
        this.errorMensaje = mensajeErrorHttp(err, 'No se pudo generar los cobros. Intenta de nuevo.');
        console.error(err);
      }
    });
  }
}
