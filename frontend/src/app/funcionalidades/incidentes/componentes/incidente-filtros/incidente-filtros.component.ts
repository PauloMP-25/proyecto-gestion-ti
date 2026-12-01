import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { Area } from '../../../../compartido/modelos/ticket.dto';
import { TicketFiltros } from '../../../../compartido/modelos/ticket-filtros.model';
import { EstadoTicket, EstadoTicketEtiquetas } from '../../../../compartido/modelos/estado-ticket.enum';
import { PrioridadTicket, PrioridadEtiquetas } from '../../../../compartido/modelos/prioridad.enum';
import { TicketsService } from '../../../../compartido/servicios/tickets/tickets.service';

@Component({
  selector: 'app-incidente-filtros',
  templateUrl: './incidente-filtros.component.html',
  styleUrl: './incidente-filtros.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidenteFiltrosComponent implements OnInit {
  private ticketsService = inject(TicketsService);
  private destroyRef = inject(DestroyRef);
  private readonly busquedaTexto$ = new Subject<string>();

  readonly estadoInicial = input<EstadoTicket | ''>('');
  readonly alCambiar = output<TicketFiltros>();

  readonly areas = signal<Area[]>([]);
  readonly estado = signal<EstadoTicket | ''>('');
  readonly prioridad = signal<PrioridadTicket | ''>('');
  readonly idArea = signal<number | ''>('');
  readonly texto = signal('');

  readonly estados: EstadoTicket[] = [
    EstadoTicket.NUEVO,
    EstadoTicket.ASIGNADO,
    EstadoTicket.EN_PROCESO,
    EstadoTicket.ESCALADO,
    EstadoTicket.RESUELTO,
    EstadoTicket.CERRADO,
    EstadoTicket.REABIERTO,
  ];
  readonly prioridades: PrioridadTicket[] = [
    PrioridadTicket.P1,
    PrioridadTicket.P2,
    PrioridadTicket.P3,
    PrioridadTicket.P4,
  ];
  readonly etiquetaEstado = (e: EstadoTicket) => EstadoTicketEtiquetas[e];
  readonly etiquetaPrioridad = (p: PrioridadTicket) => PrioridadEtiquetas[p];

  ngOnInit(): void {
    if (this.estadoInicial()) {
      this.estado.set(this.estadoInicial());
    }
    this.ticketsService
      .areas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(a =>
        this.areas.set([...a].sort((x, y) => x.nombre.localeCompare(y.nombre, 'es', { sensitivity: 'base' })))
      );

    this.busquedaTexto$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(valor => {
      this.texto.set(valor);
      this.emitir();
    });
  }

  cambiarEstado(valor: string): void {
    this.estado.set(valor as EstadoTicket | '');
    this.emitir();
  }

  cambiarPrioridad(valor: string): void {
    this.prioridad.set(valor as PrioridadTicket | '');
    this.emitir();
  }

  cambiarArea(valor: string): void {
    this.idArea.set(valor === '' ? '' : Number(valor));
    this.emitir();
  }

  escribirTexto(valor: string): void {
    this.texto.set(valor);
    this.busquedaTexto$.next(valor.trim());
  }

  limpiar(): void {
    this.estado.set(this.estadoInicial() || '');
    this.prioridad.set('');
    this.idArea.set('');
    this.texto.set('');
    this.busquedaTexto$.next('');
    this.emitir();
  }

  private emitir(): void {
    this.alCambiar.emit({
      estado: this.estado(),
      prioridad: this.prioridad(),
      idArea: this.idArea(),
      texto: this.texto().trim(),
    });
  }
}