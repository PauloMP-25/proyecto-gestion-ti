import { Component, ChangeDetectionStrategy, input, output, signal, effect, OnDestroy, inject, computed, ElementRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TicketResumen } from '../../../../compartido/modelos/ticket-resumen.model';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { BotonComponent } from '../../../../compartido/ui/atomos/boton/boton.component';
import { PrioridadTicket } from '../../../../compartido/modelos/prioridad.enum';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { RolUsuario } from '../../../../nucleo/modelos/rol.enum';

@Component({
  selector: 'app-reloj-ticket-activo',
  standalone: true,
  imports: [CommonModule, IconoComponent, BotonComponent],
  templateUrl: './reloj-ticket-activo.component.html',
  styleUrl: './reloj-ticket-activo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RelojTicketActivoComponent implements OnDestroy {
  private authService = inject(AuthService);
  private elementRef = inject(ElementRef);

  readonly ticket = input<TicketResumen | null>(null);
  readonly ticketsDisponibles = input<TicketResumen[]>([]);

  readonly alSeleccionarOtroTicket = output<TicketResumen>();
  readonly alAtenderTicket = output<TicketResumen>();
  readonly alResolverTicket = output<TicketResumen>();
  readonly alEscalarTicket = output<TicketResumen>();
  readonly alVerDetalle = output<TicketResumen>();

  // Rol del usuario: Solo Nivel 1 (PRACTICANTE) escala a Nivel 2
  readonly rolActual = this.authService.rolActual;
  readonly puedeEscalar = computed(() => this.rolActual() === RolUsuario.PRACTICANTE);

  // Lista ordenada por prioridad y antigüedad (SLA más urgente primero)
  readonly ticketsOrdenados = computed(() => {
    const lista = [...this.ticketsDisponibles()];
    const pesoPrioridad: Record<string, number> = {
      'P1': 1,
      'P2': 2,
      'P3': 3,
      'P4': 4,
    };
    return lista.sort((a, b) => {
      const pesoA = pesoPrioridad[a.prioridad] ?? 5;
      const pesoB = pesoPrioridad[b.prioridad] ?? 5;
      if (pesoA !== pesoB) {
        return pesoA - pesoB;
      }
      // Los más antiguos primero (SLA más próximo a vencer)
      const fechaA = a.fechaCreacion ? new Date(a.fechaCreacion).getTime() : 0;
      const fechaB = b.fechaCreacion ? new Date(b.fechaCreacion).getTime() : 0;
      return fechaA - fechaB;
    });
  });

  readonly indiceActual = computed(() => {
    const actual = this.ticket();
    if (!actual) return 0;
    const idx = this.ticketsOrdenados().findIndex(t => t.id === actual.id);
    return idx >= 0 ? idx : 0;
  });

  readonly totalTickets = computed(() => this.ticketsOrdenados().length);
  readonly tieneAnterior = computed(() => this.indiceActual() > 0);
  readonly tieneSiguiente = computed(() => this.indiceActual() < this.totalTickets() - 1);

  readonly estaPendienteInicio = computed(() => {
    const t = this.ticket();
    if (!t) return false;
    return t.estado === 'NUEVO' || (t.estado as string) === 'ABIERTO';
  });

  irAnterior(): void {
    if (this.tieneAnterior()) {
      const prev = this.ticketsOrdenados()[this.indiceActual() - 1];
      if (prev) {
        this.alSeleccionarOtroTicket.emit(prev);
      }
    }
  }

  irSiguiente(): void {
    if (this.tieneSiguiente()) {
      const next = this.ticketsOrdenados()[this.indiceActual() + 1];
      if (next) {
        this.alSeleccionarOtroTicket.emit(next);
      }
    }
  }

  onAtender(): void {
    const t = this.ticket();
    if (t) {
      this.alAtenderTicket.emit(t);
    }
  }

  onVerDetalle(): void {
    const t = this.ticket();
    if (t) {
      this.alVerDetalle.emit(t);
    }
  }

  // Estados del reloj
  readonly ahoraMs = signal<number>(Date.now());
  readonly pausado = signal<boolean>(false);
  readonly minutosPausadosTotal = signal<number>(0);

  private intervalId: ReturnType<typeof setInterval> | null = null;

  // Tiempos computados a partir del ticket y del reloj en vivo
  readonly inicioMs = computed(() => {
    const t = this.ticket();
    if (!t?.fechaCreacion) return Date.now();
    const parsed = new Date(t.fechaCreacion).getTime();
    return isNaN(parsed) ? Date.now() : parsed;
  });

  readonly limiteMs = computed(() => {
    const t = this.ticket();
    if (!t) return Date.now() + 3600000;
    if (t.slaResolucion?.fechaVencimiento) {
      const parsed = new Date(t.slaResolucion.fechaVencimiento).getTime();
      if (!isNaN(parsed)) return parsed;
    }
    // Fallback por prioridad si no viene fecha límite explícita
    const duracionMinutos = t.prioridad === PrioridadTicket.P1 ? 60 :
                            t.prioridad === PrioridadTicket.P2 ? 240 :
                            t.prioridad === PrioridadTicket.P3 ? 480 : 1440;
    return this.inicioMs() + duracionMinutos * 60000;
  });

  readonly duracionTotalMs = computed(() => {
    return Math.max(60000, this.limiteMs() - this.inicioMs());
  });

  readonly tiempoRestanteMs = computed(() => {
    return this.limiteMs() - this.ahoraMs();
  });

  readonly estaVencido = computed(() => {
    return this.tiempoRestanteMs() <= 0;
  });

  readonly porcentajeConsumido = computed(() => {
    const total = this.duracionTotalMs();
    const transcurrido = this.ahoraMs() - this.inicioMs();
    const pct = Math.round((transcurrido / total) * 100);
    return Math.min(100, Math.max(0, pct));
  });

  readonly estadoSemicolo = computed<'A_TIEMPO' | 'ALERTA' | 'INCUMPLIDO'>(() => {
    if (this.estaVencido()) return 'INCUMPLIDO';
    if (this.porcentajeConsumido() >= 80 || this.tiempoRestanteMs() < 15 * 60000) {
      return 'ALERTA';
    }
    return 'A_TIEMPO';
  });

  readonly tiempoRestanteFormateado = computed(() => {
    const ms = this.tiempoRestanteMs();
    // Cuando vence el plazo, detener el reloj en el tiempo máximo cumplido (sin negativos)
    if (ms <= 0) {
      const totalMin = Math.max(1, Math.round(this.duracionTotalMs() / 60000));
      const h = Math.floor(totalMin / 60);
      const m = totalMin % 60;
      const plazoStr = h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${totalMin} min`;
      return `Vencido (${plazoStr})`;
    }

    const totalSegundos = Math.floor(ms / 1000);
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');
    return horas > 0
      ? `${pad(horas)}:${pad(minutos)}:${pad(segundos)}`
      : `${pad(minutos)}:${pad(segundos)}`;
  });

  readonly etiquetaMetaSla = computed(() => {
    const t = this.ticket();
    if (!t) return 'Objetivo de atención';
    const totalMin = Math.max(1, Math.round(this.duracionTotalMs() / 60000));
    const plazo = totalMin >= 60 && totalMin % 60 === 0
      ? `${totalMin / 60} h`
      : totalMin > 60
      ? `${Math.floor(totalMin / 60)} h ${totalMin % 60} min`
      : `${totalMin} min`;
    const nivel =
      t.prioridad === PrioridadTicket.P1 ? 'P1 (Atención Inmediata)' :
      t.prioridad === PrioridadTicket.P2 ? 'P2 (Atención Prioritaria)' :
      t.prioridad === PrioridadTicket.P3 ? 'P3 (Turno Actual)' :
      'P4 (Planificado)';
    return `Compromiso ${nivel}: ≤ ${plazo}`;
  });

  constructor() {
    this.iniciarTemporizador();
  }

  private iniciarTemporizador(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    this.intervalId = setInterval(() => {
      if (!this.pausado() && this.ticket() && !this.estaVencido()) {
        this.ahoraMs.set(Date.now());
      }
    }, 1000);
  }

  togglePausa(): void {
    this.pausado.update(p => !p);
    if (this.pausado()) {
      this.minutosPausadosTotal.update(m => m + 1);
    }
  }

  onSeleccionarTicket(ticket: TicketResumen): void {
    this.alSeleccionarOtroTicket.emit(ticket);
  }

  onResolver(): void {
    const t = this.ticket();
    if (t) {
      this.alResolverTicket.emit(t);
    }
  }

  onEscalar(): void {
    const t = this.ticket();
    if (t) {
      this.alEscalarTicket.emit(t);
    }
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }
}
