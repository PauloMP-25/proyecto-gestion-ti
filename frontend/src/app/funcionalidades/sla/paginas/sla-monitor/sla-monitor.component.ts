import { Component, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { SlaService } from '../../servicios/sla.service';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { RolUsuario } from '../../../../nucleo/modelos/rol.enum';
import { EstadoSla } from '../../../../compartido/modelos/estado-sla.enum';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { EsqueletoComponent } from '../../../../compartido/ui/atomos/esqueleto/esqueleto.component';

@Component({
  selector: 'app-sla-monitor',
  standalone: true,
  imports: [CommonModule, RouterModule, IconoComponent, EsqueletoComponent],
  templateUrl: './sla-monitor.component.html',
  styleUrl: './sla-monitor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlaMonitorComponent {
  private slaService = inject(SlaService);
  private authService = inject(AuthService);
  private router = inject(Router);

  readonly esAdmin = computed(() => this.authService.rolActual() === RolUsuario.ADMINISTRADOR);
  readonly cargandoMetricas = this.slaService.cargandoMetricas;
  readonly metricasGlobales = this.slaService.metricasGlobales;
  readonly cumplimientoPorArea = this.slaService.cumplimientoPorArea;
  readonly ticketsBajoMonitoreo = this.slaService.ticketsBajoMonitoreo;
  readonly reglasSla = this.slaService.reglasSla;

  readonly filtroEstadoSla = signal<string>('TODOS');

  irAConfiguracion(): void {
    this.router.navigate(['/sla/configuracion']);
  }

  obtenerClasePorcentaje(porcentajeConsumido: number): string {
    if (porcentajeConsumido >= 100) return 'progreso--incumplido';
    if (porcentajeConsumido >= 80) return 'progreso--alerta';
    return 'progreso--a-tiempo';
  }

  obtenerTextoEstado(estado: EstadoSla): string {
    switch (estado) {
      case EstadoSla.A_TIEMPO:
        return 'En Plazo';
      case EstadoSla.ALERTA:
        return 'Próximo a Vencer (≤ 20%)';
      case EstadoSla.INCUMPLIDO:
        return 'Plazo Excedido';
      default:
        return 'En Plazo';
    }
  }
}
