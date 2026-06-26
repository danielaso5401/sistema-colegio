import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressBarModule } from '@angular/material/progress-bar';

interface Seccion {
  nombre: string;
  tutor: string;
  estudiantesCount: number;
  capacidadMax: number;
}

interface Grado {
  id: number;
  nombre: string;
  nivel: 'Primaria' | 'Secundaria';
  secciones: Seccion[];
}

@Component({
  selector: 'app-grados-secciones',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatExpansionModule,
    MatProgressBarModule
  ],
  templateUrl: './grados-secciones.html',
  styleUrl: './grados-secciones.css',
})
export class GradosSecciones {
  
  protected readonly Math = Math;
  
  // Data mockeada idéntica a tu diseño para el flujo interactivo
  grados: Grado[] = [
    {
      id: 1,
      nombre: 'Primer Grado',
      nivel: 'Primaria',
      secciones: [
        { nombre: 'A', tutor: 'Prof. García', estudiantesCount: 28, capacidadMax: 30 },
        { nombre: 'B', tutor: 'Prof. Martínez', estudiantesCount: 25, capacidadMax: 30 }
      ]
    },
    {
      id: 2,
      nombre: 'Segundo Grado',
      nivel: 'Primaria',
      secciones: [
        { nombre: 'A', tutor: 'Profa. López', estudiantesCount: 30, capacidadMax: 30 },
        { nombre: 'B', tutor: 'Prof. Torres', estudiantesCount: 22, capacidadMax: 30 }
      ]
    }
  ];

  // Cálculos dinámicos automáticos para los KPIs analíticos superiores
  get totalGrados(): number {
    return this.grados.length;
  }

  get totalSecciones(): number {
    return this.grados.reduce((acc, g) => acc + g.secciones.length, 0);
  }

  get totalEstudiantes(): number {
    return this.grados.reduce((acc, g) => 
      acc + g.secciones.reduce((sum, s) => sum + s.estudiantesCount, 0), 0
    );
  }

  get promedioPorSeccion(): number {
    const totalSec = this.totalSecciones;
    return totalSec ? Math.round(this.totalEstudiantes / totalSec) : 0;
  }

  // Métodos puente para las acciones de los botones interactivos
  agregarGrado() { console.log('Abrir modal de nuevo grado'); }
  agregarSeccion(gradoId: number) { console.log('Agregar sección al grado:', gradoId); }
  editarGrado(gradoId: number) { console.log('Editar grado:', gradoId); }
  eliminarGrado(gradoId: number) { console.log('Eliminar grado:', gradoId); }
  editarSeccion(gradoNombre: string, seccionNombre: string) { console.log(`Editar Sección ${gradoNombre} ${seccionNombre}`); }
  eliminarSeccion(gradoNombre: string, seccionNombre: string) { console.log(`Eliminar Sección ${gradoNombre} ${seccionNombre}`); }
}