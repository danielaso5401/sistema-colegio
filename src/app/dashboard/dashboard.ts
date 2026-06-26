import { Component, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart } from 'chart.js/auto';
import { MatIcon } from "@angular/material/icon";

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, MatIcon],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements AfterViewInit {
  metrics = [
    {
      title: 'Total Estudiantes',
      value: '1,234',
      percentage: '+12.5%',
      isPositive: true,
      icon: 'people', // Puedes usar clases de FontAwesome, Bootstrap Icons o SVG
      iconBg: '#2563eb' // Azul
    },
    {
      title: 'Docentes Activos',
      value: '85',
      percentage: '+2.3%',
      isPositive: true,
      icon: 'person_pin',
      iconBg: '#10b981' // Verde
    },
    {
      title: 'Promedio General',
      value: '16.8',
      percentage: '+0.5',
      isPositive: true,
      icon: 'book-open',
      iconBg: '#a855f7' // Morado
    },
    {
      title: 'Ingresos Mensuales',
      value: 'S/ 125,450',
      percentage: '-3.2%',
      isPositive: false, // Para pintar la tendencia de rojo
      icon: 'monetization_on',
      iconBg: '#10b981' // Verde
    }
  ];
  
  charts = [
    {
      id: 'barChart',
      type: 'bar',
      title: 'Clases por curso',
      labels: ['Matemática', 'Comunicación', 'Historia', 'Ciencia'],
      data: [10, 8, 6, 7]
    },
    {
      id: 'pieChart',
      type: 'pie',
      title: 'Asistencia',
      labels: ['Presentes', 'Faltas', 'Tardanzas'],
      data: [70, 20, 10]
    },
    {
      id: 'barChart2',
      type: 'bar',
      title: 'Clases por día',
      labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'],
      data: [5, 6, 7, 4, 8]
    },
    {
      id: 'lineChart',
      type: 'line',
      title: 'Asistencia semanal',
      labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'],
      data: [90, 85, 88, 92, 87]
    },
    {
      id: 'doughnutChart',
      type: 'doughnut',
      title: 'Distribución de alumnos',
      labels: ['Primaria', 'Secundaria'],
      data: [180, 140]
    },
    {
      id: 'barChart3',
      type: 'bar',
      title: 'Profesores por área',
      labels: ['Ciencias', 'Letras', 'Arte', 'Deporte'],
      data: [5, 6, 3, 2]
    },
    {
      id: 'pieChart2',
      type: 'pie',
      title: 'Rendimiento',
      labels: ['Alto', 'Medio', 'Bajo'],
      data: [40, 35, 25]
    }
  ];
  ranking = [
    { position: 1, name: 'María García', grade: '5to A', score: 19.5 },
    { position: 2, name: 'Carlos López', grade: '5to B', score: 19.2 },
    { position: 3, name: 'Ana Rodríguez', grade: '4to A', score: 18.9 },
    { position: 4, name: 'Pedro Martínez', grade: '5to A', score: 18.7 }
  ];

  alerts = [
    { text: '23 estudiantes con mora en pagos', time: 'Hace 2 horas', type: 'warning' },
    { text: 'Nueva matrícula para periodo 2026-II', time: 'Hace 5 horas', type: 'info' },
    { text: 'Reporte de notas del bimestre completado', time: 'Ayer', type: 'success' }
  ];
  ngAfterViewInit() {
    this.charts.forEach(chart => {
      new Chart(chart.id, {
        type: chart.type as any,
        data: {
          labels: chart.labels,
          datasets: [{
            label: chart.title,
            data: chart.data
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              display: chart.type !== 'bar' // ocultar en barras para compactar
            }
          }
        }
      });
    });
  }
}