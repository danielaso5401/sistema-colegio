import { Component, ChangeDetectorRef, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart } from 'chart.js/auto';
import { MatIcon } from "@angular/material/icon";

import { DashboardService } from '../services/dashboard';
import { notificarErrorCarga } from '../shared/notificar-error';
import {
  AlertaDashboard,
  ClaveMetrica,
  DashboardData,
  GraficoDashboard,
  MetricaDashboard,
  RankingDashboard
} from '../models/dashboard.model';

interface MetricaVista {
  title: string;
  value: string;
  detalle: string;
  tendencia: number | null;
  icon: string;
  iconBg: string;
}

// Presentación de cada métrica que devuelve el backend (el backend solo manda los números).
const PRESENTACION: Record<ClaveMetrica, { title: string; icon: string; iconBg: string }> = {
  estudiantes: { title: 'Estudiantes Activos', icon: 'people', iconBg: '#2563eb' },
  docentes: { title: 'Docentes Activos', icon: 'person_pin', iconBg: '#10b981' },
  promedio: { title: 'Promedio General', icon: 'menu_book', iconBg: '#a855f7' },
  ingresos: { title: 'Ingresos del Mes', icon: 'monetization_on', iconBg: '#f59e0b' },
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, MatIcon],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit, OnDestroy {

  private dashboardService = inject(DashboardService);
  private cdr = inject(ChangeDetectorRef);

  cargando = true;
  error = '';
  periodo: string | null = null;

  metrics: MetricaVista[] = [];
  charts: GraficoDashboard[] = [];
  ranking: RankingDashboard[] = [];
  alerts: AlertaDashboard[] = [];

  private instancias: Chart[] = [];

  ngOnInit(): void {
    this.cargar();
  }

  ngOnDestroy(): void {
    this.destruirGraficos();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor

    this.dashboardService.obtenerResumen().subscribe({
      next: (res) => {
        this.aplicar(res.data);
        this.cargando = false;
        // Los <canvas> se crean con el *ngFor: hay que pintarlos antes de instanciar Chart.js.
        this.cdr.detectChanges();
        this.dibujarGraficos();
      },
      error: (err) => {
        this.cargando = false;
        this.error = notificarErrorCarga(err, 'No se pudo cargar el dashboard.');
        this.cdr.detectChanges();
      }
    });
  }

  tieneDatos(chart: GraficoDashboard): boolean {
    return chart.datos.some(d => !!d);
  }

  private aplicar(data: DashboardData): void {
    this.periodo = data.periodo;
    this.metrics = data.metricas.map(m => this.aVista(m));
    this.charts = data.graficos;
    this.ranking = data.ranking;
    this.alerts = data.alertas;
  }

  private aVista(m: MetricaDashboard): MetricaVista {
    const p = PRESENTACION[m.clave];
    return {
      ...p,
      value: this.formatear(m),
      detalle: m.detalle,
      tendencia: m.tendencia ?? null,
    };
  }

  private formatear(m: MetricaDashboard): string {
    if (m.valor === null) return '—';
    if (m.clave === 'ingresos') {
      return 'S/ ' + m.valor.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (m.clave === 'promedio') return m.valor.toFixed(1);
    return m.valor.toLocaleString('es-PE');
  }

  private dibujarGraficos(): void {
    this.destruirGraficos();
    this.charts.filter(c => this.tieneDatos(c)).forEach(chart => {
      this.instancias.push(new Chart(chart.id, {
        type: chart.tipo,
        data: {
          labels: chart.etiquetas,
          datasets: [{
            label: chart.titulo,
            data: chart.datos,
            spanGaps: true
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              display: chart.tipo !== 'bar' && chart.tipo !== 'line' // ocultar en barras/líneas para compactar
            }
          }
        }
      }));
    });
  }

  private destruirGraficos(): void {
    this.instancias.forEach(c => c.destroy());
    this.instancias = [];
  }
}
