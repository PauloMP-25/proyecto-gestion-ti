import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { IncidentesService } from './incidentes.service';
import { PrioridadTicket } from '../../../compartido/modelos/prioridad.enum';
import { EstadoTicket } from '../../../compartido/modelos/estado-ticket.enum';
import { EstadoSLA } from '../../../compartido/modelos/estado-sla.enum';
import { TicketsService } from '../../../compartido/servicios/tickets/tickets.service';

const TICKETS_PRUEBA = [
  {
    id: 1,
    codigo: 'TK-1082',
    tipo: 'INCIDENTE',
    titulo: 'Falla de red en Emergencia',
    area: { nombre: 'Emergencia Admisión' },
    prioridad: PrioridadTicket.P1,
    estado: EstadoTicket.EN_PROCESO,
    nivelSoporte: 'N1',
    fechaCreacion: '2026-11-24T08:00:00.000Z',
    fechaLimiteResolucion: '2026-11-24T09:00:00.000Z',
    ipOrigen: '192.168.12.1',
    elementoConfiguracion: { nombre: 'PC Admisión', ip: '192.168.12.1' },
    estadoSla: EstadoSLA.A_TIEMPO,
    asignadoA: { id: 1, nombre: 'Téc. Soporte' },
  },
  {
    id: 2,
    codigo: 'TK-1060',
    tipo: 'INCIDENTE',
    titulo: 'Impresora térmica bloqueada',
    area: { nombre: 'Farmacia' },
    prioridad: PrioridadTicket.P1,
    estado: EstadoTicket.ESCALADO,
    nivelSoporte: 'N2',
    fechaCreacion: '2026-11-24T06:00:00.000Z',
    fechaLimiteResolucion: '2026-11-24T07:00:00.000Z',
    ipOrigen: '192.168.10.15',
    elementoConfiguracion: { nombre: 'Impresora Farmacia', ip: '192.168.10.15' },
    estadoSla: EstadoSLA.INCUMPLIDO,
    asignadoA: { id: 2, nombre: 'Téc. N2' },
  },
  {
    id: 3,
    codigo: 'TK-1040',
    tipo: 'INCIDENTE',
    titulo: 'Problema en consultorio',
    area: { nombre: 'Consultorio 1' },
    prioridad: PrioridadTicket.P2,
    estado: EstadoTicket.EN_PROCESO,
    nivelSoporte: 'N2',
    fechaCreacion: '2026-11-24T08:00:00.000Z',
    fechaLimiteResolucion: '2026-11-24T12:00:00.000Z',
    ipOrigen: '192.168.20.10',
    elementoConfiguracion: { nombre: 'PC Consultorio', ip: '192.168.20.10' },
    estadoSla: EstadoSLA.A_TIEMPO,
    asignadoA: { id: 1, nombre: 'Téc. Soporte' },
  },
  {
    id: 4,
    codigo: 'TK-1090',
    tipo: 'SOLICITUD',
    titulo: 'Creación de cuenta usuario',
    area: { nombre: 'Estadística' },
    prioridad: PrioridadTicket.P3,
    estado: EstadoTicket.NUEVO,
    nivelSoporte: 'N1',
  },
  {
    id: 5,
    codigo: 'TK-1030',
    tipo: 'INCIDENTE',
    titulo: 'Incidente solucionado',
    area: { nombre: 'Triaje' },
    prioridad: PrioridadTicket.P1,
    estado: EstadoTicket.RESUELTO,
    nivelSoporte: 'N1',
  },
];

describe('IncidentesService', () => {
  let service: IncidentesService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: TicketsService,
          useValue: {
            listarPanelControl: () => of(TICKETS_PRUEBA),
            listar: () => of({ contenido: TICKETS_PRUEBA, totalElementos: TICKETS_PRUEBA.length }),
          },
        },
      ],
    });
    service = TestBed.inject(IncidentesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('abre por defecto en el filtro P1 y solo muestra incidentes P1', () => {
    expect(service.filtroChip()).toBe('p1');
    const lista = service.ticketsFiltrados();
    expect(lista.length).toBeGreaterThan(0);
    expect(lista.every((t) => t.prioridad === PrioridadTicket.P1)).toBe(true);
  });

  it('la cola activa excluye solicitudes y tickets resueltos o cerrados', () => {
    const cola = service.colaActiva();
    expect(cola.every((t) => t.tipo === 'INCIDENTE')).toBe(true);
    expect(
      cola.every((t) => t.estado !== EstadoTicket.RESUELTO && t.estado !== EstadoTicket.CERRADO),
    ).toBe(true);
  });

  it('"todos" muestra toda la cola activa y su conteo coincide', () => {
    service.filtroChip.set('todos');
    expect(service.ticketsFiltrados().length).toBe(service.colaActiva().length);
    expect(service.conteos().todos).toBe(service.colaActiva().length);
  });

  it('"escalados" solo devuelve tickets de nivel N2', () => {
    service.filtroChip.set('escalados');
    const lista = service.ticketsFiltrados();
    expect(lista.length).toBe(service.conteos().escalados);
    expect(lista.every((t) => t.nivelActual === 'N2')).toBe(true);
  });

  it('"sla_riesgo" incluye los tickets con SLA vencido', () => {
    service.filtroChip.set('sla_riesgo');
    const codigos = service.ticketsFiltrados().map((t) => t.codigo);
    expect(codigos).toContain('TK-1060');
  });

  it('ordena por prioridad y luego por vencimiento de SLA más cercano', () => {
    service.filtroChip.set('todos');
    const lista = service.ticketsFiltrados();
    for (let i = 1; i < lista.length; i++) {
      const a = lista[i - 1];
      const b = lista[i];
      if (a.prioridad === b.prioridad) {
        expect(new Date(a.slaResolucion.fechaVencimiento).getTime()).toBeLessThanOrEqual(
          new Date(b.slaResolucion.fechaVencimiento).getTime(),
        );
      } else {
        expect(a.prioridad < b.prioridad).toBe(true);
      }
    }
  });

  it('busca por código, asunto o dirección IP', () => {
    service.filtroChip.set('todos');

    service.filtroTexto.set('tk-1082');
    expect(service.ticketsFiltrados().map((t) => t.codigo)).toEqual(['TK-1082']);

    service.filtroTexto.set('192.168.12.1');
    expect(service.ticketsFiltrados().map((t) => t.codigo)).toContain('TK-1082');

    service.filtroTexto.set('no-existe-xyz');
    expect(service.ticketsFiltrados()).toEqual([]);
  });
});