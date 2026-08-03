import { Component, ChangeDetectorRef, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { CrearEstudiante } from '../modales/crear-estudiante/crear-estudiante';
import { EliminarEstudiante } from '../modales/eliminar-estudiante/eliminar-estudiante';
import { EditarEstudiante } from '../modales/editar-estudiante/editar-estudiante';
import { VerEstudiante } from '../modales/ver-estudiante/ver-estudiante';
import { StudentService } from '../../services/student';

interface Estudiante {
  codigo: string;
  nombre: string;
  email: string;
  grado: string;
  seccion: string;
  estado: 'Activo' | 'Inactivo';
  contacto: string;
  foto: string;
}

@Component({
  selector: 'app-lista-estudiantes',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatDialogModule],
  templateUrl: './lista-estudiantes.html',
  styleUrl: './lista-estudiantes.css'
})
export class ListaEstudiantes implements OnInit {
  
  constructor(
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private studentService: StudentService
  ) {}

  // Filtros vinculados mediante ngModel
  searchQuery: string = '';
  selectedGrado: string = 'Todos';
  selectedEstado: string = 'Todos';

  grados: string[] = ['3ro', '4to', '5to'];
  estados: string[] = ['Activo', 'Inactivo'];
  
  // Datos de los alumnos reflejados en tu tabla  
  estudiantes: Estudiante[] = [];
  ngOnInit(): void {
    this.obtenerEstudiantes();
  }

  // Getters para resolver las tarjetas de conteo superiores automáticamente
  get totalEstudiantes(): number {
    return this.estudiantes.length;
  }

  get estudiantesActivos(): number {
    return this.estudiantes.filter(e => e.estado === 'Activo').length;
  }

  get estudiantesInactivos(): number {
    return this.estudiantes.filter(e => e.estado === 'Inactivo').length;
  }

  // Filtrado de la lista en tiempo real para el *ngFor de la tabla
  get estudiantesFiltrados(): Estudiante[] {
    return this.estudiantes.filter(estudiante => {
      const matchQuery = estudiante.nombre.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
                         estudiante.codigo.toLowerCase().includes(this.searchQuery.toLowerCase());
      
      const matchGrado = this.selectedGrado === 'Todos' || estudiante.grado === this.selectedGrado;
      const matchEstado = this.selectedEstado === 'Todos' || estudiante.estado === this.selectedEstado;

      return matchQuery && matchGrado && matchEstado;
    });
  }
  agregarEstudiante(): void {
    const dialogRef = this.dialog.open(CrearEstudiante, {
      width: '1400px',
      maxWidth: '95vw',
      maxHeight: '95vh',
      disableClose: true,
      autoFocus: false,
      panelClass: 'modal-estudiante'
    });

    dialogRef.afterClosed().subscribe((resultado: any) => {
      if (resultado) {
        // Actualizamos la referencia
        this.estudiantes = [resultado, ...this.estudiantes]; 
        
        // Limpiamos los filtros
        this.searchQuery = ''; 
        this.selectedGrado = 'Todos';
        this.selectedEstado = 'Todos';
      }
    });
  }

  verEstudiante(estudiante: Estudiante): void {
  this.dialog.open(VerEstudiante, {
    width: '440px',
    data: estudiante,
    panelClass: 'custom-profile-modal' // Por si deseas añadir estilos globales de Material luego
  });
  }

  editarEstudiante(estudiante: Estudiante): void {
  const dialogRef = this.dialog.open(EditarEstudiante, {
    width: '550px',
    disableClose: true,
    data: estudiante
  });

  dialogRef.afterClosed().subscribe((resultado: Estudiante | undefined) => {
    if (resultado) {
      // Reemplazamos el elemento antiguo por el modificado rompiendo referencia para refrescar la tabla
      this.estudiantes = this.estudiantes.map(e => e.codigo === resultado.codigo ? resultado : e);
      console.log('Ficha de estudiante actualizada en el listado.');
      this.cdr.detectChanges();
    }
  });
  }

  eliminarEstudiante(estudiante: Estudiante): void {
  const dialogRef = this.dialog.open(EliminarEstudiante, {
    width: '420px',
    data: estudiante
  });

  dialogRef.afterClosed().subscribe((confirmado: boolean) => {
    if (confirmado) {
      // Removemos al alumno de la lista rompiendo referencia para actualizar al instante
      this.estudiantes = this.estudiantes.filter(e => e.codigo !== estudiante.codigo);
      console.log('Registro eliminado correctamente.');
      this.cdr.detectChanges(); 
    }
  });
  }
  obtenerEstudiantes(): void {

    this.studentService.getAllView().subscribe({

      next: (response: any[]) => {

        this.estudiantes = response.map(item => ({
          codigo: item.codigo,
          nombre: item.estudiante,
          email: item.email,
          grado: item.grado,
          seccion: item.seccion,
          estado: item.estado === 'ACTIVO' ? 'Activo' : 'Inactivo',
          contacto: item.telefono,
          foto: item.photo_url
        }));
        this.cdr.detectChanges();

      },
      
      error: (err) => {
        console.error(err);
      }

    });

  }

}
