import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { CrearEstudiante } from '../crear-estudiante/crear-estudiante';
import { EliminarEstudiante } from '../modales/eliminar-estudiante/eliminar-estudiante';
import { EditarEstudiante } from '../modales/editar-estudiante/editar-estudiante';
import { VerEstudiante } from '../modales/ver-estudiante/ver-estudiante';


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
  imports: [CommonModule, FormsModule, MatIconModule, MatDialogModule],
  templateUrl: './lista-estudiantes.html',
  styleUrl: './lista-estudiantes.css',
})
export class ListaEstudiantes {
  
  constructor(private dialog: MatDialog, private cdr: ChangeDetectorRef) {}
  // Filtros vinculados mediante ngModel
  searchQuery: string = '';
  selectedGrado: string = 'Todos';
  selectedEstado: string = 'Todos';

  grados: string[] = ['3ro', '4to', '5to'];
  estados: string[] = ['Activo', 'Inactivo'];
  
  // Datos de los alumnos reflejados en tu tabla
  estudiantes: Estudiante[] = [
  { 
    codigo: 'EST-2024-001', 
    nombre: 'María García López', 
    email: 'maria@email.com', 
    grado: '5to', 
    seccion: 'A', 
    estado: 'Activo', 
    contacto: '987654321',
    foto: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150'
  },
  { 
    codigo: 'EST-2024-002', 
    nombre: 'Carlos López Prado', 
    email: 'carlos@email.com', 
    grado: '5to', 
    seccion: 'B', 
    estado: 'Activo', 
    contacto: '951753462',
    foto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150'
  },
  { 
    codigo: 'EST-2024-003', 
    nombre: 'Ana Rodríguez Chávez', 
    email: 'ana@email.com', 
    grado: '4to', 
    seccion: 'A', 
    estado: 'Activo', 
    contacto: '963258741',
    foto: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150'
  },
  { 
    codigo: 'EST-2024-004', 
    nombre: 'Pedro Martínez Ticona', 
    email: 'pedro@email.com', 
    grado: '5to', 
    seccion: 'A', 
    estado: 'Inactivo', 
    contacto: '984512637',
    foto: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150'
  },
  { 
    codigo: 'EST-2024-005', 
    nombre: 'Luis Fuentes Vega', 
    email: 'luis@email.com', 
    grado: '3ro', 
    seccion: 'B', 
    estado: 'Activo', 
    contacto: '978451236',
    foto: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150'
  },
  { 
    codigo: 'EST-2024-006', 
    nombre: 'Sofía Castro Flores', 
    email: 'sofia@email.com', 
    grado: '4to', 
    seccion: 'B', 
    estado: 'Activo', 
    contacto: '965821437',
    foto: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150'
  },
  { 
    codigo: 'EST-2024-007', 
    nombre: 'Diego Torres Roca', 
    email: 'diego@email.com', 
    grado: '3ro', 
    seccion: 'A', 
    estado: 'Activo', 
    contacto: '941258367',
    foto: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150'
  },
  { 
    codigo: 'EST-2024-008', 
    nombre: 'Elena Medina Paz', 
    email: 'elena@email.com', 
    grado: '5to', 
    seccion: 'B', 
    estado: 'Activo', 
    contacto: '932145698',
    foto: 'https://images.unsplash.com/photo-1554151228-14d9def656e4?w=150'
  }
  ];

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
      width: '720px',
      disableClose: true 
    });

    dialogRef.afterClosed().subscribe((resultado: any) => {
      if (resultado) {
        // Actualizamos la referencia
        this.estudiantes = [resultado, ...this.estudiantes]; 
        
        // Limpiamos los filtros
        this.searchQuery = ''; 
        this.selectedGrado = 'Todos';
        this.selectedEstado = 'Todos';

        this.cdr.detectChanges(); 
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
}
