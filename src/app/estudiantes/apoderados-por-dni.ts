import { StudentService } from '../services/student';
import { ApoderadoPorDni, nombreHermano, ubicacionHermano } from '../models/hermano.model';

interface ApoderadoForm {
  dni: string;
  nombres: string;
  apellidos: string;
  parentesco: string;
  telefono: string;
  email: string;
  direccion: string;
  id_apoderado?: number | null;
}

/**
 * Al escribir el DNI de un apoderado (8 dígitos) busca si ya está registrado. Si es así, el backend
 * lo reutilizará al guardar y los alumnos quedarán como hermanos: aquí se avisa y se ofrece
 * completar el formulario con sus datos. Lo usan Nuevo alumno y Editar alumno.
 */
export class ApoderadosPorDni {
  private encontrados = new WeakMap<object, ApoderadoPorDni>();
  private buscando = new WeakMap<object, string>();

  constructor(
    private studentService: StudentService,
    private alCambiar: () => void,
    /** Alumno que se está editando: no se lista como "hermano" de sí mismo. */
    private idEstudiante: () => number | null = () => null,
  ) {}

  buscar(padre: ApoderadoForm): void {
    const dni = (padre.dni ?? '').trim();
    if (!/^\d{8}$/.test(dni)) {
      this.encontrados.delete(padre);
      this.buscando.delete(padre);
      return;
    }
    if (this.buscando.get(padre) === dni) return;
    this.buscando.set(padre, dni);
    this.studentService.apoderadoPorDni(dni).subscribe({
      next: (r) => {
        if ((padre.dni ?? '').trim() !== dni) return; // cambió mientras se buscaba
        // Ya es este mismo apoderado (edición): no hay nada que avisar.
        if (!r.apoderado || r.apoderado.id_apoderado === padre.id_apoderado) this.encontrados.delete(padre);
        else this.encontrados.set(padre, { ...r, alumnos: r.alumnos.filter(a => a.id_estudiante !== this.idEstudiante()) });
        this.alCambiar();
      },
      error: () => this.buscando.delete(padre), // sin la búsqueda se guarda igual (el backend también reutiliza)
    });
  }

  de(padre: ApoderadoForm): ApoderadoPorDni | undefined {
    return this.encontrados.get(padre);
  }

  /** "Ana Quispe (1° "A"), Luis Quispe (3° "B")". */
  alumnos(padre: ApoderadoForm): string {
    return (this.de(padre)?.alumnos ?? []).map(a => `${nombreHermano(a)} (${ubicacionHermano(a)})`).join(', ');
  }

  /** Copia al formulario los datos del apoderado ya registrado. */
  completar(padre: ApoderadoForm): void {
    const a = this.de(padre)?.apoderado;
    if (!a) return;
    padre.nombres = a.nombres ?? padre.nombres;
    padre.apellidos = a.apellidos ?? padre.apellidos;
    padre.parentesco = a.parentesco ?? padre.parentesco;
    padre.telefono = a.telefono ?? padre.telefono;
    padre.email = a.email ?? padre.email;
    padre.direccion = a.direccion ?? padre.direccion;
    this.alCambiar();
  }
}
