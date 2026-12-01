import { Component, ChangeDetectionStrategy, inject, signal, computed, OnInit, OnDestroy, effect } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { RolUsuario } from '../../../../nucleo/modelos/rol.enum';
import { PanelControlService } from '../../servicios/panel-control.service';
import { MigasPanService } from '../../../../nucleo/servicios/migas-pan.service';
import { KpiPanelComponent } from '../../../../compartido/ui/organismos/kpi-panel/kpi-panel.component';
import { GraficoPorServicioComponent } from '../../componentes/grafico-por-servicio/grafico-por-servicio.component';
import { DistribucionTipoComponent } from '../../componentes/distribucion-tipo/distribucion-tipo.component';
import { GraficoCargaTurnosComponent } from '../../componentes/grafico-carga-turnos/grafico-carga-turnos.component';
import { GraficoEstadoEquiposComponent } from '../../componentes/grafico-estado-equipos/grafico-estado-equipos.component';
import { RelojTicketActivoComponent } from '../../componentes/reloj-ticket-activo/reloj-ticket-activo.component';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { EsqueletoComponent } from '../../../../compartido/ui/atomos/esqueleto/esqueleto.component';
import { TicketResumen } from '../../../../compartido/modelos/ticket-resumen.model';
import { EstadoTicket } from '../../../../compartido/modelos/estado-ticket.enum';

import { HttpClient } from '@angular/common/http';
import { API_ENDPOINTS } from '../../../../nucleo/config/api-endpoints';
import { DialogoEscalarTicketComponent } from '../../../../compartido/ui/organismos/dialogo-escalar-ticket/dialogo-escalar-ticket.component';
import { DialogoResolverTicketComponent } from '../../../../compartido/ui/organismos/dialogo-resolver-ticket/dialogo-resolver-ticket.component';
import { TicketsService } from '../../../../compartido/servicios/tickets/tickets.service';
import { NotificacionService } from '../../../../nucleo/servicios/notificacion.service';

export type TipoPestanaPanel = 'metricas' | 'graficos';

@Component({
  selector: 'app-panel-control',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    KpiPanelComponent,
    GraficoPorServicioComponent,
    DistribucionTipoComponent,
    GraficoCargaTurnosComponent,
    GraficoEstadoEquiposComponent,
    RelojTicketActivoComponent,
    IconoComponent,
    EsqueletoComponent,
    DialogoEscalarTicketComponent,
    DialogoResolverTicketComponent,
  ],
  templateUrl: './panel-control.component.html',
  styleUrl: './panel-control.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelControlComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private panelService = inject(PanelControlService);
  private ticketsService = inject(TicketsService);
  private notificacion = inject(NotificacionService);
  private router = inject(Router);
  private migasService = inject(MigasPanService);

  readonly descargandoPdf = signal<boolean>(false);


  readonly cargandoMetricas = this.panelService.cargandoMetricas;
  readonly periodoSeleccionado = this.panelService.periodoSeleccionado;

  cambiarPeriodo(periodo: 'hoy' | '7d' | '30d'): void {
    this.panelService.periodoSeleccionado.set(periodo);
  }

  private formatearFechaLocalParam(fecha: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}`;
  }

  private construirRangoFechasQuery(): string {
    const ahora = new Date();
    const p = this.periodoSeleccionado();
    let fechaInicio: Date;
    if (p === 'hoy') {
      fechaInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    } else if (p === '7d') {
      fechaInicio = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else {
      fechaInicio = new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
    return `?desde=${this.formatearFechaLocalParam(fechaInicio)}&hasta=${this.formatearFechaLocalParam(ahora)}`;
  }

  descargarReportePdf(): void {
    if (this.descargandoPdf()) return;

    this.descargandoPdf.set(true);
    const p = this.periodoSeleccionado();
    const url = `${API_ENDPOINTS.reportes.ejecutivoPdf}${this.construirRangoFechasQuery()}`;

    this.http
      .get(url, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          this.descargandoPdf.set(false);
          const blobUrl = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          const etiqueta = p === 'hoy' ? 'hoy' : p === '7d' ? 'semanal' : 'mensual';
          a.download = `informe-ejecutivo-hsmsi-${etiqueta}-${new Date().toISOString().slice(0, 10)}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(blobUrl);
          this.notificacion.exito(`Informe ejecutivo (${etiqueta.toUpperCase()}) descargado exitosamente.`);
        },
        error: () => {
          this.descargandoPdf.set(false);
          this.notificacion.error('No se pudo generar el informe ejecutivo en PDF.');
        },
      });
  }

  onNuevoIncidente(): void {
    this.router.navigate(['/solicitudes/nuevo']);
  }

  readonly usuarioActual = this.authService.usuarioActual;
  readonly rolActual = this.authService.rolActual;
  readonly RolUsuario = RolUsuario;
  readonly esAdministrador = computed(() => this.rolActual() === RolUsuario.ADMINISTRADOR);

  readonly enviandoCorreo = signal<boolean>(false);

  enviarReporteCorreo(): void {
    if (this.enviandoCorreo()) return;

    this.enviandoCorreo.set(true);
    const urlCorreo = `${API_ENDPOINTS.reportes.enviarCorreo}${this.construirRangoFechasQuery()}`;
    this.http.post<any>(urlCorreo, {}).subscribe({
      next: (res) => {
        this.enviandoCorreo.set(false);
        this.notificacion.exito(res?.mensaje || 'Informe ejecutivo oficial enviado al correo institucional.');
      },
      error: () => {
        this.enviandoCorreo.set(false);
        this.notificacion.error('No se pudo enviar el informe ejecutivo por correo.');
      },
    });
  }

  readonly kpis = this.panelService.kpis;
  readonly ticketsFiltrados = this.panelService.ticketsFiltrados;

  // Navegación por pestañas
  readonly pestanaActiva = signal<TipoPestanaPanel>('metricas');

  // Ticket en atención activa para el cronómetro de la Pestaña 1
  readonly ticketEnAtencion = signal<TicketResumen | null>(null);

  // Modales de resolución y escalamiento
  readonly modalEscalarAbierto = signal<boolean>(false);
  readonly modalResolverAbierto = signal<boolean>(false);
  readonly procesandoAccion = signal<boolean>(false);
  readonly ticketParaAccion = signal<TicketResumen | null>(null);

  ngOnInit(): void {
    this.panelService.periodoSeleccionado.set('hoy');
    this.panelService.refrescarDatos();
  }

  constructor() {
    // Sincronizar reactivamente el ticket en atención activa con el más prioritario de la cola activa
    effect(() => {
      const tickets = this.panelService.ticketsFiltrados();
      const actual = this.ticketEnAtencion();
      if (tickets.length > 0) {
        if (!actual || !tickets.some((t) => t.id === actual.id)) {
          this.ticketEnAtencion.set(tickets[0]);
        }
      } else {
        this.ticketEnAtencion.set(null);
      }
    });

    // Sincronizar automáticamente la submiga activa con la pestaña seleccionada
    effect(() => {
      const pestana = this.pestanaActiva();
      const etiqueta = pestana === 'metricas' ? 'Control en vivo' : 'Gráficos y Estadísticas';
      this.migasService.establecerSubmiga(etiqueta);
    });

    // Si el usuario hace clic en el enlace padre "PANEL DE CONTROL" en las migas de pan, volver a "Control en vivo"
    this.migasService.eventoNavegacionMiga$
      .pipe(takeUntilDestroyed())
      .subscribe((miga) => {
        if (miga.ruta === '/panel-control') {
          this.seleccionarPestana('metricas');
        }
      });
  }

  ngOnDestroy(): void {
    this.migasService.establecerSubmiga(null);
  }

  seleccionarPestana(pestana: TipoPestanaPanel): void {
    this.pestanaActiva.set(pestana);
  }

  onSeleccionarTicket(ticket: TicketResumen): void {
    this.ticketEnAtencion.set(ticket);
  }

  onAtenderTicket(ticket: TicketResumen): void {
    if (this.procesandoAccion()) return;
    this.procesandoAccion.set(true);
    this.ticketsService.tomar(Number(ticket.id)).subscribe({
      next: () => {
        this.procesandoAccion.set(false);
        this.ticketEnAtencion.set({
          ...ticket,
          estado: EstadoTicket.EN_PROCESO,
        });
        this.notificacion.exito(`Atención iniciada para el ticket ${ticket.codigo}. El estado cambió a En Proceso.`);
        this.panelService.refrescarDatos();
      },
      error: () => {
        this.procesandoAccion.set(false);
        this.notificacion.error(`No se pudo iniciar la atención del ticket ${ticket.codigo}.`);
      },
    });
  }

  onVerDetalleTicket(ticket: TicketResumen): void {
    this.router.navigate(['/incidentes', ticket.id]);
  }

  onResolverTicket(ticket: TicketResumen): void {
    this.ticketParaAccion.set(ticket);
    this.modalResolverAbierto.set(true);
  }

  onEscalarTicket(ticket: TicketResumen): void {
    this.ticketParaAccion.set(ticket);
    this.modalEscalarAbierto.set(true);
  }

  get ticketIdNumerico(): number {
    const t = this.ticketParaAccion();
    return t ? Number(t.id) : 0;
  }

  confirmarEscalamiento(motivo: string): void {
    const t = this.ticketParaAccion();
    if (!t || this.procesandoAccion()) return;

    this.procesandoAccion.set(true);
    this.ticketsService.escalar(Number(t.id), motivo).subscribe({
      next: () => {
        this.procesandoAccion.set(false);
        this.modalEscalarAbierto.set(false);
        this.notificacion.exito('Ticket derivado al Nivel 2 (Especialista TI).');
        this.panelService.refrescarDatos();
      },
      error: () => {
        this.procesandoAccion.set(false);
        this.notificacion.error('No se pudo derivar el ticket. Intente nuevamente.');
      },
    });
  }

  confirmarResolucion(solucion: string): void {
    const t = this.ticketParaAccion();
    if (!t || this.procesandoAccion()) return;

    this.procesandoAccion.set(true);
    this.ticketsService.resolver(Number(t.id), solucion).subscribe({
      next: () => {
        this.procesandoAccion.set(false);
        this.modalResolverAbierto.set(false);
        this.notificacion.exito('Ticket resuelto exitosamente.');
        this.panelService.refrescarDatos();
      },
      error: () => {
        this.procesandoAccion.set(false);
        this.notificacion.error('No se pudo registrar la solución del ticket.');
      },
    });
  }

  refrescar(): void {
    this.panelService.refrescarDatos();
  }
}

