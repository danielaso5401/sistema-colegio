import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

import { NotaService } from '../../services/nota';
import { Bimestre, CursoLibreta, LibretaAlumno } from '../../models/nota.model';
import { EstadoGrilla } from '../../shared/estado-grilla/estado-grilla';
import { notificarErrorCarga } from '../../shared/notificar-error';

/**
 * Libreta de un alumno: todos sus cursos con nota en los cuatro bimestres, con el detalle
 * de evaluaciones de cada curso. La usan el diálogo de la grilla (NotasAlumno) y la
 * pestaña "Por alumno" del módulo de Notas.
 */
@Component({
  selector: 'app-libreta-alumno',
  standalone: true,
  imports: [CommonModule, MatIconModule, EstadoGrilla],
  templateUrl: './libreta-alumno.html',
  styleUrl: './libreta-alumno.css'
})
export class LibretaAlumnoView implements OnChanges {

  private notaService = inject(NotaService);
  private cdr = inject(ChangeDetectorRef);

  @Input({ required: true }) idMatricula!: number;
  /** Bimestre a resaltar (el que se está viendo en la grilla), si hay. */
  @Input() bimestre: Bimestre | null = null;
  /** Curso que se abre desplegado al cargar, si el alumno tiene notas en él. */
  @Input() idCursoAbierto: number | null = null;

  @Output() cargada = new EventEmitter<LibretaAlumno>();

  readonly bimestres: Bimestre[] = ['I', 'II', 'III', 'IV'];

  cargando = true;
  errorMensaje = '';
  libreta: LibretaAlumno | null = null;
  abiertos = new Set<number>();

  ngOnChanges(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorMensaje = '';
    this.libreta = null;
    this.abiertos.clear();

    const id = this.idMatricula;
    this.notaService.obtenerLibreta(id).subscribe({
      next: (resp) => {
        if (id !== this.idMatricula) return; // llegó la respuesta de un alumno anterior
        this.libreta = resp.data;
        if (this.idCursoAbierto && this.libreta?.cursos.some(c => c.id_curso === this.idCursoAbierto)) {
          this.abiertos.add(this.idCursoAbierto);
        }
        this.cargando = false;
        this.cargada.emit(resp.data);
        this.cdr.detectChanges();
      },
      error: (err) => {
        if (id !== this.idMatricula) return;
        this.errorMensaje = notificarErrorCarga(err, 'No se pudieron cargar las notas del alumno.');
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  alternar(c: CursoLibreta): void {
    if (this.abiertos.has(c.id_curso)) this.abiertos.delete(c.id_curso);
    else this.abiertos.add(c.id_curso);
  }

  /** Clase de color según la nota, con la nota aprobatoria configurada (AD/A con 18/14 como en la grilla). */
  claseNota(nota: number | null | undefined): string {
    if (nota === null || nota === undefined) return 'nota-vacia';
    if (nota >= 18) return 'nota-ad';
    if (nota >= 14) return 'nota-a';
    if (nota >= (this.libreta?.nota_aprobatoria ?? 11)) return 'nota-b';
    return 'nota-c';
  }
}
