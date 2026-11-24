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
  readonly alResolverTicket = output<TicketResumen>();
  readonly alEscalarTicket = output<TicketResumen>();

  // Rol del usuario: Solo Nivel 1 (PRACTICANTE) escala a Nivel 2
  readonly rolActual = this.authService.rolActual;
  readonly puedeEscalar = computed(() => this.rolActual() === RolUsuario.PRACTICANTE);

  // Estado del dropdown moderno de selección
  readonly selectorAbierto = signal<boolean>(false);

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
    const esNegativo = ms < 0;
    const absMs = Math.abs(ms);

    const totalSegundos = Math.floor(absMs / 1000);
    const horas = Math.floor(totalSegundos / 3600);
    const minutos = Math.floor((totalSegundos % 3600) / 60);
    const segundos = totalSegundos % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');

    let texto = '';
    if (horas > 0) {
      texto = `${pad(horas)}:${pad(minutos)}:${pad(segundos)}`;
    } else {
      texto = `${pad(minutos)}:${pad(segundos)}`;
    }

    return esNegativo ? `-${texto}` : texto;
  });

  readonly etiquetaMetaSla = computed(() => {
    const t = this.ticket();
    if (!t) return 'Objetivo: ≤ 60 min';
    if (t.prioridad === PrioridadTicket.P1) return 'Compromiso P1: ≤ 60 min (Atención Inmediata)';
    if (t.prioridad === PrioridadTicket.P2) return 'Compromiso P2: ≤ 4 horas (Atención Prioritaria)';
    if (t.prioridad === PrioridadTicket.P3) return 'Compromiso P3: ≤ 8 horas (Turno Actual)';
    return 'Compromiso P4: ≤ 24 horas (Planificado)';
  });

  constructor() {
    this.iniciarTemporizador();
  }

  private iniciarTemporizador(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    this.intervalId = setInterval(() => {
      if (!this.pausado() && this.ticket()) {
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

  toggleSelector(): void {
    this.selectorAbierto.update(v => !v);
  }

  cerrarSelector(): void {
    this.selectorAbierto.set(false);
  }

  seleccionarTicketDropdown(ticket: TicketResumen): void {
    this.alSeleccionarOtroTicket.emit(ticket);
    this.selectorAbierto.set(false);
  }

  @HostListener('document:click', ['$event'])
  onClickDocument(event: MouseEvent): void {
    if (this.selectorAbierto() && !this.elementRef.nativeElement.contains(event.target)) {
      this.selectorAbierto.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.selectorAbierto()) {
      this.selectorAbierto.set(false);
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
