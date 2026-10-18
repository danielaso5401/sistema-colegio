import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/**
 * Estado de carga / error dentro de la grilla de contenido de un módulo. No muestra nada si
 * no está cargando ni hay error. En una tabla va en su propia fila:
 *   <tr *ngIf="cargando || error"><td colspan="N"><app-estado-grilla ...></app-estado-grilla></td></tr>
 */
@Component({
  selector: 'app-estado-grilla',
  standalone: true,
  imports: [MatIconModule, MatProgressSpinnerModule],
  template: `
    @if (cargando) {
      <div class="estado" role="status" aria-live="polite">
        <mat-spinner diameter="36"></mat-spinner>
        <span>{{ texto }}</span>
      </div>
    } @else if (error) {
      <div class="estado error" role="alert">
        <mat-icon>error_outline</mat-icon>
        <span>{{ error }}</span>
        <button type="button" (click)="reintentar.emit()">
          <mat-icon>refresh</mat-icon>
          Reintentar
        </button>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .estado {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 40px 16px;
      color: #64748b;
      font-size: 14px;
      text-align: center;
    }
    .estado.error { color: #b91c1c; }
    .estado.error > mat-icon { font-size: 36px; width: 36px; height: 36px; }
    button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: none;
      border-radius: 8px;
      padding: 8px 14px;
      background: #2563eb;
      color: white;
      font: inherit;
      cursor: pointer;
    }
    button:hover { background: #1d4ed8; }
    button mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `]
})
export class EstadoGrilla {
  @Input() cargando = false;
  @Input() error = '';
  @Input() texto = 'Cargando datos...';
  @Output() reintentar = new EventEmitter<void>();
}
