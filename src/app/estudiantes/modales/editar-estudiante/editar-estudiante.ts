import { ChangeDetectorRef, Component, Inject, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { AcademicoService } from '../../../services/academico';
import { StudentService } from '../../../services/student';
import { ApoderadosPorDni } from '../../apoderados-por-dni';
import { EnrollmentService, avisoCobrosGenerados } from '../../../services/enrollment';
import { CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../../models/academico.model';
import { ESTADOS_DE_SALIDA, EstadoMatricula, Matricula, MatriculaEdicionPayload, MatriculaPayload } from '../../../models/enrollment.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { OpcionGrado, opcionesDeGrado } from '../../grados-por-nivel';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

interface Apoderado {
  id_apoderado: number | null;
  dni: string;
  nombres: string;
  apellidos: string;
  parentesco: string;
  telefono: string;
  email: string;
  direccion: string;
  es_principal: boolean;
}

@Component({
  selector: 'app-editar-estudiante',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatTabsModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './editar-estudiante.html',
  styleUrl: './editar-estudiante.css'
})
export class EditarEstudiante implements OnInit {

  private academicoService = inject(AcademicoService);
  private studentService = inject(StudentService);
  /** DNI de apoderado ya registrado: se avisa y se reutiliza (quedan como hermanos). */
  readonly apoderadosPorDni = new ApoderadosPorDni(this.studentService, () => this.cdr.markForCheck(), () => this.estudianteEditado.id);
  private enrollmentService = inject(EnrollmentService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('estudianteForm') estudianteForm!: NgForm;
  tabActiva = 0;
  guardando = false;
  cargandoDatos = true;
  // Si fallan los datos del alumno o el catálogo no se muestra el formulario: guardarlo vacío
  // pisaría los datos reales del estudiante.
  errorDatos = '';

  get datosListos(): boolean {
    return !this.cargandoDatos && !this.errorDatos;
  }

  readonly fechaMaxima: string = new Date().toISOString().split('T')[0];

  // Catálogo: Nivel -> Grado -> Sección en cascada; Período independiente.
  niveles: CatalogoNivel[] = [];
  periodos: CatalogoPeriodo[] = [];
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];
  gradosDisponibles: OpcionGrado[] = [];
  /** Grado elegido por su id (el nombre se repite entre niveles). */
  idGrado: number | null = null;
  seccionesDisponibles: CatalogoSeccion[] = [];
  /** Matrículas que ya tiene el alumno: la del período elegido se edita en vez de crear otra. */
  private matriculas: Matricula[] = [];

  estados: string[] = ['Activo', 'Inactivo'];
  sexos = [
    { value: 'M', label: 'Masculino' },
    { value: 'F', label: 'Femenino' }
  ];

  parentescos = [
    { value: 'PADRE', label: 'Padre' },
    { value: 'MADRE', label: 'Madre' },
    { value: 'TUTOR', label: 'Tutor' },
    { value: 'ABUELO', label: 'Abuelo' },
    { value: 'ABUELA', label: 'Abuela' },
    { value: 'TIO', label: 'Tío' },
    { value: 'TIA', label: 'Tía' },
    { value: 'HERMANO', label: 'Hermano' },
    { value: 'HERMANA', label: 'Hermana' },
    { value: 'OTRO', label: 'Otro' }
  ];

  matriculaEstados: { value: EstadoMatricula; label: string }[] = [
    { value: 'MATRICULADO', label: 'Matriculado' },
    { value: 'RETIRADO', label: 'Retirado' },
    { value: 'TRASLADADO', label: 'Trasladado' },
    { value: 'CONCLUIDO', label: 'Concluido' }
  ];

  // Foto: por archivo (base64) o por URL directa
  fotoModo: 'archivo' | 'url' = 'archivo';
  fotoUrl: string = '';
  errorFotoUrl: string = '';
  cargandoFoto: boolean = false;

  padres: Apoderado[] = [];

  estudianteEditado: {
    id: number | null;
    codigo: string;
    nombres: string;
    apellidos: string;
    fecha_nacimiento: string;
    sexo: 'M' | 'F';
    telefono: string;
    email: string;
    direccion: string;
    foto: string;
    estado: 'Activo' | 'Inactivo';
    nivel: string;
    grado: string;
    seccion: string;
    periodo: string;
    estadoMatricula: EstadoMatricula;
  };

  constructor(
    public dialogRef: MatDialogRef<EditarEstudiante>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    // Valores provisionales con lo que ya traía la fila de la lista, mientras se cargan los
    // datos completos reales (getById) en ngOnInit.
    this.estudianteEditado = {
      id: data?.id ?? data?.id_estudiante ?? null,
      codigo: data?.codigo ?? '',
      nombres: '',
      apellidos: '',
      fecha_nacimiento: '',
      sexo: 'M',
      telefono: data?.contacto ?? '',
      email: data?.email ?? '',
      direccion: '',
      foto: data?.foto ?? '',
      estado: data?.estado === 'Inactivo' ? 'Inactivo' : 'Activo',
      nivel: data?.nivel && data.nivel !== '—' ? data.nivel : '',
      grado: data?.grado ?? '',
      seccion: data?.seccion ?? '',
      periodo: '',
      estadoMatricula: 'MATRICULADO'
    };
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    const id = this.estudianteEditado.id;
    this.errorDatos = '';

    if (!id) {
      this.cargandoDatos = false;
      this.errorDatos = 'Falta el ID del registro. Cierra esta ventana y recarga la lista.';
      this.cdr.markForCheck(); // seguro también si se llama desde el constructor
      Swal.fire({
        icon: 'error',
        title: 'No se pudo identificar al estudiante',
        text: 'Falta el ID del registro. Cierra esta ventana, recarga la lista e intenta de nuevo.'
      });
      return;
    }

    this.cargandoDatos = true;
    this.cdr.detectChanges();
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones(),
      estudiante: this.studentService.getById(id),
      apoderados: this.studentService.getGuardians(id),
      matriculas: this.enrollmentService.listar({ id_estudiante: id })
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones, estudiante, apoderados, matriculas }) => {
        this.niveles = niveles;
        this.periodos = periodos;
        this.gradosRaw = grados;
        this.seccionesRaw = secciones;
        this.matriculas = matriculas?.data ?? (Array.isArray(matriculas) ? matriculas : []);

        this.aplicarDatosEstudiante(estudiante);
        this.aplicarApoderados(apoderados);

        // El alumno ya tenía un grado asignado: se resuelve a qué nivel pertenece para
        // dejar la cascada Nivel -> Grado -> Sección pre-armada tal como estaba.
        if (this.estudianteEditado.grado) {
          // Por nombre y nivel: "1°" existe en Primaria y en Secundaria.
          const nivelDado = this.niveles.find(n => n.nombre === this.estudianteEditado.nivel);
          const gradoActual = this.gradosRaw.find(g => g.nombre === this.estudianteEditado.grado && (!nivelDado || g.id_level === nivelDado.id));
          const nivelActual = gradoActual ? this.niveles.find(n => n.id === gradoActual.id_level) : undefined;
          this.idGrado = gradoActual?.id ?? null;
          if (nivelActual) this.estudianteEditado.nivel = nivelActual.nombre;
        }

        // Sin matrícula previa: se sugiere el período actual (solo matricula si además se
        // eligen grado y sección, ver construirMatriculaPayload).
        if (!this.estudianteEditado.periodo) {
          this.estudianteEditado.periodo = this.academicoService.periodoActual(periodos)?.nombre ?? '';
        }
        this.aplicarMatriculaDelPeriodo();

        this.actualizarGradosDisponibles();
        this.actualizarSeccionesDisponibles();
        this.cargandoDatos = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoDatos = false;
        this.errorDatos = notificarErrorCarga(err, 'No se pudieron cargar los datos del estudiante.');
        this.cdr.detectChanges();
      }
    });
  }

  // GET /academic/students/{id}/ -> tolera respuesta envuelta ({data:{...}}) o plana ({...})
  private aplicarDatosEstudiante(resp: any): void {
    const d = resp?.data ?? resp ?? {};

    this.estudianteEditado.codigo = d.codigo ?? this.estudianteEditado.codigo;
    this.estudianteEditado.nombres = d.nombres ?? '';
    this.estudianteEditado.apellidos = d.apellidos ?? '';
    this.estudianteEditado.fecha_nacimiento = d.fecha_nacimiento ?? '';
    this.estudianteEditado.sexo = d.sexo === 'F' ? 'F' : 'M';
    this.estudianteEditado.telefono = d.telefono ?? this.estudianteEditado.telefono;
    this.estudianteEditado.email = d.email ?? this.estudianteEditado.email;
    this.estudianteEditado.direccion = d.direccion ?? '';
    this.estudianteEditado.foto = d.photo_url ?? this.estudianteEditado.foto;
    this.estudianteEditado.estado = (d.estado === 'INACTIVO') ? 'Inactivo' : this.estudianteEditado.estado;
    this.estudianteEditado.grado = d.grado ?? this.estudianteEditado.grado;
    this.estudianteEditado.seccion = d.seccion ?? this.estudianteEditado.seccion;

    this.fotoUrl = this.estudianteEditado.foto?.startsWith('http') ? this.estudianteEditado.foto : '';
    this.fotoModo = this.fotoUrl ? 'url' : 'archivo';
  }

  // GET /academic/students/{id}/guardians/ -> { success, message, data: [...] }
  private aplicarApoderados(resp: any): void {
    const lista = resp?.data ?? resp ?? [];

    this.padres = (Array.isArray(lista) ? lista : []).map((g: any) => ({
      id_apoderado: g.id_apoderado ?? null,
      dni: g.dni ?? '',
      nombres: g.nombres ?? '',
      apellidos: g.apellidos ?? '',
      parentesco: g.parentesco ?? 'PADRE',
      telefono: g.telefono ?? '',
      email: g.email ?? '',
      direccion: g.direccion ?? '',
      es_principal: !!g.es_principal
    }));

    if (this.padres.length === 0) {
      this.padres.push({
        id_apoderado: null, dni: '', nombres: '', apellidos: '', parentesco: 'PADRE',
        telefono: '', email: '', direccion: '', es_principal: true
      });
    } else if (!this.padres.some(p => p.es_principal)) {
      this.padres[0].es_principal = true;
    }
  }

  // El nivel acota los grados: si el grado elegido no es de ese nivel, se limpia.
  onNivelSeleccionado(): void {
    const nivel = this.niveles.find(n => n.nombre === this.estudianteEditado.nivel);
    const grado = this.gradosRaw.find(g => g.id === this.idGrado);
    if (grado && grado.id_level !== nivel?.id) {
      this.idGrado = null;
      this.estudianteEditado.grado = '';
      this.estudianteEditado.seccion = '';
    }
    this.actualizarGradosDisponibles();
    this.actualizarSeccionesDisponibles();
  }

  // El grado se puede elegir sin nivel: el nivel se completa solo con el del grado.
  onGradoSeleccionado(): void {
    const grado = this.gradosRaw.find(g => g.id === this.idGrado);
    this.estudianteEditado.grado = grado?.nombre ?? '';
    this.estudianteEditado.nivel = this.niveles.find(n => n.id === grado?.id_level)?.nombre ?? this.estudianteEditado.nivel;
    this.estudianteEditado.seccion = '';
    this.actualizarGradosDisponibles();
    this.actualizarSeccionesDisponibles();
  }

  private actualizarGradosDisponibles(): void {
    const nivel = this.niveles.find(n => n.nombre === this.estudianteEditado.nivel);
    this.gradosDisponibles = opcionesDeGrado(this.gradosRaw, this.niveles, nivel?.id ?? null);
  }

  private actualizarSeccionesDisponibles(): void {
    this.seccionesDisponibles = this.idGrado != null ? this.seccionesRaw.filter(s => s.id_grado === this.idGrado) : [];
  }

  get datosEstudianteInvalidos(): boolean {
    const form = this.estudianteForm?.form;
    if (!form) return false;
    return !!(
      form.get('nombres')?.invalid ||
      form.get('apellidos')?.invalid ||
      form.get('email')?.invalid ||
      form.get('telefono')?.invalid ||
      form.get('fecha_nacimiento')?.invalid
    );
  }

  get apoderadosInvalidos(): boolean {
    const form = this.estudianteForm?.form;
    if (!form) return false;

    return this.padres.some((_, i) =>
      form.get(`nombres${i}`)?.invalid ||
      form.get(`apellidos${i}`)?.invalid ||
      form.get(`dni${i}`)?.invalid ||
      form.get(`telefono${i}`)?.invalid ||
      form.get(`email${i}`)?.invalid
    );
  }

  agregarApoderado(): void {
    this.padres.push({
      id_apoderado: null, dni: '', nombres: '', apellidos: '', parentesco: 'PADRE',
      telefono: '', email: '', direccion: '', es_principal: false
    });
  }

  eliminarApoderado(index: number): void {
    if (this.padres.length <= 1) return;

    const eraPrincipal = this.padres[index].es_principal;
    this.padres.splice(index, 1);

    if (eraPrincipal) {
      this.padres[0].es_principal = true;
    }
  }

  marcarPrincipal(index: number): void {
    this.padres.forEach((p, i) => p.es_principal = i === index);
  }

  // ===== Foto por URL =====

  cambiarModoFoto(modo: 'archivo' | 'url'): void {
    this.fotoModo = modo;
    this.errorFotoUrl = '';
    this.estudianteEditado.foto = '';
    this.fotoUrl = '';
  }

  private esUrlDeImagenValida(valor: string): boolean {
    try {
      const url = new URL(valor);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }

  onFotoUrlCambiada(): void {
    const valor = this.fotoUrl.trim();
    this.errorFotoUrl = '';

    if (!valor) {
      this.estudianteEditado.foto = '';
      return;
    }

    if (!this.esUrlDeImagenValida(valor)) {
      this.errorFotoUrl = 'Ingresa una URL válida (debe empezar con http:// o https://).';
      this.estudianteEditado.foto = '';
      return;
    }

    this.estudianteEditado.foto = valor;
  }

  onFotoPreviewError(): void {
    if (this.fotoModo === 'url') {
      this.errorFotoUrl = 'No se pudo cargar la imagen desde esa URL. Verifica el enlace.';
    }
    this.estudianteEditado.foto = '';
  }

  onFotoSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const tiposPermitidos = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!tiposPermitidos.includes(file.type)) {
      Swal.fire({ icon: 'warning', title: 'Formato no permitido', text: 'Solo se aceptan imágenes JPG o PNG.' });
      input.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({ icon: 'warning', title: 'Imagen demasiado pesada', text: 'La imagen excede el límite de 2MB establecido.' });
      input.value = '';
      return;
    }

    this.cargandoFoto = true;

    const reader = new FileReader();
    reader.onload = () => {
      this.estudianteEditado.foto = reader.result as string;
      setTimeout(() => { this.cargandoFoto = false; }, 400);
    };

    reader.onerror = () => {
      this.cargandoFoto = false;
      Swal.fire({ icon: 'error', title: 'No se pudo procesar la imagen', text: 'Ocurrió un error al leer el archivo. Intenta con otra imagen.' });
    };

    reader.readAsDataURL(file);
  }

  // ===== Guardado =====

  /** Pasa de Matriculado a Retirado/Trasladado en el período elegido: se anularán sus cobros futuros. */
  get seRetira(): boolean {
    const actual = this.matriculaDelPeriodo(this.estudianteEditado.periodo);
    return actual?.estado === 'MATRICULADO' && ESTADOS_DE_SALIDA.includes(this.estudianteEditado.estadoMatricula);
  }

  guardar(confirmado = false): void {
    if (this.guardando || !this.datosListos) return;

    this.estudianteForm.form.markAllAsTouched();

    if (this.estudianteForm.form.invalid) {
      if (this.datosEstudianteInvalidos) {
        this.tabActiva = 0;
        Swal.fire({
          icon: 'warning',
          title: 'Revisa los datos del estudiante',
          text: 'Completa los campos obligatorios (nombres, apellidos, correo, teléfono y fecha de nacimiento).'
        });
      } else if (this.apoderadosInvalidos) {
        this.tabActiva = 1;
        Swal.fire({
          icon: 'warning',
          title: 'Falta información del apoderado',
          text: 'Todo estudiante debe tener al menos un apoderado con nombres, apellidos, DNI y teléfono completos.'
        });
      } else {
        Swal.fire({
          icon: 'warning',
          title: 'Revisa el formulario',
          text: 'Hay campos obligatorios sin completar o con un formato inválido.'
        });
      }
      return;
    }

    if (this.errorFotoUrl) {
      this.tabActiva = 0;
      Swal.fire({ icon: 'warning', title: 'Revisa la foto del estudiante', text: this.errorFotoUrl });
      return;
    }

    if (!this.estudianteEditado.id) {
      Swal.fire({
        icon: 'error',
        title: 'No se pudo identificar al estudiante',
        text: 'Falta el ID del registro. Cierra esta ventana, recarga la lista e intenta de nuevo.'
      });
      return;
    }

    if (this.seRetira && !confirmado) {
      const hoy = new Date().toLocaleDateString('es-PE');
      Swal.fire({
        icon: 'warning',
        title: `¿Marcar como ${this.estudianteEditado.estadoMatricula === 'RETIRADO' ? 'retirado' : 'trasladado'}?`,
        text: `Los cobros que vencen hasta hoy (${hoy}) se mantienen. Los pendientes que vencen después se anularán; los ya pagados no se tocan.`,
        showCancelButton: true,
        confirmButtonText: 'Sí, continuar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#b91c1c',
      }).then(r => { if (r.isConfirmed) this.guardar(true); });
      return;
    }

    this.guardando = true;

    const payload = {
      codigo: this.estudianteEditado.codigo,
      nombres: this.estudianteEditado.nombres,
      apellidos: this.estudianteEditado.apellidos,
      fecha_nacimiento: this.estudianteEditado.fecha_nacimiento,
      sexo: this.estudianteEditado.sexo,
      telefono: this.estudianteEditado.telefono,
      email: this.estudianteEditado.email,
      direccion: this.estudianteEditado.direccion,
      photo_url: this.estudianteEditado.foto,
      estado: this.estudianteEditado.estado === 'Activo' ? 'ACTIVO' : 'INACTIVO'
    };

    this.studentService.update(this.estudianteEditado.id, payload).subscribe({
      next: () => this.guardarApoderadosYContinuar(),
      error: (err) => {
        this.guardando = false;
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'error',
          title: 'No se pudieron guardar los cambios',
          text: this.extraerMensajeError(err)
        });
      }
    });
  }

  // NOTA: el backend confirmó GET /academic/students/{id}/guardians/ para leer apoderados,
  // pero no nos ha dado el endpoint de escritura. Se asume PUT sobre la misma ruta (patrón
  // REST estándar: mismo path, distinto verbo) enviando la lista completa. Si el backend
  // espera otra cosa (POST, otra ruta, etc.), este es el único lugar que habría que ajustar.
  private guardarApoderadosYContinuar(): void {
    const guardiansPayload = this.padres.map(p => ({
      id_apoderado: p.id_apoderado,
      nombres: p.nombres,
      apellidos: p.apellidos,
      dni: p.dni,
      parentesco: p.parentesco,
      telefono: p.telefono,
      email: p.email,
      direccion: p.direccion,
      es_principal: p.es_principal
    }));

    this.studentService.actualizarGuardians(this.estudianteEditado.id!, guardiansPayload).subscribe({
      next: () => this.procesarMatriculaYCerrar(),
      error: (err) => {
        this.guardando = false;
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'warning',
          title: 'Datos guardados, pero no se pudieron actualizar los apoderados',
          text: `${this.extraerMensajeError(err)} Puedes intentarlo de nuevo más adelante.`
        });
        this.dialogRef.close(true); // los datos del estudiante sí se guardaron
      }
    });
  }

  private matriculaDelPeriodo(nombrePeriodo: string): Matricula | undefined {
    const periodo = this.periodos.find(p => p.nombre === nombrePeriodo);
    return periodo ? this.matriculas.find(m => m.id_periodo === periodo.id) : undefined;
  }

  /** Si el alumno ya tiene matrícula en el período elegido, muestra su grado, sección y estado. */
  aplicarMatriculaDelPeriodo(): void {
    const m = this.matriculaDelPeriodo(this.estudianteEditado.periodo);
    if (!m) return;
    const grado = this.gradosRaw.find(g => g.id === m.id_grado);
    const seccion = this.seccionesRaw.find(s => s.id === m.id_seccion);
    const nivel = grado ? this.niveles.find(n => n.id === grado.id_level) : undefined;
    if (nivel && grado && seccion) {
      this.estudianteEditado.nivel = nivel.nombre;
      this.estudianteEditado.grado = grado.nombre;
      this.idGrado = grado.id;
      this.estudianteEditado.seccion = seccion.nombre;
    }
    this.estudianteEditado.estadoMatricula = m.estado;
  }

  onPeriodoSeleccionado(): void {
    this.aplicarMatriculaDelPeriodo();
    this.actualizarGradosDisponibles();
    this.actualizarSeccionesDisponibles();
  }

  // Si se completaron Nivel/Grado/Sección/Período: si el alumno ya tiene matrícula en ese período
  // se actualiza (PUT), si no se registra una nueva (POST). Al quedar MATRICULADO, el backend le
  // genera sus cobros de matrícula y pensiones según el plan de costos.
  private procesarMatriculaYCerrar(): void {
    const matricula = this.construirMatriculaPayload();
    const existente = matricula ? this.matriculas.find(m => m.id_periodo === matricula.id_periodo) : undefined;
    const cambios: MatriculaEdicionPayload | null = existente && matricula ? {
      ...(existente.id_grado !== matricula.id_grado ? { id_grado: matricula.id_grado } : {}),
      ...(existente.id_seccion !== matricula.id_seccion ? { id_seccion: matricula.id_seccion } : {}),
      ...(existente.estado !== matricula.estado ? { estado: matricula.estado } : {}),
    } : null;

    if (!matricula || (cambios && !Object.keys(cambios).length)) {
      this.guardando = false;
      this.cdr.detectChanges();
      Swal.fire({ icon: 'success', title: 'Cambios guardados', text: 'Los datos del estudiante y sus apoderados se actualizaron correctamente.', timer: 2200, showConfirmButton: false });
      this.dialogRef.close(true);
      return;
    }

    const peticion = existente && cambios
      ? this.enrollmentService.actualizar(existente.id_matricula, cambios)
      : this.enrollmentService.crear(matricula);
    peticion.subscribe({
      next: (resp) => {
        this.guardando = false;
        this.cdr.detectChanges();
        const cobros = avisoCobrosGenerados(resp);
        const base = existente
          ? 'Se actualizaron los datos, los apoderados y la matrícula.'
          : 'Se actualizaron los datos, los apoderados y se registró la matrícula.';
        Swal.fire({
          icon: cobros?.sinPlan ? 'warning' : 'success',
          title: 'Cambios guardados',
          text: [base, cobros?.texto].filter(Boolean).join(' '),
          timer: cobros ? undefined : 2500,
          showConfirmButton: !!cobros
        });
        this.dialogRef.close(true);
      },
      error: (err) => {
        this.guardando = false;
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'warning',
          title: 'Datos guardados, pero no se pudo matricular',
          text: `${this.extraerMensajeError(err)} Puedes intentarlo de nuevo más adelante.`
        });
        this.dialogRef.close(true);
      }
    });
  }

  private construirMatriculaPayload(): MatriculaPayload | null {
    if (!this.estudianteEditado.id) return null;

    const grado = this.gradosRaw.find(g => g.id === this.idGrado);
    const seccion = this.seccionesDisponibles.find(s => s.nombre === this.estudianteEditado.seccion);
    const periodo = this.periodos.find(p => p.nombre === this.estudianteEditado.periodo);

    if (!grado || !seccion || !periodo) return null;

    return {
      id_estudiante: this.estudianteEditado.id,
      id_grado: grado.id,
      id_seccion: seccion.id,
      id_periodo: periodo.id,
      estado: this.estudianteEditado.estadoMatricula
    };
  }

  private extraerMensajeError(err: any): string {
    if (typeof err?.error === 'string') return err.error;
    return mensajeErrorHttp(err, 'Verifica los datos e intenta nuevamente.');
  }


  cancelar(): void {
    if (this.guardando) return;
    this.dialogRef.close();
  }
}
