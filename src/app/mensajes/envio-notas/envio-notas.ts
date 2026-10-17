import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { MensajesService } from '../../services/mensajes';
import { AcademicoService } from '../../services/academico';
import { AccesoService } from '../../services/acceso';
import { Paginacion } from '../../shared/paginacion';
import { Paginador } from '../../shared/paginador/paginador';
import { CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../models/academico.model';
import { AlumnoBoleta, Bimestre, BoletasSeccion, FiltroBoletas } from '../../models/mensaje.model';

const BIMESTRES: { value: Bimestre; label: string }[] = [
  { value: 'I', label: 'Bimestre I' },
  { value: 'II', label: 'Bimestre II' },
  { value: 'III', label: 'Bimestre III' },
  { value: 'IV', label: 'Bimestre IV' },
];

/** Bimestre en curso según el calendario escolar peruano (mar-may, may-jul, ago-oct, oct-dic). */
function bimestreActual(): Bimestre {
  const mes = new Date().getMonth() + 1;
  if (mes >= 3 && mes <= 5) return 'I';
  if (mes >= 6 && mes <= 7) return 'II';
  if (mes >= 8 && mes <= 10) return 'III';
  return 'IV';
}

@Component({
  selector: 'app-envio-notas',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule, Paginador],
  templateUrl: './envio-notas.html',
  styleUrl: './envio-notas.css'
})
export class EnvioNotas implements OnInit {

  private mensajesService = inject(MensajesService);
  private academicoService = inject(AcademicoService);
  private cdr = inject(ChangeDetectorRef);
  accesoService = inject(AccesoService);

  readonly bimestres = BIMESTRES;
  pag = new Paginacion();

  // ===== Catálogo y filtros =====
  periodos: CatalogoPeriodo[] = [];
  niveles: CatalogoNivel[] = [];
  private grados: CatalogoGrado[] = [];
  private secciones: CatalogoSeccion[] = [];
  cargandoCatalogo = true;

  idPeriodo: number | null = null;
  idNivel: number | null = null;
  idGrado: number | null = null;
  idSeccion: number | null = null;
  bimestre: Bimestre = bimestreActual();

  get gradosDelNivel(): CatalogoGrado[] {
    return this.idNivel ? this.grados.filter(g => g.id_level === this.idNivel) : [];
  }

  get seccionesDelGrado(): CatalogoSeccion[] {
    return this.idGrado ? this.secciones.filter(s => s.id_grado === this.idGrado) : [];
  }

  // ===== Boletas =====
  datos: BoletasSeccion | null = null;
  cargando = false;
  busqueda = '';
  seleccionados = new Set<number>();
  expandido: number | null = null;
  enviando = false;

  get alumnosFiltrados(): AlumnoBoleta[] {
    const alumnos = this.datos?.alumnos ?? [];
    const q = this.busqueda.trim().toLowerCase();
    if (!q) return alumnos;
    return alumnos.filter(a =>
      a.estudiante.toLowerCase().includes(q) || (a.codigo ?? '').toLowerCase().includes(q) || (a.email ?? '').toLowerCase().includes(q)
    );
  }

  /** Solo se puede enviar a quien tiene correo y al menos un curso con nota. */
  enviable(a: AlumnoBoleta): boolean {
    return !!a.email && a.cursos.length > 0;
  }

  get enviables(): AlumnoBoleta[] {
    return this.alumnosFiltrados.filter(a => this.enviable(a));
  }

  get todosSeleccionados(): boolean {
    const e = this.enviables;
    return e.length > 0 && e.every(a => this.seleccionados.has(a.id_estudiante));
  }

  ngOnInit(): void {
    forkJoin({
      periodos: this.academicoService.getPeriodos(),
      niveles: this.academicoService.getNiveles(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
    }).subscribe({
      next: ({ periodos, niveles, grados, secciones }) => {
        this.periodos = periodos ?? [];
        this.niveles = niveles ?? [];
        this.grados = grados ?? [];
        this.secciones = secciones ?? [];
        this.idPeriodo = this.academicoService.periodoActual(this.periodos)?.id ?? null;
        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
        Swal.fire({ icon: 'error', title: 'No se pudo cargar el catálogo académico', text: err?.error?.message || '' });
      }
    });
  }

  cambioNivel(): void {
    this.idGrado = null;
    this.idSeccion = null;
    this.limpiar();
  }

  cambioGrado(): void {
    this.idSeccion = null;
    const secciones = this.seccionesDelGrado;
    // Si el grado tiene una sola sección, se elige sola.
    if (secciones.length === 1) this.idSeccion = secciones[0].id;
    this.cargar();
  }

  private filtro(): FiltroBoletas | null {
    if (!this.idPeriodo || !this.idGrado || !this.idSeccion || !this.bimestre) return null;
    return { id_periodo: this.idPeriodo, id_grado: this.idGrado, id_seccion: this.idSeccion, bimestre: this.bimestre };
  }

  private limpiar(): void {
    this.datos = null;
    this.seleccionados.clear();
    this.expandido = null;
  }

  cargar(): void {
    const filtro = this.filtro();
    this.limpiar();
    if (!filtro) return;

    this.cargando = true;
    this.mensajesService.getBoletasNotas(filtro).subscribe({
      next: (resp) => {
        this.datos = resp.data;
        this.cargando = false;
        this.pag.reiniciar();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.cdr.detectChanges();
        Swal.fire({ icon: 'error', title: 'No se pudieron cargar las notas', text: err?.error?.message || '' });
      }
    });
  }

  alternar(a: AlumnoBoleta): void {
    if (!this.enviable(a)) return;
    if (this.seleccionados.has(a.id_estudiante)) this.seleccionados.delete(a.id_estudiante);
    else this.seleccionados.add(a.id_estudiante);
  }

  alternarTodos(): void {
    if (this.todosSeleccionados) this.enviables.forEach(a => this.seleccionados.delete(a.id_estudiante));
    else this.enviables.forEach(a => this.seleccionados.add(a.id_estudiante));
  }

  verBoleta(a: AlumnoBoleta): void {
    this.expandido = this.expandido === a.id_estudiante ? null : a.id_estudiante;
  }

  componentes(c: AlumnoBoleta['cursos'][number]): string {
    return c.componentes.map(x => `${x.nombre}: ${x.nota ?? '—'}`).join(' · ');
  }

  fechaHora(iso: string | null): string {
    if (!iso) return '';
    return new Date(iso).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  enviar(): void {
    const filtro = this.filtro();
    if (!filtro || this.seleccionados.size === 0) return;

    const ids = [...this.seleccionados];
    const yaEnviados = (this.datos?.alumnos ?? []).filter(a => ids.includes(a.id_estudiante) && a.enviado_at).length;

    Swal.fire({
      title: `¿Enviar ${ids.length} boleta(s) de notas?`,
      html: `${this.datos?.bimestre} · ${this.datos?.grado} "${this.datos?.seccion}"`
        + (yaEnviados ? `<br><small>${yaEnviados} alumno(s) ya recibieron esta boleta; se les enviará de nuevo.</small>` : ''),
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar'
    }).then(r => {
      if (!r.isConfirmed) return;

      this.enviando = true;
      this.cdr.detectChanges();
      this.mensajesService.enviarBoletasNotas(filtro, ids).subscribe({
        next: (resp) => {
          this.enviando = false;
          const resultados = resp.data?.resultados ?? [];
          const fallidos = resultados.filter(x => !x.ok);
          const nombre = (id: number) => this.datos?.alumnos.find(a => a.id_estudiante === id)?.estudiante ?? `#${id}`;

          Swal.fire({
            icon: fallidos.length === 0 ? 'success' : (fallidos.length === resultados.length ? 'error' : 'warning'),
            title: resp.message,
            html: fallidos.length
              ? '<div style="text-align:left;font-size:13px">' + fallidos.map(f => `<b>${nombre(f.id_estudiante)}</b>: ${f.error ?? 'Error'}`).join('<br>') + '</div>'
              : ''
          });
          this.cargar();
        },
        error: (err) => {
          this.enviando = false;
          this.cdr.detectChanges();
          Swal.fire({ icon: 'error', title: 'No se pudieron enviar las boletas', text: err?.error?.message || '' });
        }
      });
    });
  }
}
