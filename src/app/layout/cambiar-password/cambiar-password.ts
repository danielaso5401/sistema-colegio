import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import Swal from 'sweetalert2';

import { ConfiguracionService } from '../../services/configuracion';
import { mensajeErrorHttp } from '../../shared/notificar-error';

/**
 * Cambio de la propia contraseña, disponible para CUALQUIER usuario desde el menú lateral, sin
 * importar los módulos que tenga habilitados (el backend también lo permite siempre: ver
 * SIEMPRE_PERMITIDO en security/permissions.py). No depende del módulo Configuración.
 */
@Component({
  selector: 'app-cambiar-password',
  standalone: true,
  imports: [FormsModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <form class="modal" (ngSubmit)="guardar()" autocomplete="off">
      <div class="cabecera">
        <div>
          <h2>Cambiar contraseña</h2>
          <p>Por seguridad, primero confirma tu contraseña actual.</p>
        </div>
        <button type="button" class="cerrar" [disabled]="guardando" (click)="cerrar()" aria-label="Cerrar">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <label>
        <span>Contraseña actual</span>
        <div class="campo">
          <input [type]="mostrar ? 'text' : 'password'" name="actual" [(ngModel)]="actual"
                 autocomplete="current-password" [disabled]="guardando" (ngModelChange)="error = ''">
        </div>
      </label>

      <label>
        <span>Nueva contraseña</span>
        <div class="campo">
          <input [type]="mostrar ? 'text' : 'password'" name="nueva" [(ngModel)]="nueva"
                 autocomplete="new-password" [disabled]="guardando" (ngModelChange)="error = ''">
        </div>
        <small [class.ok]="nueva.length >= 8">Mínimo 8 caracteres ({{ nueva.length }}/8)</small>
      </label>

      <label>
        <span>Confirmar nueva contraseña</span>
        <div class="campo">
          <input [type]="mostrar ? 'text' : 'password'" name="confirmar" [(ngModel)]="confirmar"
                 autocomplete="new-password" [disabled]="guardando" (ngModelChange)="error = ''">
        </div>
        @if (confirmar && confirmar !== nueva) {
          <small class="mal">No coincide con la nueva contraseña.</small>
        }
      </label>

      <label class="ver">
        <input type="checkbox" name="mostrar" [(ngModel)]="mostrar"> Mostrar contraseñas
      </label>

      @if (error) {
        <p class="error" role="alert"><mat-icon>error_outline</mat-icon> {{ error }}</p>
      }

      <div class="acciones">
        <button type="button" class="secundario" [disabled]="guardando" (click)="cerrar()">Cancelar</button>
        <button type="submit" class="primario" [disabled]="guardando || !valido">
          @if (guardando) { <mat-spinner diameter="16"></mat-spinner> }
          {{ guardando ? 'Guardando...' : 'Cambiar contraseña' }}
        </button>
      </div>
    </form>
  `,
  styles: [`
    .modal { display: flex; flex-direction: column; gap: 14px; padding: 24px; width: min(420px, 100%); box-sizing: border-box; font-family: inherit; }
    .cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    h2 { margin: 0; font-size: 18px; color: #0f172a; }
    .cabecera p { margin: 4px 0 0; font-size: 13px; color: #64748b; }
    .cerrar { border: none; background: none; cursor: pointer; color: #64748b; padding: 4px; border-radius: 8px; }
    .cerrar:hover { background: #f1f5f9; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: #334155; font-weight: 500; }
    .campo input { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font: inherit; font-size: 14px; }
    .campo input:focus { outline: none; border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15); }
    small { font-weight: 400; color: #94a3b8; }
    small.ok { color: #15803d; }
    small.mal { color: #dc2626; }
    .ver { flex-direction: row; align-items: center; gap: 8px; font-weight: 400; cursor: pointer; }
    .error { display: flex; align-items: center; gap: 6px; margin: 0; padding: 8px 12px; border-radius: 8px; background: #fef2f2; color: #b91c1c; font-size: 13px; }
    .error mat-icon { font-size: 18px; width: 18px; height: 18px; flex: none; }
    .acciones { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }
    .acciones button { display: inline-flex; align-items: center; gap: 6px; padding: 9px 16px; border-radius: 8px; font: inherit; font-size: 14px; cursor: pointer; }
    .secundario { border: 1px solid #cbd5e1; background: white; color: #334155; }
    .primario { border: none; background: #2563eb; color: white; }
    .primario:disabled, .secundario:disabled { opacity: 0.6; cursor: not-allowed; }
  `]
})
export class CambiarPassword {
  private dialogRef = inject(MatDialogRef<CambiarPassword>);
  private configuracionService = inject(ConfiguracionService);
  private cdr = inject(ChangeDetectorRef);

  actual = '';
  nueva = '';
  confirmar = '';
  mostrar = false;
  guardando = false;
  error = '';

  get valido(): boolean {
    return !!this.actual && this.nueva.length >= 8 && this.nueva === this.confirmar;
  }

  guardar(): void {
    if (this.guardando || !this.valido) return;
    if (this.nueva === this.actual) {
      this.error = 'La nueva contraseña debe ser distinta de la actual.';
      return;
    }

    this.guardando = true;
    this.error = '';
    this.dialogRef.disableClose = true;
    this.configuracionService.cambiarPassword({ password_actual: this.actual, password_nueva: this.nueva }).subscribe({
      next: () => {
        this.dialogRef.close(true);
        Swal.fire({ icon: 'success', title: 'Contraseña actualizada', text: 'Úsala la próxima vez que inicies sesión.', timer: 2200, showConfirmButton: false });
      },
      error: (err) => {
        this.guardando = false;
        this.dialogRef.disableClose = false;
        this.error = mensajeErrorHttp(err, 'No se pudo cambiar la contraseña. Intenta nuevamente.');
        this.cdr.detectChanges();
      }
    });
  }

  cerrar(): void {
    if (!this.guardando) this.dialogRef.close(false);
  }
}
