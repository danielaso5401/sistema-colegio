import { PageEvent } from '@angular/material/paginator';

/**
 * Estado de paginación de una tabla que se pagina en el navegador (la lista completa ya está
 * cargada). Solo recorta lo que se muestra: guardar, seleccionar todo, totales, etc. siguen
 * trabajando sobre la lista completa.
 *
 * Uso en la plantilla:
 *   <tr *ngFor="let x of pag.pagina(lista)">...
 *   <app-paginador [pag]="pag" [total]="lista.length"></app-paginador>
 */
export class Paginacion {

  pageIndex = 0;
  readonly opciones: number[];

  // Cuando cambia el total (se filtró o se recargó la lista) se vuelve a la primera página,
  // para no quedar parado en una página que ya no existe o que muestra otra cosa.
  private ultimoTotal: number | null = null;

  constructor(public pageSize = 10, opciones: number[] = [10, 25, 50, 100]) {
    this.opciones = opciones.includes(pageSize) ? opciones : [pageSize, ...opciones].sort((a, b) => a - b);
  }

  /** Filas de la página actual. */
  pagina<T>(items: readonly T[] | null | undefined): T[] {
    const lista = items ?? [];
    const indice = this.indice(lista.length);
    return lista.slice(indice * this.pageSize, (indice + 1) * this.pageSize);
  }

  /** Página actual, ya ajustada al total (nunca queda fuera de rango). */
  indice(total: number): number {
    if (this.ultimoTotal !== null && this.ultimoTotal !== total) this.pageIndex = 0;
    this.ultimoTotal = total;

    const ultima = Math.max(Math.ceil(total / this.pageSize) - 1, 0);
    this.pageIndex = Math.min(this.pageIndex, ultima);
    return this.pageIndex;
  }

  /** Posición (1, 2, 3...) en la lista completa de la fila `i` de la página actual. */
  numero(i: number): number {
    return this.pageIndex * this.pageSize + i + 1;
  }

  cambiar(e: PageEvent): void {
    this.pageIndex = e.pageIndex;
    this.pageSize = e.pageSize;
  }

  reiniciar(): void {
    this.pageIndex = 0;
  }
}
