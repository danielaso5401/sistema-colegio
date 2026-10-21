import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogRef } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CourseService } from '../../../services/course';
import { AcademicoService } from '../../../services/academico';
import { CatalogoNivel } from '../../../models/academico.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

// Palabras sin peso semántico: se ignoran al armar el acrónimo del código
const PALABRAS_IGNORADAS = new Set([
  'DE', 'DEL', 'LA', 'EL', 'LOS', 'LAS', 'Y', 'EN', 'PARA', 'CON', 'A', 'AL', 'UN', 'UNA', 'SU', 'SUS'
]);

@Component({
  selector: 'app-crear-cursos',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    EstadoFormulario
  ],
  templateUrl: './crear-cursos.html',
  styleUrl: './crear-cursos.css'
})
export class CrearCursos implements OnInit {

  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);

  loading = false;
  errorMensaje = '';

  // Cargado desde /academic/levels/
  cargandoNiveles = true;
  errorNiveles = '';
  cargandoCodigos = true;
  errorCodigos = '';
  niveles: CatalogoNivel[] = [];

  // Códigos ya existentes (de /academic/course-list/), para sugerir uno único al generarlo
  private codigosExistentes = new Set<string>();

  // Mientras sea true, el código se recalcula solo con cada cambio de nombre; se apaga en
  // cuanto el usuario lo edita a mano, para no pisarle su valor.
  codigoAutogenerado = true;

  curso = {
    codigo: '',
    nombre: '',
    descripcion: '',
    horas: null as number | null,
    level_id: null as number | null,
    estado: 'ACTIVO'
  };

  constructor(
    private dialogRef: MatDialogRef<CrearCursos>,
    private courseService: CourseService
  ) {}

  ngOnInit(): void {
    this.cargarDatos();
  }

  /** El formulario solo se puede guardar cuando cargaron los niveles y los códigos existentes. */
  get datosListos(): boolean {
    return !this.cargandoNiveles && !this.cargandoCodigos && !this.errorNiveles && !this.errorCodigos;
  }

  get errorDatos(): string {
    return this.errorNiveles || this.errorCodigos;
  }

  cargarDatos(): void {
    this.cargandoNiveles = true;
    this.cargandoCodigos = true;
    this.errorNiveles = '';
    this.errorCodigos = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor

    this.academicoService.getNiveles().subscribe({
      next: (niveles) => {
        this.niveles = niveles;
        this.cargandoNiveles = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoNiveles = false;
        this.errorNiveles = notificarErrorCarga(err, 'No se pudo cargar el catálogo de niveles.');
        this.cdr.detectChanges();
      }
    });

    this.courseService.getAll().subscribe({
      next: (cursos: any[]) => {
        (Array.isArray(cursos) ? cursos : []).forEach(c => {
          if (c?.codigo) this.codigosExistentes.add(String(c.codigo).toUpperCase());
        });
        this.cargandoCodigos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCodigos = false;
        this.errorCodigos = notificarErrorCarga(err, 'No se pudieron cargar los códigos de curso existentes.');
        this.cdr.detectChanges();
      }
    });
  }

  onNombreCambiado(valor: string): void {
    this.curso.nombre = valor;
    if (this.codigoAutogenerado) {
      this.curso.codigo = this.generarCodigo(valor);
    }
  }

  onCodigoEditadoManualmente(valor: string): void {
    this.curso.codigo = valor;
    this.codigoAutogenerado = false;
  }

  regenerarCodigo(): void {
    this.codigoAutogenerado = true;
    this.curso.codigo = this.generarCodigo(this.curso.nombre);
  }

  // A partir del nombre arma un acrónimo en mayúsculas (ignorando tildes, símbolos y
  // conectores como "de"/"la") y lo desambigua contra los códigos ya existentes.
  private generarCodigo(nombre: string): string {
    const limpio = (nombre || '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, '')
      .trim();

    if (!limpio) return '';

    const todasLasPalabras = limpio.split(/\s+/).filter(Boolean);
    const relevantes = todasLasPalabras.filter(p => !PALABRAS_IGNORADAS.has(p));
    const palabras = relevantes.length > 0 ? relevantes : todasLasPalabras;

    let base: string;
    if (palabras.length === 1) {
      base = palabras[0].slice(0, 6);
    } else {
      base = palabras.slice(0, 4).map(p => p.charAt(0)).join('');
      if (base.length < 3) {
        base = (palabras[0].slice(0, 3) + base).slice(0, 6);
      }
    }

    return this.hacerUnico(base);
  }

  private hacerUnico(base: string): string {
    if (!this.codigosExistentes.has(base)) return base;
    let sufijo = 2;
    while (this.codigosExistentes.has(`${base}${sufijo}`)) sufijo++;
    return `${base}${sufijo}`;
  }

  cancelar() {
    if (this.loading) return;
    this.dialogRef.close();
  }

  guardar() {
    if (!this.datosListos) return;
    if (!this.validarFormulario()) return;

    this.loading = true;
    this.errorMensaje = '';

    const body = {
      codigo: this.curso.codigo.trim().toUpperCase(),
      nombre: this.curso.nombre.trim(),
      descripcion: this.curso.descripcion.trim(),
      horas: this.curso.horas,
      estado: this.curso.estado,
      level_id: this.curso.level_id,
      organization_id: 1,
      created_by: 1,
      updated_by: 1,
      status: this.curso.estado
    };

    this.courseService.create(body).subscribe({

      next: (response) => {
        this.loading = false;
        this.dialogRef.close(response);
      },

      error: err => {
        this.loading = false;
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al crear el curso. Intenta de nuevo.');
        console.error(err);
        this.cdr.detectChanges();
      }

    });

  }

  private validarFormulario(): boolean {
    if (!this.curso.nombre.trim()) {
      this.errorMensaje = 'El nombre del curso es obligatorio.';
      return false;
    }
    if (!this.curso.codigo.trim()) {
      this.errorMensaje = 'El código del curso es obligatorio.';
      return false;
    }
    if (!this.curso.level_id) {
      this.errorMensaje = 'Selecciona el nivel al que pertenece el curso.';
      return false;
    }
    if (!this.curso.horas || this.curso.horas <= 0) {
      this.errorMensaje = 'Las horas deben ser un número mayor a 0.';
      return false;
    }

    this.errorMensaje = '';
    return true;
  }

}
