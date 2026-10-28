import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';

import { AcademicoService } from '../services/academico';
import { AlumnoCarnet, CarnetsService } from '../services/carnets';
import { CatalogoPeriodo, CatalogoSeccion } from '../models/academico.model';
import { EstadoGrilla } from '../shared/estado-grilla/estado-grilla';
import { notificarErrorAccion, notificarErrorCarga } from '../shared/notificar-error';
import { compararGrados, ordenDeNivel } from '../gradosSecciones/estructura';

/** Carnets por hoja A4 (2 columnas x 4 filas de 9 x 6 cm), igual que el backend. */
export const CARNETS_POR_HOJA = 8;

interface OpcionGrado { id: number; etiqueta: string; }

@Component({
  selector: 'app-carnets',
  standalone: true,
  imports: [FormsModule, MatIconModule, MatProgressSpinnerModule, EstadoGrilla],
  templateUrl: './carnets.html',
  styleUrl: './carnets.css',
})
export class Carnets implements OnInit {

  private academicoService = inject(AcademicoService);
  private carnetsService = inject(CarnetsService);

  readonly cargando = signal(true);
  readonly error = signal('');
  readonly periodos = signal<CatalogoPeriodo[]>([]);
  readonly grados = signal<OpcionGrado[]>([]);
  private readonly secciones = signal<CatalogoSeccion[]>([]);

  readonly idPeriodo = signal<number | null>(null);
  readonly idGrado = signal<number | null>(null);
  readonly idSeccion = signal<number | null>(null);

  readonly alumnos = signal<AlumnoCarnet[]>([]);
  readonly cargandoAlumnos = signal(false);
  readonly generando = signal(false);

  /** Secciones del grado elegido, por letra. */
  readonly seccionesDelGrado = computed(() => this.secciones()
    .filter(s => s.id_grado === this.idGrado())
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));

  readonly hojas = computed(() => Math.ceil(this.alumnos().length / CARNETS_POR_HOJA));

  ngOnInit(): void {
    this.cargarCatalogos();
  }

  cargarCatalogos(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      periodos: this.academicoService.getPeriodos(),
      niveles: this.academicoService.getNiveles(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
    }).subscribe({
      next: ({ periodos, niveles, grados, secciones }) => {
        const nivel = new Map(niveles.map(n => [n.id, n.nombre]));
        this.grados.set([...grados]
          .sort((a, b) => ordenDeNivel(nivel.get(a.id_level) ?? '') - ordenDeNivel(nivel.get(b.id_level) ?? '')
            || compararGrados(a.nombre, b.nombre))
          .map(g => ({ id: g.id, etiqueta: `${g.nombre} ${nivel.get(g.id_level) ?? ''}`.trim() })));
        this.secciones.set(secciones);
        this.periodos.set([...periodos].sort((a, b) => (b.anio ?? 0) - (a.anio ?? 0)));
        this.idPeriodo.set(this.academicoService.periodoActual(periodos)?.id ?? null);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(notificarErrorCarga(err, 'No se pudieron cargar los períodos, grados y secciones.'));
      }
    });
  }

  cambiarPeriodo(id: number | null): void {
    this.idPeriodo.set(id);
    this.buscarAlumnos();
  }

  cambiarGrado(id: number | null): void {
    this.idGrado.set(id);
    this.idSeccion.set(null);
    this.buscarAlumnos();
  }

  cambiarSeccion(id: number | null): void {
    this.idSeccion.set(id);
    this.buscarAlumnos();
  }

  /** Vista previa: quiénes van a salir en el PDF. */
  buscarAlumnos(): void {
    const filtros = this.filtros();
    if (!filtros) {
      this.alumnos.set([]);
      return;
    }
    this.cargandoAlumnos.set(true);
    this.carnetsService.alumnos(filtros).subscribe({
      next: (alumnos) => {
        this.alumnos.set(alumnos);
        this.cargandoAlumnos.set(false);
      },
      error: (err) => {
        this.alumnos.set([]);
        this.cargandoAlumnos.set(false);
        notificarErrorCarga(err, 'No se pudo obtener la lista de alumnos.');
      }
    });
  }

  generarPdf(): void {
    const filtros = this.filtros();
    if (!filtros || !this.alumnos().length || this.generando()) return;
    this.generando.set(true);
    this.carnetsService.pdf(filtros).subscribe({
      next: (blob) => {
        this.generando.set(false);
        this.descargar(blob, this.nombreArchivo());
      },
      error: (err) => {
        this.generando.set(false);
        notificarErrorAccion(err, 'No se pudieron generar los carnets');
      }
    });
  }

  private filtros() {
    const idPeriodo = this.idPeriodo(), idGrado = this.idGrado();
    return idPeriodo && idGrado ? { id_periodo: idPeriodo, id_grado: idGrado, id_seccion: this.idSeccion() } : null;
  }

  private nombreArchivo(): string {
    const grado = this.grados().find(g => g.id === this.idGrado())?.etiqueta ?? '';
    const seccion = this.seccionesDelGrado().find(s => s.id === this.idSeccion())?.nombre ?? '';
    const partes = ['carnets', grado, seccion].filter(Boolean).join('_');
    return partes.normalize('NFD').replace(/[̀-ͯ°]/g, '').replace(/[^\w-]+/g, '-').toLowerCase() + '.pdf';
  }

  private descargar(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
