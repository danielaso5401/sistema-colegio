import { ChangeDetectorRef, Component, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core';
import Swal from 'sweetalert2';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { UsuariosService } from '../../services/usuarios';
import { PermisoService } from '../../services/permiso';
import { PermisosGrid } from '../permisos-grid/permisos-grid';
import { AuthService } from '../../services/auth';
import { ROLES_USUARIO, RolUsuario, Usuario } from '../../models/usuario.model';
import { ProfesoresService } from '../../services/profesores';
import { Profesor } from '../../models/profesor.model';
import { marcarErroresDelServidor, mensajeErrorHttp, notificarErrorAccion, notificarErrorCarga } from '../../shared/notificar-error';
import { EstadoFormulario } from '../../shared/estado-formulario/estado-formulario';
import { DialogoAccesible } from '../../shared/dialogo-accesible/dialogo-accesible';

@Component({
  selector: 'app-crear-usuario',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatIconModule, PermisosGrid, EstadoFormulario, DialogoAccesible],
  templateUrl: './crear-usuario.html',
  styleUrls: ['./crear-usuario.css']
})
export class CrearUsuario {
  @Output() cerrar = new EventEmitter<void>();
  @Output() usuarioCreado = new EventEmitter<void>();
  @ViewChild(PermisosGrid) permisosGrid?: PermisosGrid;
  /** Usuarios ya registrados: para marcar profesores que ya tienen cuenta y no repetir usernames. */
  @Input() usuariosExistentes: Usuario[] = [];

  private cdr = inject(ChangeDetectorRef);

  readonly infoRol: Record<RolUsuario, { icono: string; texto: string }> = {
    ADMIN: { icono: 'admin_panel_settings', texto: 'Acceso total al sistema' },
    USER: { icono: 'person', texto: 'Permisos que tú elijas' },
    DOCENTE: { icono: 'school', texto: 'Se crea desde la ficha de un profesor' },
    AUXILIAR: { icono: 'support_agent', texto: 'Apoyo administrativo' },
    CONTABILIDAD: { icono: 'account_balance', texto: 'Ve pagos, registra cobros y pide descuentos' },
  };

  readonly roles = ROLES_USUARIO;
  mostrarPassword = false;
  enviando = false;
  errorMensaje = '';
  form: FormGroup;

  constructor(
    private fb: FormBuilder,
    private usuariosService: UsuariosService,
    private permisoService: PermisoService,
    private authService: AuthService,
    private profesoresService: ProfesoresService
  ) {
    this.form = this.fb.group({
      first_name: [''],
      last_name: [''],
      email: ['', [Validators.required, Validators.email]],
      username: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(8)]],
      role: ['USER', Validators.required],
      status: ['ACTIVO', Validators.required],
      id_docente: [null as number | null]
    });
    this.cargarProfesores();
    this.form.get('role')!.valueChanges.subscribe(() => this.sugerirProfesor());
  }


  // ===== Datos que necesitan los campos del formulario =====
  // Lista de profesores (campo "Profesor vinculado", solo DOCENTE) y grilla de permisos.
  cargandoProfesores = true;
  errorProfesores = '';
  estadoPermisos = { cargando: true, error: '' };

  /** No se permite guardar hasta que carguen todos los datos que muestran los campos. */
  get datosListos(): boolean {
    return !this.cargandoDatos && !this.errorDatos;
  }

  get cargandoDatos(): boolean {
    return this.estadoPermisos.cargando || (this.form?.value.role === 'DOCENTE' && this.cargandoProfesores);
  }

  get errorDatos(): string {
    return this.estadoPermisos.error || (this.form?.value.role === 'DOCENTE' ? this.errorProfesores : '');
  }

  reintentarCarga(): void {
    if (this.errorProfesores) this.cargarProfesores();
    if (this.estadoPermisos.error) {
      this.estadoPermisos = { cargando: true, error: '' };
      this.permisosGrid?.cargar();
    }
  }

  // ===== Profesor vinculado (solo rol DOCENTE) =====
  profesores: Profesor[] = [];

  private cargarProfesores(): void {
    this.cargandoProfesores = true;
    this.errorProfesores = '';
    this.profesoresService.getProfesores().subscribe({
      next: (lista) => {
        const datos = Array.isArray(lista) ? lista : ((lista as any)?.data ?? []);
        this.profesores = [...datos].sort((a: Profesor, b: Profesor) =>
          `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`, 'es'));
        this.cargandoProfesores = false;
        this.sugerirProfesor();
      },
      error: (err) => {
        this.cargandoProfesores = false;
        this.errorProfesores = notificarErrorCarga(err, 'No se pudieron cargar los profesores.');
      }
    });
  }

  /** Si es DOCENTE y aún no tiene profesor, propone el que tiene su mismo correo. */
  sugerirProfesor(): void {
    const v = this.form.value;
    if (v.role !== 'DOCENTE' || v.id_docente || !v.email) return;
    const igual = this.profesoresActivos.find(p => (p.email ?? '').toLowerCase() === String(v.email).toLowerCase());
    if (igual && !this.usuarioDeProfesor(igual)) this.seleccionarProfesor(igual);
  }

  // ===== Crear un docente desde la ficha del profesor =====
  busquedaProfesor = '';
  credencialesCopiadas = false;
  // Último valor que se llenó solo en cada campo: al cambiar de profesor se reemplaza solo si
  // el campo sigue vacío o con ese valor (no se pisa lo que el administrador escribió a mano).
  private autollenado: Record<string, string> = {};

  get esDocente(): boolean {
    return this.form.value.role === 'DOCENTE';
  }

  get profesorSeleccionado(): Profesor | undefined {
    const id = this.form.value.id_docente;
    return id ? this.profesores.find(p => p.id_docente === id) : undefined;
  }

  /** Solo profesores ACTIVOS: a uno inactivo no tiene sentido crearle una cuenta. */
  get profesoresActivos(): Profesor[] {
    return this.profesores.filter(p => p.status === 'ACTIVO');
  }

  get profesoresFiltrados(): Profesor[] {
    const q = normalizar(this.busquedaProfesor.trim());
    const lista = !q ? this.profesoresActivos : this.profesoresActivos.filter(p =>
      normalizar(`${p.nombres} ${p.apellidos} ${p.dni ?? ''} ${p.email ?? ''}`).includes(q));
    // Primero los que se pueden elegir (sin cuenta activa), luego los que ya tienen una.
    const peso = (p: Profesor) => (this.usuarioDeProfesor(p) ? 1 : 0);
    return [...lista].sort((a, b) => peso(a) - peso(b)).slice(0, 50);
  }

  /** Cuenta ACTIVA ya vinculada a ese profesor: no se le puede crear otra (lo mismo valida el backend). */
  usuarioDeProfesor(p: Profesor): Usuario | undefined {
    return this.usuariosExistentes.find(u => u.id_docente === p.id_docente && u.status === 'ACTIVO');
  }

  /** Cuenta anterior DESACTIVADA de ese profesor: no impide crearle una nueva, solo se avisa. */
  cuentaDesactivadaDeProfesor(p: Profesor): Usuario | undefined {
    return this.usuariosExistentes.find(u => u.id_docente === p.id_docente && u.status !== 'ACTIVO');
  }

  iniciales(p: Profesor): string {
    return `${p.nombres?.[0] ?? ''}${p.apellidos?.[0] ?? ''}`.toUpperCase();
  }

  seleccionarRol(rol: RolUsuario): void {
    if (this.form.value.role === rol) return;
    this.form.patchValue({ role: rol });
    if (rol !== 'DOCENTE') this.form.patchValue({ id_docente: null });
  }

  seleccionarProfesor(p: Profesor): void {
    if (this.usuarioDeProfesor(p) || p.status !== 'ACTIVO') return;
    this.form.patchValue({ id_docente: p.id_docente });
    this.rellenar('first_name', p.nombres ?? '');
    this.rellenar('last_name', p.apellidos ?? '');
    if (p.email) this.rellenar('email', p.email.trim().toLowerCase());
    this.rellenar('username', this.sugerirUsername(p));
    if (!this.form.value.password) this.generarPassword();
    this.busquedaProfesor = '';
    this.cdr.detectChanges();
  }

  quitarProfesor(): void {
    this.form.patchValue({ id_docente: null });
  }

  private rellenar(campo: string, valor: string): void {
    const control = this.form.get(campo)!;
    const actual = String(control.value ?? '');
    if (!actual || actual === this.autollenado[campo]) {
      control.setValue(valor);
      this.autollenado[campo] = valor;
    }
  }

  /** Inicial del nombre + primer apellido (p. ej. "dhuaita"); si ya existe, se le agrega un número. */
  private sugerirUsername(p: Profesor): string {
    const nombre = normalizar(p.nombres ?? '').replace(/[^a-z0-9 ]/g, '').trim();
    const apellido = normalizar(p.apellidos ?? '').replace(/[^a-z0-9 ]/g, '').trim().split(/\s+/)[0] ?? '';
    const base = (nombre[0] ?? '') + apellido || (p.dni ?? 'docente');
    const usados = new Set(this.usuariosExistentes.map(u => u.username.toLowerCase()));
    let candidato = base;
    for (let n = 2; usados.has(candidato); n++) candidato = `${base}${n}`;
    return candidato;
  }

  copiarCredenciales(): void {
    const { username, password } = this.form.value;
    const texto = `Usuario: ${username}\nContraseña: ${password}`;
    navigator.clipboard?.writeText(texto).then(() => {
      this.credencialesCopiadas = true;
      this.cdr.detectChanges();
      setTimeout(() => { this.credencialesCopiadas = false; this.cdr.detectChanges(); }, 2000);
    }).catch(() => Swal.fire({ icon: 'info', title: 'Copia estas credenciales', text: texto }));
  }

  get payload() {
    const v = this.form.value;
    return {
      first_name: v.first_name,
      last_name: v.last_name,
      email: v.email,
      username: v.username,
      password: v.password,
      role: v.role,
      status: v.status,
      id_docente: v.role === 'DOCENTE' ? v.id_docente : null,
      // No es un campo del formulario: el usuario nuevo siempre queda en la misma
      // organización del admin que lo está creando (nunca se pide ni se muestra).
      id_organization: this.authService.getUser()?.id_organization
    };
  }

  togglePassword(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }

  generarPassword(): void {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let generada = '';
    for (let i = 0; i < 10; i++) {
      generada += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    this.form.patchValue({ password: generada });
    // Generada por el sistema: se muestra para que el administrador pueda anotarla o copiarla.
    this.mostrarPassword = true;
  }

  cerrarModal(): void {
    this.cerrar.emit();
  }

  guardar(): void {
    if (!this.datosListos) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando = true;
    this.errorMensaje = '';
    this.usuariosService.crearUsuario(this.payload as any).subscribe({
      next: (usuarioCreado) => {
        // El usuario ya quedó creado; si eligió permisos personalizados, se guardan
        // en un segundo paso (no hay forma de mandarlos en el mismo POST de creación).
        const idUsuario = usuarioCreado?.id_user;
        const permisos = this.form.value.role === 'ADMIN' ? [] : (this.permisosGrid?.obtenerValor() ?? []);

        if (idUsuario && permisos.length > 0) {
          this.permisoService.guardarPermisosUsuario(idUsuario, permisos).subscribe({
            next: () => { this.enviando = false; this.usuarioCreado.emit(); },
            error: (err) => {
              this.enviando = false;
              console.error('El usuario se creó, pero no se pudieron guardar sus permisos', err);
              Swal.fire({
                icon: 'warning',
                title: 'Usuario creado, pero no se guardaron sus permisos',
                text: `${mensajeErrorHttp(err, 'Intenta nuevamente.')} Edita el usuario para volver a asignarlos.`
              });
              this.usuarioCreado.emit(); // el usuario sí se creó; no se bloquea el flujo por esto
            }
          });
        } else {
          this.enviando = false;
          this.usuarioCreado.emit();
        }
      },
      error: (err) => {
        this.enviando = false;
        // Validaciones del backend (p. ej. correo o usuario repetido): se marcan en su campo.
        marcarErroresDelServidor(this.form, err);
        this.errorMensaje = mensajeErrorHttp(err, 'Ocurrió un error al crear el usuario.');
        notificarErrorAccion(err, 'No se pudo crear el usuario', 'Ocurrió un error al crear el usuario.');
      }
    });
  }
}

/** Minúsculas y sin tildes, para buscar y armar usernames. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
