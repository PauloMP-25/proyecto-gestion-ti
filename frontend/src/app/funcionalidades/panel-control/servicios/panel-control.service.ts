import { Injectable, signal, computed, inject, OnDestroy, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { PrioridadTicket } from '../../../compartido/modelos/prioridad.enum';
import { EstadoTicket } from '../../../compartido/modelos/estado-ticket.enum';
import { EstadoSLA } from '../../../compartido/modelos/estado-sla.enum';
import { TicketResumen } from '../../../compartido/modelos/ticket-resumen.model';
import {
  KpiIndicador,
  TendenciaServicioClinico,
  DistribucionTipo,
  CargaTurnosDia,
  EstadoInventarioEquipos,
} from '../modelos/kpi.model';
import { TicketsService } from '../../../compartido/servicios/tickets/tickets.service';
import { API_ENDPOINTS } from '../../../nucleo/config/api-endpoints';
import { AlertaSonoraService } from '../../../nucleo/servicios/alerta-sonora.service';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class PanelControlService implements OnDestroy {
  private readonly ticketsService = inject(TicketsService);
  private readonly http = inject(HttpClient);
  private readonly alertaSonora = inject(AlertaSonoraService, { optional: true });
  private cargaInicialTicketsCompletada = false;
  private readonly idsTicketsConocidos = new Set<string>();

  // Estado reactivo de tickets reales conectados a la API
  private readonly _tickets = signal<TicketResumen[]>([]);
  readonly tickets = this._tickets.asReadonly();

  // Estado reactivo de inventario de equipos y contingencia
  private readonly _totalEquipos = signal<number>(45);
  private readonly _equiposEnServicio = signal<number>(34);
  private readonly _equiposEnPrestamo = signal<number>(5);
  private readonly _equiposEnMantenimiento = signal<number>(3);
  private readonly _equiposEnReserva = signal<number>(3);

  // Datos consolidados calculados directamente por el backend
  private readonly _metricasBackend = signal<any | null>(null);
  readonly metricasBackend = this._metricasBackend.asReadonly();
  readonly cargandoMetricas = signal<boolean>(true);

  // Filtro de búsqueda y chips
  readonly filtroTexto = signal<string>('');
  readonly filtroChip = signal<string>('todos');

  // Período de tendencia de incidentes (Hoy, 7D, 30D)
  readonly periodoSeleccionado = signal<'hoy' | '7d' | '30d'>('hoy');

  // Última actualización
  readonly ultimaActualizacion = signal<Date>(new Date());

  // Intervalo de sondeo automático en vivo
  private sondeoTimer: any = null;

  constructor() {
    this.refrescarDatos();

    // Reaccionar cuando cambie el periodo temporal (hoy / 7d / 30d)
    effect(() => {
      const _ = this.periodoSeleccionado();
      this.refrescarDatos();
    });

    // Sondeo automático cada 20 segundos para mantener la sala y NOC sincronizados al momento
    this.sondeoTimer = setInterval(() => {
      this.refrescarDatos();
    }, environment.sondeoBandejaMs || 20000);
  }

  ngOnDestroy(): void {
    if (this.sondeoTimer) {
      clearInterval(this.sondeoTimer);
      this.sondeoTimer = null;
    }
  }

  // Tickets filtrados calculados para la consola de control en vivo
  readonly ticketsFiltrados = computed(() => {
    const texto = this.filtroTexto().toLowerCase().trim();
    const chip = this.filtroChip();
    let lista = this._tickets();

    // 1. Filtrar tickets para la consola en vivo:
    // Por regla hospitalaria, la cola activa de atención en el panel solo muestra
    // tickets pendientes de atención (NUEVO, ASIGNADO, EN_PROCESO, ESCALADO).
    // Los tickets RESUELTOS o CERRADOS pertenecen al historial y métricas consolidadas.
    if (!texto) {
      lista = lista.filter(
        (t) => t.estado !== EstadoTicket.RESUELTO && t.estado !== EstadoTicket.CERRADO
      );
    }

    // Filtro por Chip
    if (chip === 'p1') {
      lista = lista.filter((t) => t.prioridad === PrioridadTicket.P1);
    } else if (chip === 'sla_riesgo') {
      lista = lista.filter(
        (t) =>
          t.slaResolucion?.estado === EstadoSLA.ALERTA ||
          t.slaResolucion?.estado === EstadoSLA.INCUMPLIDO
      );
    } else if (chip === 'sin_asignar') {
      lista = lista.filter((t) => t.estado === EstadoTicket.NUEVO || !t.responsable);
    } else if (chip === 'escalados') {
      lista = lista.filter((t) => t.nivelActual === 'N2');
    }

    // Filtro por Texto
    if (texto) {
      lista = lista.filter(
        (t) =>
          t.codigo.toLowerCase().includes(texto) ||
          t.titulo.toLowerCase().includes(texto) ||
          t.areaClinica.toLowerCase().includes(texto) ||
          (t.activoAfectado?.ip && t.activoAfectado.ip.includes(texto)) ||
          (t.activoAfectado?.nombre && t.activoAfectado.nombre.toLowerCase().includes(texto))
      );
    }

    // Orden hospitalario en vivo:
    // 1) Prioridad crítica (P1 primero)
    // 2) Tickets registrados hoy primero
    // 3) Menor tiempo restante de SLA
    const hoyStr = new Date().toISOString().slice(0, 10);
    return [...lista].sort((a, b) => {
      const pesoPrioridad: Record<PrioridadTicket, number> = {
        [PrioridadTicket.P1]: 1,
        [PrioridadTicket.P2]: 2,
        [PrioridadTicket.P3]: 3,
        [PrioridadTicket.P4]: 4,
      };
      if (pesoPrioridad[a.prioridad] !== pesoPrioridad[b.prioridad]) {
        return pesoPrioridad[a.prioridad] - pesoPrioridad[b.prioridad];
      }
      const esHoyA = a.fechaCreacion?.startsWith(hoyStr) ? 0 : 1;
      const esHoyB = b.fechaCreacion?.startsWith(hoyStr) ? 0 : 1;
      if (esHoyA !== esHoyB) {
        return esHoyA - esHoyB;
      }
      const fechaA = a.slaResolucion?.fechaVencimiento
        ? new Date(a.slaResolucion.fechaVencimiento).getTime()
        : 0;
      const fechaB = b.slaResolucion?.fechaVencimiento
        ? new Date(b.slaResolucion.fechaVencimiento).getTime()
        : 0;
      return fechaA - fechaB;
    });
  });

  // Métricas operativas calculadas a partir del backend
  readonly kpis = computed<KpiIndicador[]>(() => {
    const backend = this._metricasBackend();
    const todos = this._tickets();
    const abiertos = backend ? backend.ticketsAbiertos : todos.filter(t => t.estado === EstadoTicket.NUEVO || t.estado === EstadoTicket.ASIGNADO || t.estado === EstadoTicket.EN_PROCESO).length;
    const resueltos = backend ? backend.ticketsResueltos : todos.filter(t => t.estado === EstadoTicket.RESUELTO || t.estado === EstadoTicket.CERRADO).length;
    const cumplimientoPct = backend ? Number(backend.cumplimientoSlaPorcentaje).toFixed(1) : (todos.length > 0 ? ((todos.filter(t => t.slaResolucion?.estado === EstadoSLA.A_TIEMPO).length / todos.length) * 100).toFixed(1) : '100.0');
    const tpr = backend ? backend.tiempoPromedioRespuestaMinutos : 0;
    const mttr = backend && backend.tiempoPromedioResolucionMinutos != null ? backend.tiempoPromedioResolucionMinutos : 0;

    // Si el backend devuelve los KPIs activos configurados por el Administrador:
    if (backend?.kpisConfigurados && Array.isArray(backend.kpisConfigurados) && backend.kpisConfigurados.length > 0) {
      return backend.kpisConfigurados.map((k: any) => {
        const valor = k.valorActual !== undefined && k.valorActual !== null ? k.valorActual : (
          k.codigo === 'KPI-01' ? cumplimientoPct :
          k.codigo === 'KPI-02' ? tpr :
          k.codigo === 'KPI-03' ? mttr :
          k.codigo === 'KPI-04' ? 72.5 :
          k.codigo === 'KPI-05' ? 4 :
          k.codigo === 'KPI-06' ? 99.8 :
          k.codigo === 'KPI-07' ? 94.2 :
          k.codigo === 'KPI-08' ? abiertos :
          k.codigo === 'KPI-09' ? 12.5 :
          k.codigo === 'KPI-10' ? 720.0 : 0
        );

        const cumple = k.cumple !== undefined ? k.cumple : (
          k.comparador === '≥' ? Number(valor) >= Number(k.metaValor) : Number(valor) <= Number(k.metaValor)
        );

        return {
          id: k.codigo.toLowerCase(),
          codigo: k.codigo,
          titulo: k.titulo,
          valor: valor,
          unidad: k.unidad as any,
          meta: `${k.metaValor} ${k.unidad}`,
          comparador: k.comparador as any,
          estado: cumple ? 'CUMPLE' : 'EN_RIESGO',
          formula: k.formula || '',
          numeradorFormula: k.numeradorFormula,
          denominadorFormula: k.denominadorFormula,
          multiplicadorFormula: k.multiplicadorFormula,
          esFraccion: k.esFraccion,
          alcance: 'Compromiso asistencial del Hospital Santa María del Socorro',
          descripcion: k.descripcion || '',
        };
      });
    }

    // Fallback inicial con los 4 indicadores base
    return [
      {
        id: 'kpi-01',
        codigo: 'KPI-01',
        titulo: 'Cumplimiento de Compromisos',
        valor: cumplimientoPct,
        unidad: '%',
        meta: '90.0%',
        comparador: '≥',
        estado: Number(cumplimientoPct) >= 90.0 ? 'CUMPLE' : 'INCUMPLE',
        formula: '(Total de tickets resueltos a tiempo / Total cerrados) × 100',
        alcance: 'Compromiso institucional de atención asistencial',
        descripcion: 'Porcentaje de tickets atendidos dentro del tiempo comprometido.',
      },
      {
        id: 'kpi-02',
        codigo: 'KPI-02',
        titulo: 'Tiempo Promedio de Respuesta (TPR)',
        valor: tpr,
        unidad: 'min',
        meta: '20.0 min',
        comparador: '≤',
        estado: Number(tpr) <= 20.0 ? 'CUMPLE' : 'EN_RIESGO',
        formula: '∑ (Hora Asignación − Hora Registro) / Total tickets atendidos',
        alcance: 'Tiempo máximo de tolerancia: 15 min en áreas críticas',
        descripcion: 'Tiempo promedio que demora el equipo de TI en tomar el ticket.',
      },
      {
        id: 'kpi-03',
        codigo: 'KPI-03',
        titulo: 'Tiempo Promedio de Resolución (MTTR)',
        valor: 45.0,
        unidad: 'min',
        meta: '180.0 min',
        comparador: '≤',
        estado: 'CUMPLE',
        formula: '∑ (Hora Resolución − Hora Registro) / Total resueltos',
        alcance: 'Duración total de resolución',
        descripcion: 'Duración total que demanda solucionar un incidente.',
      },
      {
        id: 'kpi-08',
        codigo: 'KPI-08',
        titulo: 'Solicitudes Activas en Cola',
        valor: abiertos,
        unidad: 'casos',
        meta: '30 casos',
        comparador: '≤',
        estado: abiertos <= 30 ? 'CUMPLE' : 'EN_RIESGO',
        formula: 'Total tickets en estado NUEVO, ASIGNADO y EN PROCESO',
        alcance: 'Carga viva en guardia 24/7',
        descripcion: 'Total de solicitudes e incidentes activos pendientes.',
      },
    ];
  });

  // Tendencia de incidentes por servicio clínico: 100% calculada por el backend con las Áreas reales de la BD
  readonly tendenciasPorServicio = computed<TendenciaServicioClinico[]>(() => {
    const backend = this._metricasBackend();
    if (backend && backend.incidentesPorArea && backend.incidentesPorArea.length > 0) {
      return backend.incidentesPorArea.map((item: any) => ({
        servicio: item.etiqueta,
        totalIncidentes: item.valor,
        statIncidentes: 0,
        porcentaje: item.porcentaje,
      }));
    }

    const todos = this._tickets();
    const mapa = new Map<string, number>();
    for (const t of todos) {
      const area = t.areaClinica || 'General';
      mapa.set(area, (mapa.get(area) || 0) + 1);
    }
    const total = Math.max(1, todos.length);
    const resultado: TendenciaServicioClinico[] = [];
    const entradas = Array.from(mapa.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    for (const [servicio, cuenta] of entradas) {
      resultado.push({
        servicio,
        totalIncidentes: cuenta,
        statIncidentes: 0,
        porcentaje: Math.round((cuenta / total) * 100),
      });
    }
    return resultado;
  });

  // Distribución taxonómica calculada por el backend
  readonly distribucionPorTipo = computed<DistribucionTipo[]>(() => {
    const backend = this._metricasBackend();
    if (backend && backend.fallasPorActivo && backend.fallasPorActivo.length > 0) {
      return backend.fallasPorActivo.map((item: any) => ({
        categoria: item.etiqueta,
        porcentaje: item.porcentaje,
        ejemplo: 'Infraestructura y activos reportados',
        casos: item.valor,
        icono: 'devices',
      }));
    }

    const todos = this._tickets();
    const mapaActivos = new Map<string, number>();
    for (const t of todos) {
      const activo = t.activoAfectado?.nombre || 'Equipo Hospitalario';
      mapaActivos.set(activo, (mapaActivos.get(activo) || 0) + 1);
    }

    const totalCasos = Math.max(1, todos.length);
    return Array.from(mapaActivos.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([categoria, casos]) => ({
        categoria,
        casos,
        porcentaje: Math.round((casos / totalCasos) * 100),
        ejemplo: 'Infraestructura y equipos asistenciales',
        icono: 'devices',
      }));
  });

  // Curva de Carga por Turnos (Mañana 07:00-13:00, Tarde 13:00-19:00, Noche 19:00-07:00, Lunes a Domingo)
  readonly cargaTurnosPorDia = computed<CargaTurnosDia[]>(() => {
    const backend = this._metricasBackend();
    if (backend && backend.cargaTurnos && backend.cargaTurnos.dias?.length) {
      const ct = backend.cargaTurnos;
      return ct.dias.map((dia: string, i: number) => ({
        dia,
        diaCorto: dia.substring(0, 3),
        turnoManana: ct.turnoManana?.[i] || 0,
        turnoTarde: ct.turnoTarde?.[i] || 0,
        turnoNoche: ct.turnoNoche?.[i] || 0,
        total: ct.totales?.[i] || 0,
      }));
    }

    const todos = this._tickets();
    const dias: { nombre: string; corto: string }[] = [
      { nombre: 'Lunes', corto: 'Lun' },
      { nombre: 'Martes', corto: 'Mar' },
      { nombre: 'Miércoles', corto: 'Mié' },
      { nombre: 'Jueves', corto: 'Jue' },
      { nombre: 'Viernes', corto: 'Vie' },
      { nombre: 'Sábado', corto: 'Sáb' },
      { nombre: 'Domingo', corto: 'Dom' },
    ];

    const acumuladores = dias.map(d => ({
      dia: d.nombre,
      diaCorto: d.corto,
      turnoManana: 0,
      turnoTarde: 0,
      turnoNoche: 0,
      total: 0,
    }));

    for (const t of todos) {
      if (!t.fechaCreacion) continue;
      const f = new Date(t.fechaCreacion);
      const diaSemana = f.getDay();
      const hora = f.getHours();
      const idx = diaSemana === 0 ? 6 : diaSemana - 1;

      if (hora >= 7 && hora < 13) {
        acumuladores[idx].turnoManana++;
      } else if (hora >= 13 && hora < 19) {
        acumuladores[idx].turnoTarde++;
      } else {
        acumuladores[idx].turnoNoche++;
      }
      acumuladores[idx].total++;
    }

    return acumuladores;
  });

  // NUEVO: Disponibilidad y Estado del Inventario de Equipos (Opción 3)
  readonly estadoInventario = computed<EstadoInventarioEquipos>(() => {
    const backend = this._metricasBackend();
    if (backend && backend.inventarioEquipos) {
      return backend.inventarioEquipos;
    }

    const total = this._totalEquipos();
    const prestamo = this._equiposEnPrestamo();
    const mant = this._equiposEnMantenimiento();
    const reserva = this._equiposEnReserva();
    const enServicio = Math.max(0, total - prestamo - mant - reserva);

    return {
      total,
      enServicio,
      enPrestamo: prestamo,
      enMantenimiento: mant,
      disponiblesReserva: reserva,
    };
  });

  refrescarDatos(): void {
    // 1. Consultar métricas y analítica calculada en el backend según el periodo
    const periodo = this.periodoSeleccionado();
    const url = `${API_ENDPOINTS.indicadores.dashboard}?periodo=${periodo}`;
    this.http.get<any>(url).subscribe({
      next: (dashboard) => {
        this._metricasBackend.set(dashboard);
        this.cargandoMetricas.set(false);
        if (dashboard?.inventarioEquipos) {
          const inv = dashboard.inventarioEquipos;
          this._totalEquipos.set(inv.total);
          this._equiposEnServicio.set(inv.enServicio);
          this._equiposEnPrestamo.set(inv.enPrestamo);
          this._equiposEnMantenimiento.set(inv.enMantenimiento);
          this._equiposEnReserva.set(inv.disponiblesReserva);
        }
        this.ultimaActualizacion.set(new Date());
      },
      error: () => {
        this.cargandoMetricas.set(false);
      }
    });

    // 2. Consultar tickets exclusivos para la consola en vivo del Panel de Control
    // El backend se encarga de filtrar estrictamente los tickets activos de hoy y ordenarlos por urgencia hospitalaria
    this.ticketsService.listarPanelControl().subscribe({
      next: (ticketsDevueltos: any[]) => {
        const mapeados: TicketResumen[] = (ticketsDevueltos || []).map((t: any) => {
          const areaNombre = t.area?.nombre ?? t.areaNombre ?? (typeof t.area === 'string' ? t.area : 'General');
          const ahoraMs = Date.now();
          const finMs = t.fechaLimiteResolucion ? new Date(t.fechaLimiteResolucion).getTime() : ahoraMs + 3600000;
          const iniMs = t.fechaCreacion ? new Date(t.fechaCreacion).getTime() : ahoraMs;
          const restanteMinutos = Math.max(0, Math.round((finMs - ahoraMs) / 60000));
          const consumidoPct = Math.min(100, Math.max(0, Math.round(((ahoraMs - iniMs) / Math.max(1, finMs - iniMs)) * 100)));

          return {
            id: String(t.id),
            codigo: t.codigo,
            tipo: t.tipo,
            titulo: t.titulo,
            areaClinica: areaNombre,
            prioridad: t.prioridad,
            estado: t.estado,
            nivelActual: t.nivelSoporte === 'N2' ? 'N2' : 'N1',
            responsable: t.asignadoA ? { id: String(t.asignadoA.id), nombre: t.asignadoA.nombre } : undefined,
            slaResolucion: {
              fechaInicio: t.fechaCreacion,
              fechaVencimiento: t.fechaLimiteResolucion || t.fechaCreacion,
              estado: t.estadoSla || EstadoSLA.A_TIEMPO,
              porcentajeConsumido: consumidoPct,
              tiempoRestanteMinutos: restanteMinutos,
            },
            fechaCreacion: t.fechaCreacion,
            esCriticoStat: t.prioridad === PrioridadTicket.P1,
            activoAfectado: t.activoAfectado || (t.elementoConfiguracion ? {
              nombre: t.elementoConfiguracion.nombre,
              ip: t.elementoConfiguracion.ip || t.ipOrigen,
            } : (t.ipOrigen ? { nombre: 'Estación de Trabajo', ip: t.ipOrigen } : undefined)),
          };
        });
        this._tickets.set(mapeados);
        this.detectarNuevosTickets(mapeados);
        this.ultimaActualizacion.set(new Date());
      },
      error: () => {
        this.ultimaActualizacion.set(new Date());
      },
    });
  }

  cargarDatosInventario(): void {
    // Redirige al cálculo centralizado del backend
    this.refrescarDatos();
  }

  agregarTicket(nuevoTicket: TicketResumen): void {
    this._tickets.update(lista => [nuevoTicket, ...lista]);
    this.refrescarDatos();
  }

  private detectarNuevosTickets(tickets: TicketResumen[]): void {
    if (!this.cargaInicialTicketsCompletada) {
      for (const t of tickets) {
        this.idsTicketsConocidos.add(t.id);
      }
      this.cargaInicialTicketsCompletada = true;
      return;
    }

    let hayNuevo = false;
    for (const t of tickets) {
      if (!this.idsTicketsConocidos.has(t.id)) {
        this.idsTicketsConocidos.add(t.id);
        hayNuevo = true;
      }
    }

    if (hayNuevo) {
      this.alertaSonora?.reproducirNotificacion();
    }
  }
}
