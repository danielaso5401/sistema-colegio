import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin } from 'rxjs';

import { AcademicoService } from '../../services/academico';
import { EnrollmentService } from '../../services/enrollment';
import { StudentService } from '../../services/student';
import { CatalogoGrado, CatalogoPeriodo, CatalogoSeccion } from '../../models/academico.model';
import { LibretaAlumnoView } from '../libreta-alumno/libreta-alumno';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorCarga } from '../../shared/notificar-error';

/** Alumno matriculado en el período elegido (una fila por alumno). */
interface AlumnoMatriculado {
  id_matricula: number;
  id_estudiante: number;
  codigo: string;
  nombre: string;
  grado: string;
  seccion: string;
  estado: string;
}

const MAX_RESULTADOS = 12;

function lista(resp: any): any[] {
  return Array.isArray(resp) ? resp : (Array.isArray(resp?.data) ? resp.data : []);
}

/** Sin tildes ni mayúsculas, para que "maria" encuentre "María". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-notas-por-alumno',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, LibretaAlumnoView, EstadoGrilla],
  templateUrl: './notas-por-alumno.html',
  styleUrl: './notas-por-alumno.css'
})
export class NotasPorAlumno implements OnInit {

  private academicoService = inject(AcademicoService);
  private enrollmentService = inject(EnrollmentService);
  private studentService = inject(StudentService);
  private cdr = inject(ChangeDetectorRef);

  periodos: CatalogoPeriodo[] = [];
  private grados: CatalogoGrado[] = [];
  private secciones: CatalogoSeccion[] = [];
  // id_estudiante -> {codigo, nombre}; se carga una vez (vw_students).
  private estudiantes = new Map<number, { codigo: string; nombre: string }>();

  idPeriodo: number | null = null;
  cargandoCatalogo = true;
  cargandoAlumnos = false;
  errorCatalogo = '';
  errorAlumnos = '';

  alumnos: AlumnoMatriculado[] = [];
  busqueda = '';
  seleccionado: AlumnoMatriculado | null = null;

  get resultados(): AlumnoMatriculado[] {
    const q = normalizar(this.busqueda.trim());
    if (!q) return this.alumnos.slice(0, MAX_RESULTADOS);
    return this.alumnos
      .filter(a => normalizar(`${a.nombre} ${a.codigo}`).includes(q))
      .slice(0, MAX_RESULTADOS);
  }

  get totalCoincidencias(): number {
    const q = normalizar(this.busqueda.trim());
    return q ? this.alumnos.filter(a => normalizar(`${a.nombre} ${a.codigo}`).includes(q)).length : this.alumnos.length;
  }

  ngOnInit(): void {
    this.cargarCatalogo();
  }

  /** Reintento desde la grilla: si falló el catálogo se recarga todo; si no, solo los alumnos. */
  reintentar(): void {
    if (this.errorCatalogo) this.cargarCatalogo();
    else this.cargarAlumnos();
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    forkJoin({
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      estudiantes: this.studentService.getAllView(),
    }).subscribe({
      next: ({ periodos, grados, secciones, estudiantes }) => {
        this.periodos = periodos ?? [];
        this.grados = grados ?? [];
        this.secciones = secciones ?? [];
        for (const e of lista(estudiantes)) {
          this.estudiantes.set(e.id_estudiante, { codigo: e.codigo ?? '', nombre: e.estudiante ?? '' });
        }
        this.idPeriodo = this.academicoService.periodoActual(this.periodos)?.id ?? null;
        this.cargandoCatalogo = false;
        this.cargarAlumnos();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo de alumnos.');
        this.cdr.detectChanges();
      }
    });
  }

  cargarAlumnos(): void {
    this.seleccionado = null;
    this.alumnos = [];
    this.errorAlumnos = '';
    if (!this.idPeriodo) {
      this.cdr.detectChanges();
      return;
    }

    this.cargandoAlumnos = true;
    this.cdr.detectChanges();
    this.enrollmentService.listar({ id_periodo: this.idPeriodo }).subscribe({
      next: (resp) => {
        // Una fila por alumno: si tiene varias matrículas en el período, gana la vigente.
        const porAlumno = new Map<number, any>();
        for (const m of lista(resp)) {
          const previa = porAlumno.get(m.id_estudiante);
          if (!previa || (previa.estado !== 'MATRICULADO' && m.estado === 'MATRICULADO')) porAlumno.set(m.id_estudiante, m);
        }

        this.alumnos = [...porAlumno.values()].map(m => {
          const e = this.estudiantes.get(m.id_estudiante);
          return {
            id_matricula: m.id_matricula,
            id_estudiante: m.id_estudiante,
            codigo: e?.codigo ?? '',
            nombre: e?.nombre || `Alumno #${m.id_estudiante}`,
            grado: this.grados.find(g => g.id === m.id_grado)?.nombre ?? '',
            seccion: this.secciones.find(s => s.id === m.id_seccion)?.nombre ?? '',
            estado: m.estado,
          };
        }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

        this.cargandoAlumnos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoAlumnos = false;
        this.errorAlumnos = notificarErrorCarga(err, 'No se pudieron cargar los alumnos.');
        this.cdr.detectChanges();
      }
    });
  }

  elegir(a: AlumnoMatriculado): void {
    this.seleccionado = a;
  }

  cambiarAlumno(): void {
    this.seleccionado = null;
  }
}
