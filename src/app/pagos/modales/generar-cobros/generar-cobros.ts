import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';

import { AcademicoService } from '../../../services/academico';
import { PagoService } from '../../../services/pago';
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
  private cdr = inject(ChangeDetectorRef);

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
    fecha: [this.mesActualISO + '-05', Validators.required]
  });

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

    this.cargarCatalogo();
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';
    this.cdr.detectChanges();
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
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo académico.');
        this.cdr.detectChanges();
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
      fecha_pago: v.fecha!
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
