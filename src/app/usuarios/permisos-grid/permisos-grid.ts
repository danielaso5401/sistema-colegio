import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { forkJoin } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { PermisoService } from '../../services/permiso';
import { PermisoModulo, RolCatalogo } from '../../models/permiso.model';
import { nombreRol } from '../../models/usuario.model';
import { notificarErrorCarga } from '../../shared/notificar-error';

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

// Los da el rol, no la grilla (security.domain.modulos.MODULOS_POR_ROL): la bandeja de
// Solicitudes es solo del ADMIN.
const MODULOS_FUERA_DE_GRILLA = ['solicitudes'];

type Accion ='puede_crear' | 'puede_editar' | 'puede_eliminar';
const ACCIONES: Accion[] = ['puede_crear', 'puede_editar', 'puede_eliminar'];

// Acciones que un módulo no permite asignar (security.domain.modulos.ACCIONES_NO_ASIGNABLES):
// en Pagos, anular, editar cobros y aplicar descuentos quedan para el ADMIN.
const ACCIONES_NO_ASIGNABLES: Record<string, Accion[]> = { pagos: ['puede_editar', 'puede_eliminar'] };

// Qué significa cada acción en los módulos donde no es obvio.
const AYUDA_MODULO: Record<string, string> = {
  pagos: 'Ver: consultar el estado de cuenta · Crear: registrar pagos. Anular cobros y aplicar descuentos: solo administradores (los demás los solicitan). «Acceso completo» no lo incluye.',
};

@Component({
  selector: 'app-permisos-grid',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './permisos-grid.html',
  styleUrl: './permisos-grid.css'
})
export class PermisosGrid implements OnInit, OnChanges {

  private permisoService = inject(PermisoService);
  private cdr = inject(ChangeDetectorRef);

  // 'ADMIN' siempre tiene acceso completo: la grilla se oculta y se avisa. DOCENTE y AUXILIAR
  // traen permisos predeterminados y no pueden quedar con "Acceso completo".
  @Input() role = 'USER';

  @Input() set permisosGuardados(valor: PermisoModulo[] | null | undefined) {
    this.guardados = valor ?? [];
    this.aplicarGuardados();
  }

  /** Avisa al formulario cuándo terminó de cargar (o falló) para habilitar / bloquear el guardado. */
  @Output() estadoCarga = new EventEmitter<{ cargando: boolean; error: string }>();

  private guardados: PermisoModulo[] = [];
  private roles: RolCatalogo[] = [];
  cargando = true;
  errorCarga = '';
  sinRestricciones = true;
  filas: FilaPermisoUI[] = [];

  get rolActual(): RolCatalogo | undefined {
    return this.roles.find(r => r.rol === this.role);
  }

  get accesoCompletoPermitido(): boolean {
    return this.rolActual?.acceso_completo_permitido ?? true;
  }

  get nombreRol(): string {
    return nombreRol(this.role);
  }

  ngOnChanges(cambios: SimpleChanges): void {
    // El administrador eligió otro rol en el formulario: se cargan los permisos de ese rol.
    // (El primer valor no cuenta: al editar un usuario se respetan sus permisos guardados.)
    if (cambios['role'] && !cambios['role'].firstChange && this.filas.length) {
      this.aplicarPredeterminados();
      this.cdr.detectChanges();
    }
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.errorCarga = '';
    forkJoin({ modulos: this.permisoService.obtenerModulos(), roles: this.permisoService.obtenerRoles() }).subscribe({
      next: ({ modulos, roles }) => {
        this.roles = roles;
        this.filas = (modulos.data ?? []).filter(m => !MODULOS_FUERA_DE_GRILLA.includes(m.modulo)).map(m => ({
          modulo: m.modulo, nombre: m.nombre, icono: ICONOS_MODULO[m.modulo] ?? 'apps',
          puede_ver: false, puede_crear: false, puede_editar: false, puede_eliminar: false
        }));
        this.aplicarGuardados();
        // Usuario nuevo (o sin permisos) con un rol que trae predeterminados: se precargan.
        if (this.guardados.length === 0 && !this.accesoCompletoPermitido) {
          this.aplicarPredeterminados();
        }
        this.cargando = false;
        this.estadoCarga.emit({ cargando: false, error: '' });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.errorCarga = notificarErrorCarga(err, 'No se pudo cargar la grilla de permisos.');
        this.cargando = false;
        this.estadoCarga.emit({ cargando: false, error: this.errorCarga });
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
    const elegibles = campo === 'puede_ver' ? this.filas : this.filas.filter(f => f.puede_ver && this.asignable(f, campo));
    return elegibles.length > 0 && elegibles.every(f => f[campo]);
  }

  /** Si la acción se puede dar en ese módulo (en Pagos no se dan Editar ni Eliminar). */
  asignable(fila: PermisoModulo, campo: Accion): boolean {
    return !(ACCIONES_NO_ASIGNABLES[fila.modulo] ?? []).includes(campo);
  }

  ayuda(fila: PermisoModulo): string | null {
    return AYUDA_MODULO[fila.modulo] ?? null;
  }

  /** Tiene todo lo que se puede dar en ese módulo. */
  accesoTotal(fila: FilaPermisoUI): boolean {
    return fila.puede_ver && ACCIONES.every(a => !this.asignable(fila, a) || fila[a]);
  }

  /** Quita las acciones que el módulo no permite (p. ej. si vienen de una grilla vieja). */
  private limpiar(fila: FilaPermisoUI): void {
    ACCIONES.forEach(a => { if (!this.asignable(fila, a)) fila[a] = false; });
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

    this.filas.filter(f => f.puede_ver && this.asignable(f, campo)).forEach(f => { f[campo] = activar; });
  }

  // Preset rápido: deja el módulo solo con "Ver" (quita crear/editar/eliminar).
  soloVer(fila: FilaPermisoUI): void {
    fila.puede_ver = true;
    fila.puede_crear = fila.puede_editar = fila.puede_eliminar = false;
  }

  /** Deja la grilla con los permisos predeterminados del rol actual (o vacía si no tiene). */
  aplicarPredeterminados(): void {
    const predeterminados = this.rolActual?.permisos_predeterminados ?? [];
    this.sinRestricciones = this.accesoCompletoPermitido && predeterminados.length === 0;
    this.filas.forEach(f => {
      const p = predeterminados.find(x => x.modulo === f.modulo);
      f.puede_ver = p?.puede_ver ?? false;
      f.puede_crear = p?.puede_crear ?? false;
      f.puede_editar = p?.puede_editar ?? false;
      f.puede_eliminar = p?.puede_eliminar ?? false;
      this.limpiar(f);
    });
  }

  private aplicarGuardados(): void {
    if (this.filas.length === 0) return;

    // Docente/Auxiliar sin permisos guardados: se muestran los de su rol, no "acceso completo".
    if (this.guardados.length === 0 && this.roles.length && !this.accesoCompletoPermitido) {
      this.aplicarPredeterminados();
      return;
    }

    this.sinRestricciones = this.guardados.length === 0;

    this.filas.forEach(f => {
      const g = this.guardados.find(x => x.modulo === f.modulo);
      f.puede_ver = g?.puede_ver ?? false;
      f.puede_crear = g?.puede_crear ?? false;
      f.puede_editar = g?.puede_editar ?? false;
      f.puede_eliminar = g?.puede_eliminar ?? false;
      this.limpiar(f);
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
    if (!fila.puede_ver || !this.asignable(fila, campo)) return; // sin "Ver" o no asignable en el módulo
    fila[campo] = !fila[campo];
  }

  marcarTodoElModulo(fila: FilaPermisoUI): void {
    const activar = !this.accesoTotal(fila);
    fila.puede_ver = fila.puede_crear = fila.puede_editar = fila.puede_eliminar = activar;
    this.limpiar(fila);
  }

  // Lo llama el formulario padre (crear/editar usuario) al guardar.
  obtenerValor(): PermisoModulo[] {
    if (this.role === 'ADMIN') return [];
    if (this.sinRestricciones && this.accesoCompletoPermitido) return [];

    return this.filas
      .filter(f => f.puede_ver)
      .map(({ modulo, puede_ver, puede_crear, puede_editar, puede_eliminar }) => ({
        modulo, puede_ver, puede_crear, puede_editar, puede_eliminar
      }));
  }
}
