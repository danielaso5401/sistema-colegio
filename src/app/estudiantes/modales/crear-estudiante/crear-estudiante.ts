import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-crear-estudiante',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './crear-estudiante.html',
  styleUrl: './crear-estudiante.css',
})
export class CrearEstudiante {

  grados: string[] = ['3ro', '4to', '5to'];
  secciones: string[] = ['A', 'B', 'C'];
  estados: string[] = ['Activo', 'Inactivo'];
  parentescos: string[] = [
    'Padre',
    'Madre',
    'Tutor',
    'Abuelo',
    'Abuela',
    'Tío',
    'Tía',
    'Hermano',
    'Hermana',
    'Otro'
  ];
  padres: any[] = [
    {
      dni: '',
      nombres: '',
      apellidos: '',
      parentesco: 'Padre',
      telefono: '',
      email: '',
      direccion: ''
    }
  ];
  cargandoFoto: boolean = false;
  nuevoEstudiante = {
    codigo: '',
    nombre: '',
    email: '',
    grado: '',
    seccion: '',
    estado: 'Activo' as 'Activo' | 'Inactivo',
    contacto: '',
    foto: '' // Nueva propiedad para la URL Base64 de la foto
  };
  constructor(private dialogRef: MatDialogRef<CrearEstudiante>) {
    this.nuevoEstudiante.codigo = `EST-2026-00${Math.floor(Math.random() * 90) + 10}`;
  }

  // Método que captura la imagen seleccionada y la procesa en Base64
  onFotoSeleccionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (file.size > 2 * 1024 * 1024) {
        alert('La imagen excede el límite de 2MB establecido.');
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
        alert('Ocurrió un error al procesar la imagen.');
      };

      reader.readAsDataURL(file);
    }
  }

  // guardarEstudiante(): void {
  //   console.log('Enviando registro de estudiante completo:', this.nuevoEstudiante);
  //   // Retornamos el clon exacto con la foto integrada a la lista
  //   this.dialogRef.close({ ...this.nuevoEstudiante });
  // }
  guardarEstudiante(): void {

    const request = {

      estudiante: this.nuevoEstudiante,

      apoderados: this.padres

    };

    console.log(request);

    this.dialogRef.close(request);

  }

  cancelar(): void {
    this.dialogRef.close();
  }
  agregarApoderado(): void {

    this.padres.push({

      dni: '',

      nombres: '',

      apellidos: '',

      parentesco: 'Padre',

      telefono: '',

      email: '',

      direccion: ''

    });

  }
  eliminarApoderado(index: number): void {

    if (this.padres.length > 1) {
      this.padres.splice(index, 1);
    }

  }
  
}