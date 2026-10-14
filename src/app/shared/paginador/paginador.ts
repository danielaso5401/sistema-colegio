import { Component, Input } from '@angular/core';
import { MatPaginatorModule } from '@angular/material/paginator';

import { Paginacion } from '../paginacion';

/** Paginador estándar de las tablas del sistema (ver Paginacion). Se oculta si no hay filas. */
@Component({
  selector: 'app-paginador',
  standalone: true,
  imports: [MatPaginatorModule],
  template: `
    @if (total > 0) {
      <mat-paginator
        class="paginador"
        [length]="total"
        [pageIndex]="pag.indice(total)"
        [pageSize]="pag.pageSize"
        [pageSizeOptions]="pag.opciones"
        (page)="pag.cambiar($event)"
        showFirstLastButtons>
      </mat-paginator>
    }
  `,
  styles: [`
    :host { display: block; }
    .paginador {
      background: transparent;
      border-top: 1px solid #f1f5f9;
      font-family: inherit;
    }
  `]
})
export class Paginador {
  @Input({ required: true }) pag!: Paginacion;
  @Input({ required: true }) total = 0;
}
