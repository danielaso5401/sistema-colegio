import { ChangeDetectorRef, Component, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PermisoService } from '../../services/permiso';
import { PermisoModulo } from '../../models/permiso.model';

interface FilaPermisoUI extends PermisoModulo {
  nombre: string;
  icono: string;
}

// Mismos iconos que el navbar (src/app/layout/navbar/navbar.ts), para que el módulo se
// reconozca a simple vista en la grilla de permisos.
const ICONOS_MODULO: Record<string, string> = {
  estudiantes: 'school',
  profesores: 'groups',
  periodos: 'event',
  gradosSecciones: 'layers',
  cursos: 'menu_book',
  horarios: 'schedule',
  asistencia: 'fact_check',
  notas: 'grade',
  pagos: 'payments',
  reportes: 'bar_chart',
  mensajes: 'mail',
  configuracion: 'settings',
  usuarios: 'people',
};

type Accion = 'puede_crear' | 'puede_editar' | 'puede_eliminar';
const ACCIONES: Accion[] = ['puede_crear', 'puede_editar', 'puede_eliminar'];

@Component({
  selector: 'app-permisos-grid',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './permisos-grid.html',
  styleUrl: './permisos-grid.css'
})
export class PermisosGrid implements OnInit {

  private permisoService = inject(PermisoService);
  private cdr = inject(ChangeDetectorRef);

  // 'ADMIN' siempre tiene acceso completo: la grilla se deshabilita y se avisa.
  @Input() role: 'USER' | 'ADMIN' = 'USER';

  @Input() set permisosGuardados(valor: PermisoModulo[] | null | undefined) {
    this.guardados = valor ?? [];
    this.aplicarGuardados();
  }

  private guardados: PermisoModulo[] = [];
  cargando = true;
  sinRestricciones = true;
  filas: FilaPermisoUI[] = [];

  ngOnInit(): void {
    this.permisoService.obtenerModulos().subscribe({
      next: (resp) => {
        this.filas = (resp.data ?? []).map(m => ({
          modulo: m.modulo, nombre: m.nombre, icono: ICONOS_MODULO[m.modulo] ?? 'apps',
          puede_ver: false, puede_crear: false, puede_editar: false, puede_eliminar: false
        }));
        this.aplicarGuardados();
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  // Cuántos módulos tienen "Ver" activo, para el contador del encabezado.
  get totalConAcceso(): number {
    return this.filas.filter(f => f.puede_ver).length;
  }

  // Estado del checkbox "seleccionar todos" de cada columna (Ver/Crear/Editar/Eliminar):
  // true si todas las filas elegibles ya la tienen activa.
  columnaCompleta(campo: 'puede_ver' | Accion): boolean {
    const elegibles = campo === 'puede_ver' ? this.filas : this.filas.filter(f => f.puede_ver);
    return elegibles.length > 0 && elegibles.every(f => f[campo]);
  }

  toggleColumna(campo: 'puede_ver' | Accion): void {
    const activar = !this.columnaCompleta(campo);

    if (campo === 'puede_ver') {
      this.filas.forEach(f => {
        f.puede_ver = activar;
        if (!activar) { f.puede_crear = f.puede_editar = f.puede_eliminar = false; }
      });
      return;
    }

    this.filas.filter(f => f.puede_ver).forEach(f => { f[campo] = activar; });
  }

  // Preset rápido: deja el módulo solo con "Ver" (quita crear/editar/eliminar).
  soloVer(fila: FilaPermisoUI): void {
    fila.puede_ver = true;
    fila.puede_crear = fila.puede_editar = fila.puede_eliminar = false;
  }

  private aplicarGuardados(): void {
    if (this.filas.length === 0) return;

    this.sinRestricciones = this.guardados.length === 0;

    this.filas.forEach(f => {
      const g = this.guardados.find(x => x.modulo === f.modulo);
      f.puede_ver = g?.puede_ver ?? false;
      f.puede_crear = g?.puede_crear ?? false;
      f.puede_editar = g?.puede_editar ?? false;
      f.puede_eliminar = g?.puede_eliminar ?? false;
    });
  }

  // Al apagar "Ver" se apagan las demás acciones (no tiene sentido crear/editar/eliminar
  // algo que ni siquiera puede ver).
  toggleVer(fila: FilaPermisoUI): void {
    fila.puede_ver = !fila.puede_ver;
    if (!fila.puede_ver) {
      fila.puede_crear = false;
      fila.puede_editar = false;
      fila.puede_eliminar = false;
    }
  }

  toggleAccion(fila: FilaPermisoUI, campo: 'puede_crear' | 'puede_editar' | 'puede_eliminar'): void {
    if (!fila.puede_ver) return; // no se puede crear/editar/eliminar sin poder ver
    fila[campo] = !fila[campo];
  }

  marcarTodoElModulo(fila: FilaPermisoUI): void {
    const total = fila.puede_ver && fila.puede_crear && fila.puede_editar && fila.puede_eliminar;
    fila.puede_ver = fila.puede_crear = fila.puede_editar = fila.puede_eliminar = !total;
  }

  // Lo llama el formulario padre (crear/editar usuario) al guardar.
  obtenerValor(): PermisoModulo[] {
    if (this.sinRestricciones) return [];

    return this.filas
      .filter(f => f.puede_ver)
      .map(({ modulo, puede_ver, puede_crear, puede_editar, puede_eliminar }) => ({
        modulo, puede_ver, puede_crear, puede_editar, puede_eliminar
      }));
  }
}
