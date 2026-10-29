import { ChangeDetectorRef, Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogRef } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { AcademicoService } from '../../../services/academico';
import { StudentService } from '../../../services/student';
import { ApoderadosPorDni } from '../../apoderados-por-dni';
import { EnrollmentService, avisoCobrosGenerados } from '../../../services/enrollment';
import { CatalogoGrado, CatalogoNivel, CatalogoPeriodo, CatalogoSeccion } from '../../../models/academico.model';
import { EstadoMatricula, MatriculaPayload } from '../../../models/enrollment.model';
import { mensajeErrorHttp, notificarErrorCarga } from '../../../shared/notificar-error';
import { OpcionGrado, opcionesDeGrado } from '../../grados-por-nivel';
import { EstadoFormulario } from '../../../shared/estado-formulario/estado-formulario';

interface Apoderado {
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
  selector: 'app-crear-estudiante',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatTabsModule, MatProgressSpinnerModule, EstadoFormulario],
  templateUrl: './crear-estudiante.html',
  styleUrl: './crear-estudiante.css',
})
export class CrearEstudiante implements OnInit {

  private academicoService = inject(AcademicoService);
  private studentService = inject(StudentService);
  /** DNI de apoderado ya registrado: se avisa y se reutiliza (quedan como hermanos). */
  readonly apoderadosPorDni = new ApoderadosPorDni(this.studentService, () => this.cdr.markForCheck(), undefined);
  private enrollmentService = inject(EnrollmentService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('estudianteForm') estudianteForm!: NgForm;
  tabActiva = 0;
  guardando = false;

  // Para no permitir seleccionar una fecha de nacimiento futura
  readonly fechaMaxima: string = new Date().toISOString().split('T')[0];

  // Cargados desde /academic/levels|academic-periods|grades|sections/ (Nivel -> Grado -> Sección
  // en cascada; Período es independiente). Si se completan los 4, al guardar también se matricula
  // al estudiante vía POST /academic/enrollments/ — si falta alguno, solo se crea el estudiante.
  niveles: CatalogoNivel[] = [];
  periodos: CatalogoPeriodo[] = [];
  private gradosRaw: CatalogoGrado[] = [];
  private seccionesRaw: CatalogoSeccion[] = [];
  gradosDisponibles: OpcionGrado[] = [];
  /** Grado elegido por su id (el nombre se repite entre niveles). */
  idGrado: number | null = null;
  seccionesDisponibles: CatalogoSeccion[] = [];

  estados: string[] = ['Activo', 'Inactivo'];
  sexos = [
    { value: 'M', label: 'Masculino' },
    { value: 'F', label: 'Femenino' }
  ];

  // Estados de matrícula que acepta POST /academic/enrollments/ (default MATRICULADO)
  matriculaEstados: { value: EstadoMatricula; label: string }[] = [
    { value: 'MATRICULADO', label: 'Matriculado' },
    { value: 'RETIRADO', label: 'Retirado' },
    { value: 'TRASLADADO', label: 'Trasladado' },
    { value: 'CONCLUIDO', label: 'Concluido' }
  ];

  // Valores en el formato que espera el backend (sin tildes, en mayúscula)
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

  padres: Apoderado[] = [
    { dni: '', nombres: '', apellidos: '', parentesco: 'PADRE', telefono: '', email: '', direccion: '', es_principal: true }
  ];

  cargandoFoto: boolean = false;

  // Foto: por archivo (base64) o por URL directa
  fotoModo: 'archivo' | 'url' = 'archivo';
  fotoUrl: string = '';
  errorFotoUrl: string = '';

  nuevoEstudiante = {
    codigo: '',
    nombres: '',
    apellidos: '',
    fecha_nacimiento: '',
    sexo: 'M' as 'M' | 'F',
    telefono: '',
    email: '',
    direccion: '',
    foto: '', // se envía como photo_url
    estado: 'Activo' as 'Activo' | 'Inactivo', // estado del alumno; se envía como 'ACTIVO' | 'INACTIVO'

    // Si se completan estos 4, se matricula al estudiante en un segundo paso (POST /enrollments/)
    nivel: '',
    grado: '',
    seccion: '',
    periodo: '',
    estadoMatricula: 'MATRICULADO' as EstadoMatricula
  };

  constructor(private dialogRef: MatDialogRef<CrearEstudiante>) {
    this.nuevoEstudiante.codigo = `EST${(Math.floor(Math.random() * 9000) + 1000)}`;
  }

  // Catálogo de los selects de Nivel / Grado / Sección / Período: sin él no se puede guardar.
  cargandoCatalogo = true;
  errorCatalogo = '';

  get datosListos(): boolean {
    return !this.cargandoCatalogo && !this.errorCatalogo;
  }

  ngOnInit(): void {
    this.cargarCatalogo();
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo = true;
    this.errorCatalogo = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    forkJoin({
      niveles: this.academicoService.getNiveles(),
      periodos: this.academicoService.getPeriodos(),
      grados: this.academicoService.getGrados(),
      secciones: this.academicoService.getSecciones()
    }).subscribe({
      next: ({ niveles, periodos, grados, secciones }) => {
        this.niveles = niveles;
        this.periodos = periodos;
        this.gradosRaw = grados;
        this.seccionesRaw = secciones;
        this.actualizarGradosDisponibles();
        // El select de período trabaja con el nombre (ver [value]="periodo.nombre" en el html).
        if (!this.nuevoEstudiante.periodo) {
          this.nuevoEstudiante.periodo = this.academicoService.periodoActual(periodos)?.nombre ?? '';
        }
        this.cargandoCatalogo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCatalogo = false;
        this.errorCatalogo = notificarErrorCarga(err, 'No se pudo cargar el catálogo de niveles, períodos, grados y secciones.');
        this.cdr.detectChanges();
      }
    });
  }

  // El nivel acota los grados: si el grado elegido no es de ese nivel, se limpia.
  onNivelSeleccionado(): void {
    const nivel = this.niveles.find(n => n.nombre === this.nuevoEstudiante.nivel);
    const grado = this.gradosRaw.find(g => g.id === this.idGrado);
    if (grado && grado.id_level !== nivel?.id) this.limpiarGrado();
    this.actualizarGradosDisponibles();
    this.actualizarSeccionesDisponibles();
  }

  // El grado se puede elegir sin nivel: el nivel se completa solo con el del grado.
  onGradoSeleccionado(): void {
    const grado = this.gradosRaw.find(g => g.id === this.idGrado);
    this.nuevoEstudiante.grado = grado?.nombre ?? '';
    this.nuevoEstudiante.nivel = this.niveles.find(n => n.id === grado?.id_level)?.nombre ?? this.nuevoEstudiante.nivel;
    this.nuevoEstudiante.seccion = '';
    this.actualizarGradosDisponibles();
    this.actualizarSeccionesDisponibles();
  }

  private limpiarGrado(): void {
    this.idGrado = null;
    this.nuevoEstudiante.grado = '';
    this.nuevoEstudiante.seccion = '';
  }

  private actualizarGradosDisponibles(): void {
    const nivel = this.niveles.find(n => n.nombre === this.nuevoEstudiante.nivel);
    this.gradosDisponibles = opcionesDeGrado(this.gradosRaw, this.niveles, nivel?.id ?? null);
  }

  private actualizarSeccionesDisponibles(): void {
    this.seccionesDisponibles = this.idGrado != null ? this.seccionesRaw.filter(s => s.id_grado === this.idGrado) : [];
  }

  // Para mostrar un aviso en la pestaña "Datos del Estudiante" si falta algo ahí
  // mientras el usuario está viendo la pestaña de Apoderados.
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

  // Igual que arriba pero para la pestaña de Apoderados: exige al menos un apoderado
  // con sus datos obligatorios completos (nombres, apellidos, DNI y teléfono).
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

  // ===== Foto por URL =====

  cambiarModoFoto(modo: 'archivo' | 'url'): void {
    this.fotoModo = modo;
    this.errorFotoUrl = '';

    // Al cambiar de modo, se limpia lo que hubiera quedado del otro para no mezclar datos
    this.nuevoEstudiante.foto = '';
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
      this.nuevoEstudiante.foto = '';
      return;
    }

    if (!this.esUrlDeImagenValida(valor)) {
      this.errorFotoUrl = 'Ingresa una URL válida (debe empezar con http:// o https://).';
      this.nuevoEstudiante.foto = '';
      return;
    }

    // Se confirma como válida recién cuando la imagen realmente cargue (ver onFotoPreviewError)
    this.nuevoEstudiante.foto = valor;
  }

  onFotoPreviewError(): void {
    if (this.fotoModo === 'url') {
      this.errorFotoUrl = 'No se pudo cargar la imagen desde esa URL. Verifica el enlace.';
    }
    this.nuevoEstudiante.foto = '';
  }

  // Método que captura la imagen seleccionada y la procesa en Base64
  onFotoSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const tiposPermitidos = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!tiposPermitidos.includes(file.type)) {
      Swal.fire({
        icon: 'warning',
        title: 'Formato no permitido',
        text: 'Solo se aceptan imágenes JPG o PNG.'
      });
      input.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({
        icon: 'warning',
        title: 'Imagen demasiado pesada',
        text: 'La imagen excede el límite de 2MB establecido.'
      });
      input.value = '';
      return;
    }

    // Activamos el loader antes de empezar la lectura
    this.cargandoFoto = true;

    const reader = new FileReader();
    reader.onload = () => {
      this.nuevoEstudiante.foto = reader.result as string;

      // Desactivamos el loader (agregamos un sutil retraso para que se note el efecto visual estable)
      setTimeout(() => {
        this.cargandoFoto = false;
      }, 400);
    };

    reader.onerror = () => {
      this.cargandoFoto = false;
      Swal.fire({
        icon: 'error',
        title: 'No se pudo procesar la imagen',
        text: 'Ocurrió un error al leer el archivo. Intenta con otra imagen.'
      });
    };

    reader.readAsDataURL(file);
  }

  guardarEstudiante(): void {
    if (this.guardando || !this.datosListos) return;

    this.estudianteForm.form.markAllAsTouched();

    if (this.estudianteForm.form.invalid) {
      if (this.datosEstudianteInvalidos) {
        this.tabActiva = 0;
        Swal.fire({
          icon: 'warning',
          title: 'Faltan datos del estudiante',
          text: 'Completa los campos obligatorios en la pestaña "Datos del Estudiante" (nombres, apellidos, correo, teléfono y fecha de nacimiento).'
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
      Swal.fire({
        icon: 'warning',
        title: 'Revisa la foto del estudiante',
        text: this.errorFotoUrl
      });
      return;
    }

    this.guardando = true;

    const payload = {
      student: {
        codigo: this.nuevoEstudiante.codigo,
        nombres: this.nuevoEstudiante.nombres,
        apellidos: this.nuevoEstudiante.apellidos,
        fecha_nacimiento: this.nuevoEstudiante.fecha_nacimiento,
        sexo: this.nuevoEstudiante.sexo,
        telefono: this.nuevoEstudiante.telefono,
        email: this.nuevoEstudiante.email,
        direccion: this.nuevoEstudiante.direccion,
        photo_url: this.nuevoEstudiante.foto,
        // Mismo formato confirmado en /academic/student-list/ (item.estado: 'ACTIVO' | 'INACTIVO')
        estado: this.nuevoEstudiante.estado === 'Activo' ? 'ACTIVO' : 'INACTIVO'
      },
      guardians: this.padres.map(p => ({
        nombres: p.nombres,
        apellidos: p.apellidos,
        dni: p.dni,
        parentesco: p.parentesco,
        telefono: p.telefono,
        email: p.email,
        direccion: p.direccion,
        es_principal: p.es_principal
      }))
    };

    this.studentService.crearConApoderados(payload).subscribe({
      next: (resp) => this.procesarEstudianteCreado(resp),
      error: (err) => {
        this.guardando = false;
        this.cdr.detectChanges();
        Swal.fire({
          icon: 'error',
          title: 'No se pudo registrar al estudiante',
          text: this.extraerMensajeError(err)
        });
      }
    });
  }

  // El estudiante ya quedó creado. Si además se completaron Nivel/Grado/Sección/Período,
  // se matricula en un segundo paso (POST /academic/enrollments/).
  private procesarEstudianteCreado(resp: any): void {
    const idEstudiante = this.extraerIdEstudiante(resp);
    const matricula = this.construirMatriculaPayload(idEstudiante);

    if (!matricula) {
      this.guardando = false;
      this.cdr.detectChanges();

      const faltaAlgoDeMatricula = !!(
        this.nuevoEstudiante.nivel || this.nuevoEstudiante.grado ||
        this.nuevoEstudiante.seccion || this.nuevoEstudiante.periodo
      );

      Swal.fire({
        icon: faltaAlgoDeMatricula ? 'warning' : 'success',
        title: 'Estudiante registrado',
        text: faltaAlgoDeMatricula
          ? 'El estudiante y sus apoderados se guardaron, pero no se completó nivel, grado, sección y período: no quedó matriculado. Puedes matricularlo luego.'
          : 'El estudiante y sus apoderados se guardaron correctamente.',
        timer: faltaAlgoDeMatricula ? undefined : 2200,
        showConfirmButton: faltaAlgoDeMatricula
      });
      this.dialogRef.close(true);
      return;
    }

    this.enrollmentService.crear(matricula).subscribe({
      next: (resp) => {
        this.guardando = false;
        this.cdr.detectChanges();
        // Si quedó MATRICULADO se avisa qué cobros se le generaron (o que falta el plan de costos).
        const cobros = avisoCobrosGenerados(resp);
        Swal.fire({
          icon: cobros?.sinPlan ? 'warning' : 'success',
          title: matricula.estado === 'MATRICULADO' ? 'Estudiante registrado y matriculado' : 'Estudiante registrado',
          text: ['El estudiante, sus apoderados y su matrícula se guardaron correctamente.', cobros?.texto].filter(Boolean).join(' '),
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
          title: 'Estudiante creado, pero no se pudo matricular',
          text: `${this.extraerMensajeError(err)} Puedes matricularlo manualmente más adelante.`
        });
        this.dialogRef.close(true); // el estudiante sí se creó
      }
    });
  }

  // Tolera distintos formatos de respuesta del backend para ubicar el id del estudiante recién creado
  private extraerIdEstudiante(resp: any): number | null {
    return resp?.data?.student?.id_estudiante
      ?? resp?.student?.id_estudiante
      ?? resp?.data?.id_estudiante
      ?? resp?.id_estudiante
      ?? resp?.data?.student?.id
      ?? resp?.student?.id
      ?? resp?.data?.id
      ?? resp?.id
      ?? null;
  }

  private construirMatriculaPayload(idEstudiante: number | null): MatriculaPayload | null {
    if (!idEstudiante) return null;

    const grado = this.gradosRaw.find(g => g.id === this.idGrado);
    const seccion = this.seccionesDisponibles.find(s => s.nombre === this.nuevoEstudiante.seccion);
    const periodo = this.periodos.find(p => p.nombre === this.nuevoEstudiante.periodo);

    if (!grado || !seccion || !periodo) return null;

    return {
      id_estudiante: idEstudiante,
      id_grado: grado.id,
      id_seccion: seccion.id,
      id_periodo: periodo.id,
      estado: this.nuevoEstudiante.estadoMatricula
    };
  }

  // Tolera distintos formatos de error del backend: {message}, {detail}, o un objeto
  // {campo: ["mensaje", ...]} típico de validaciones de Django REST Framework.
  private extraerMensajeError(err: any): string {
    if (typeof err?.error === 'string') return err.error;
    return mensajeErrorHttp(err, 'Verifica los datos e intenta nuevamente.');
  }


  cancelar(): void {
    if (this.guardando) return;
    this.dialogRef.close();
  }

  agregarApoderado(): void {
    this.padres.push({
      dni: '', nombres: '', apellidos: '', parentesco: 'PADRE',
      telefono: '', email: '', direccion: '', es_principal: false
    });
  }

  eliminarApoderado(index: number): void {
    if (this.padres.length <= 1) return;

    const eraPrincipal = this.padres[index].es_principal;
    this.padres.splice(index, 1);

    // Si se eliminó al apoderado principal, el primero que quede pasa a serlo
    if (eraPrincipal) {
      this.padres[0].es_principal = true;
    }
  }

  marcarPrincipal(index: number): void {
    this.padres.forEach((p, i) => p.es_principal = i === index);
  }
}
