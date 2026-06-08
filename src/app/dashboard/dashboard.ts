import { Component, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart } from 'chart.js/auto';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements AfterViewInit {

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

    // 🔥 NUEVOS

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