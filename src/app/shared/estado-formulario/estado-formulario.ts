import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/**
 * Aviso compacto para formularios: mientras cargan los datos que necesitan sus campos (catálogos,
 * registro a editar...) o si fallaron. El botón de guardar del formulario debe quedar deshabilitado
 * en ese tiempo ([disabled]="... || !datosListos"). No muestra nada cuando todo cargó bien.
 */
@Component({
  selector: 'app-estado-formulario',
  standalone: true,
  imports: [MatIconModule, MatProgressSpinnerModule],
  template: `
    @if (cargando) {
      <div class="aviso" role="status" aria-live="polite">
        <mat-spinner diameter="16"></mat-spinner>
        <span>{{ texto }}</span>
      </div>
    } @else if (error) {
      <div class="aviso error" role="alert">
        <mat-icon>error_outline</mat-icon>
        <span>{{ error }} No se puede guardar hasta que carguen todos los datos.</span>
        <button type="button" (click)="reintentar.emit()">Reintentar</button>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .aviso {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 8px 0;
      padding: 8px 12px;
      border-radius: 8px;
      background: #f1f5f9;
      color: #475569;
      font-size: 13px;
      line-height: 1.35;
    }
    .aviso.error { background: #fef2f2; color: #b91c1c; }
    .aviso mat-icon { flex: none; font-size: 18px; width: 18px; height: 18px; }
    .aviso mat-spinner { flex: none; }
    .aviso span { flex: 1; }
    button {
      flex: none;
      border: none;
      background: none;
      padding: 0;
      color: #2563eb;
      font: inherit;
      font-weight: 600;
      text-decoration: underline;
      cursor: pointer;
    }
  `]
})
export class EstadoFormulario {
  @Input() cargando = false;
  @Input() error = '';
  @Input() texto = 'Cargando datos del formulario...';
  @Output() reintentar = new EventEmitter<void>();
}
