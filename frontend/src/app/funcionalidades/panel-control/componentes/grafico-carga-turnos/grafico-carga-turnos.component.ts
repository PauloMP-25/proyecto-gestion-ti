import {
  Component,
  ChangeDetectionStrategy,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  inject,
  effect
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Chart, registerables } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { PanelControlService } from '../../servicios/panel-control.service';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';

Chart.register(...registerables, ChartDataLabels);

@Component({
  selector: 'app-grafico-carga-turnos',
  standalone: true,
  imports: [CommonModule, IconoComponent],
  templateUrl: './grafico-carga-turnos.component.html',
  styleUrl: './grafico-carga-turnos.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraficoCargaTurnosComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvasCargaTurnos') canvasCargaTurnos!: ElementRef<HTMLCanvasElement>;

  private panelService = inject(PanelControlService);
  private chartInstance: Chart | null = null;
  private temaObserver: MutationObserver | null = null;

  constructor() {
    effect(() => {
      // Reaccionar a cambios en tiempo real en la base de datos de tickets
      const carga = this.panelService.cargaTurnosPorDia();
      if (this.chartInstance && carga) {
        this.actualizarGrafico();
      }
    });
  }

  ngAfterViewInit(): void {
    requestAnimationFrame(() => {
      this.construirGrafico();
    });

    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      this.temaObserver = new MutationObserver(() => {
        this.construirGrafico();
      });
      this.temaObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-tema'],
      });
    }
  }

  private construirGrafico(): void {
    if (!this.canvasCargaTurnos) return;
    const ctx = this.canvasCargaTurnos.nativeElement.getContext('2d');
    if (!ctx) return;

    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }

    const datos = this.panelService.cargaTurnosPorDia();
    const labels = datos.map(d => d.dia);
    const manana = datos.map(d => d.turnoManana);
    const tarde = datos.map(d => d.turnoTarde);
    const noche = datos.map(d => d.turnoNoche ?? 0);
    const esNoche = typeof document !== 'undefined' && document.documentElement.getAttribute('data-tema') === 'noche';
    const colorTexto = esNoche ? '#F8FAFC' : '#334155';
    const colorEje = esNoche ? '#CBD5E1' : '#475569';
    const colorGrilla = esNoche ? '#334155' : '#E2E8F0';

    this.chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Guardia Mañana (07:00 - 13:00)',
            data: manana,
            backgroundColor: '#701C1C', // Guinda institucional HSMSI
            borderColor: '#541414',
            borderWidth: 1,
            borderRadius: 4,
            barPercentage: 0.7,
            categoryPercentage: 0.65,
          },
          {
            label: 'Guardia Tarde (13:00 - 19:00)',
            data: tarde,
            backgroundColor: '#1B5E20', // Verde institucional
            borderColor: '#134718',
            borderWidth: 1,
            borderRadius: 4,
            barPercentage: 0.7,
            categoryPercentage: 0.65,
          },
          {
            label: 'Guardia Noche (19:00 - 07:00)',
            data: noche,
            backgroundColor: '#334155', // Slate nocturno
            borderColor: '#1E293B',
            borderWidth: 1,
            borderRadius: 4,
            barPercentage: 0.7,
            categoryPercentage: 0.65,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              boxWidth: 12,
              boxHeight: 12,
              borderRadius: 2,
              useBorderRadius: true,
              color: colorTexto,
              font: {
                family: "'Inter', system-ui, sans-serif",
                size: 11,
                weight: 600,
              },
            },
          },
          tooltip: {
            backgroundColor: '#0F172A',
            titleColor: '#FFFFFF',
            bodyColor: '#F8FAFC',
            titleFont: { family: "'Inter', sans-serif", size: 12, weight: 'bold' },
            bodyFont: { family: "'Inter', sans-serif", size: 11 },
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (context) => ` ${context.dataset.label}: ${context.raw} tickets`,
              footer: (items) => {
                const totalDia = items.reduce((sum, item) => sum + (item.raw as number), 0);
                return `Total día: ${totalDia} incidentes`;
              },
            },
          },
          datalabels: {
            anchor: 'end',
            align: 'top',
            color: colorTexto,
            font: {
              family: "'Inter', system-ui, sans-serif",
              size: 10,
              weight: 'bold',
            },
            formatter: (value: number) => (value > 0 ? value : ''),
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: colorEje,
              font: { family: "'Inter', sans-serif", size: 11, weight: 600 },
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: colorGrilla },
            ticks: {
              precision: 0,
              color: colorEje,
              font: { family: "'Inter', sans-serif", size: 11 },
            },
          },
        },
      },
    });
  }

  private actualizarGrafico(): void {
    if (!this.chartInstance) {
      this.construirGrafico();
      return;
    }

    const datos = this.panelService.cargaTurnosPorDia();
    this.chartInstance.data.labels = datos.map(d => d.dia);
    this.chartInstance.data.datasets[0].data = datos.map(d => d.turnoManana);
    this.chartInstance.data.datasets[1].data = datos.map(d => d.turnoTarde);
    if (this.chartInstance.data.datasets[2]) {
      this.chartInstance.data.datasets[2].data = datos.map(d => d.turnoNoche ?? 0);
    }
    this.chartInstance.update();
  }

  ngOnDestroy(): void {
    if (this.temaObserver) {
      this.temaObserver.disconnect();
      this.temaObserver = null;
    }
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }
  }
}
