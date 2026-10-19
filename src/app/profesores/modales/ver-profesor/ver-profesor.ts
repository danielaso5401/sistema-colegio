import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { Profesor } from '../../../models/profesor.model';
import { ProfesoresService } from '../../../services/profesores';
import { notificarErrorCarga } from '../../../shared/notificar-error';
import { DialogoAccesible } from '../../../shared/dialogo-accesible/dialogo-accesible';

@Component({
  selector: 'app-ver-profesor',
  templateUrl: './ver-profesor.html',
  styleUrls: ['./ver-profesor.css'],
  imports: [CommonModule, MatIconModule, DialogoAccesible],
})
export class VerProfesor implements OnChanges {
  @Input() profesor!: Profesor;
  @Output() cerrar = new EventEmitter<void>();
  asignacionesDelProfesor: any[] = [];

  constructor(
    private profesoresService: ProfesoresService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['profesor'] && this.profesor) {
      this.cargarAsignacionesDelProfesor();
    }
  }

  get nombreCompleto(): string {
    return `${this.profesor.nombres} ${this.profesor.apellidos}`.trim();
  }

  get iniciales(): string {
    const inicial1 = this.profesor.nombres?.charAt(0) || '';
    const inicial2 = this.profesor.apellidos?.charAt(0) || '';
    return (inicial1 + inicial2).toUpperCase();
  }

  cargarAsignacionesDelProfesor(): void {
  this.profesoresService.getAsignacionesDelProfesor(this.profesor.id_docente).subscribe({
    next: (data) => {
      this.asignacionesDelProfesor = Array.isArray(data) ? data : [data];
      console.log('Asignaciones del profesor:', this.asignacionesDelProfesor);
      this.cdr.detectChanges();
    },
    error: (err) => notificarErrorCarga(err, 'No se pudieron cargar las asignaciones del profesor.'),
  });
}
  cerrarModal(): void {
    this.asignacionesDelProfesor = [];
    this.cerrar.emit();
  }
}
