import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { PrioridadTicket } from '../../../compartido/modelos/prioridad.enum';
import { EstadoSla } from '../../../compartido/modelos/estado-sla.enum';
import {
  ReglaSlaConfiguracion,
  MetricasSlaGlobal,
  CumplimientoSlaPorArea,
  TicketMonitoreoSla,
  ConfiguracionKpiItem,
  AreaPrioridadItem,
} from '../modelos/sla.model';
import { API_ENDPOINTS } from '../../../nucleo/config/api-endpoints';

@Injectable({
  providedIn: 'root',
})
export class SlaService {
  private readonly http = inject(HttpClient);

  // Metas dinámicas de los 10 KPIs institucionales del Hospital Santa María del Socorro
  readonly metasKpis = signal<ConfiguracionKpiItem[]>([
    {
      codigo: 'KPI-01',
      titulo: 'Cumplimiento de Compromisos',
      metaValor: 90.0,
      unidad: '%',
      comparador: '≥',
      numeradorFormula: 'Total de tickets resueltos a tiempo',
      denominadorFormula: 'Total de tickets cerrados',
      multiplicadorFormula: '× 100',
      esFraccion: true,
      formula: '(Total de tickets resueltos a tiempo / Total de tickets cerrados) × 100',
      descripcion: 'Porcentaje de incidentes y solicitudes resueltos dentro de los plazos comprometidos.',
      orden: 1,
      activo: true,
    },
    {
      codigo: 'KPI-02',
      titulo: 'Tiempo Promedio de Respuesta (TPR)',
      metaValor: 20.0,
      unidad: 'min',
      comparador: '≤',
      numeradorFormula: '∑ (Hora Asignación − Hora Registro)',
      denominadorFormula: 'Total de tickets atendidos',
      multiplicadorFormula: null,
      esFraccion: true,
      formula: '∑ (Hora Asignación − Hora Registro) / Total tickets atendidos',
      descripcion: 'Agilidad con la que el equipo de soporte toma contacto y asigna un responsable.',
      orden: 2,
      activo: true,
    },
    {
      codigo: 'KPI-03',
      titulo: 'Tiempo Promedio de Resolución (MTTR)',
      metaValor: 180.0,
      unidad: 'min',
      comparador: '≤',
      numeradorFormula: '∑ (Hora Resolución − Hora Registro)',
      denominadorFormula: 'Total de tickets resueltos',
      multiplicadorFormula: null,
      esFraccion: true,
      formula: '∑ (Hora Resolución − Hora Registro) / Total tickets resueltos',
      descripcion: 'Duración total que demanda solucionar un incidente desde su reporte inicial.',
      orden: 3,
      activo: true,
    },
    {
      codigo: 'KPI-04',
      titulo: 'Resolución en Primer Contacto (FCR)',
      metaValor: 65.0,
      unidad: '%',
      comparador: '≥',
      numeradorFormula: 'Tickets resueltos por Practicante en 1.er contacto',
      denominadorFormula: 'Total de tickets atendidos en 1.er contacto',
      multiplicadorFormula: '× 100',
      esFraccion: true,
      formula: '(Tickets resueltos en 1.er contacto / Total atendidos) × 100',
      descripcion: 'Eficiencia de la primera atención para solucionar incidentes rutinarios sin escalarlos.',
      orden: 4,
      activo: true,
    },
    {
      codigo: 'KPI-05',
      titulo: 'Incidentes Recurrentes',
      metaValor: 10.0,
      unidad: 'casos',
      comparador: '≤',
      numeradorFormula: null,
      denominadorFormula: null,
      multiplicadorFormula: null,
      esFraccion: false,
      formula: 'Conteo total de tickets asociados a una misma guía del Centro de Soluciones',
      descripcion: 'Aparición repetitiva de fallas similares enfocadas en la Gestión de Problemas.',
      orden: 5,
      activo: true,
    },
    {
      codigo: 'KPI-06',
      titulo: 'Disponibilidad de Servicios Críticos',
      metaValor: 99.5,
      unidad: '%',
      comparador: '≥',
      numeradorFormula: 'Tiempo total del período − Tiempo de indisponibilidad',
      denominadorFormula: 'Tiempo total del período',
      multiplicadorFormula: '× 100',
      esFraccion: true,
      formula: '((Tiempo total − Tiempo indisponibilidad) / Tiempo total) × 100',
      descripcion: 'Porcentaje de tiempo operativo de los sistemas asistenciales clave y la red LAN 24/7.',
      orden: 6,
      activo: false,
    },
    {
      codigo: 'KPI-07',
      titulo: 'Satisfacción del Usuario',
      metaValor: 85.0,
      unidad: '%',
      comparador: '≥',
      numeradorFormula: 'Encuestas con calificación positiva',
      denominadorFormula: 'Total de encuestas respondidas',
      multiplicadorFormula: '× 100',
      esFraccion: true,
      formula: '(Encuestas con calificación positiva / Total encuestas respondidas) × 100',
      descripcion: 'Percepción del personal médico y asistencial sobre la calidad de la Mesa de Ayuda.',
      orden: 7,
      activo: false,
    },
    {
      codigo: 'KPI-08',
      titulo: 'Solicitudes Activas en Cola',
      metaValor: 30.0,
      unidad: 'casos',
      comparador: '≤',
      numeradorFormula: null,
      denominadorFormula: null,
      multiplicadorFormula: null,
      esFraccion: false,
      formula: 'Total tickets en estado NUEVO, ASIGNADO y EN PROCESO',
      descripcion: 'Volumen de solicitudes e incidentes activos pendientes de atención técnica.',
      orden: 8,
      activo: true,
    },
    {
      codigo: 'KPI-09',
      titulo: 'Tasa de Escalamiento a Administrador',
      metaValor: 15.0,
      unidad: '%',
      comparador: '≤',
      numeradorFormula: 'Tickets escalados al Administrador',
      denominadorFormula: 'Total tickets atendidos en Mesa de Ayuda',
      multiplicadorFormula: '× 100',
      esFraccion: true,
      formula: '(Total tickets escalados al Administrador / Total atendidos) × 100',
      descripcion: 'Porcentaje de solicitudes e incidentes que requirieron intervención directa del Administrador.',
      orden: 9,
      activo: true,
    },
    {
      codigo: 'KPI-10',
      titulo: 'Tiempo Medio Entre Fallas (MTBF)',
      metaValor: 720.0,
      unidad: 'hrs',
      comparador: '≥',
      numeradorFormula: 'Horas de operatividad asistencial normal',
      denominadorFormula: 'Total incidentes de infraestructura crítica',
      multiplicadorFormula: null,
      esFraccion: true,
      formula: 'Horas de operación asistencial / Total fallas de infraestructura',
      descripcion: 'Tiempo promedio de operación continua sin caídas en estaciones clínicas, impresoras y enlaces de red.',
      orden: 10,
      activo: true,
    },
  ]);

  // Reglas vigentes de tiempos pactadas según matriz hospitalaria
  readonly reglasSla = signal<ReglaSlaConfiguracion[]>([
    {
      prioridad: PrioridadTicket.P1,
      nombre: 'Crítica (STAT)',
      tiempoRespuestaMin: 15,
      tiempoResolucionMin: 60,
      colorClase: 'p1-critica',
      aplicaHorarioLaboral: false,
      notificarJefaturaMin: 20,
      descripcionHospitalaria: 'Soporte vital inmediato: Fallas en Shock Trauma, UCI, Servidor HIS o Tomógrafo.',
    },
    {
      prioridad: PrioridadTicket.P2,
      nombre: 'Alta',
      tiempoRespuestaMin: 30,
      tiempoResolucionMin: 120,
      colorClase: 'p2-alta',
      aplicaHorarioLaboral: false,
      notificarJefaturaMin: 45,
      descripcionHospitalaria: 'Afectación a todo un servicio asistencial: Farmacia central, Triaje o Admisión.',
    },
    {
      prioridad: PrioridadTicket.P3,
      nombre: 'Media',
      tiempoRespuestaMin: 60,
      tiempoResolucionMin: 480,
      colorClase: 'p3-media',
      aplicaHorarioLaboral: true,
      notificarJefaturaMin: 120,
      descripcionHospitalaria: 'Degradación parcial en consultorios externos o terminales de enfermería.',
    },
    {
      prioridad: PrioridadTicket.P4,
      nombre: 'Baja',
      tiempoRespuestaMin: 120,
      tiempoResolucionMin: 1440,
      colorClase: 'p4-baja',
      aplicaHorarioLaboral: true,
      notificarJefaturaMin: 360,
      descripcionHospitalaria: 'Solicitud administrativa o estación no asistencial.',
    },
  ]);

  // Métricas globales hospitalarias calculadas por el backend
  readonly cargandoMetricas = signal<boolean>(true);
  readonly metricasGlobales = signal<MetricasSlaGlobal>({
    porcentajeCumplimientoGlobal: 0,
    totalTicketsEvaluados: 0,
    ticketsCumplidos: 0,
    ticketsEnAlerta: 0,
    ticketsIncumplidos: 0,
    tiempoPromedioRespuestaMin: 0,
    tiempoPromedioResolucionMin: 0,
  });

  // Cumplimiento desagregado por áreas asistenciales desde la base de datos
  readonly cumplimientoPorArea = signal<CumplimientoSlaPorArea[]>([]);

  // Tickets activos bajo monitoreo en tiempo real sincronizados desde la API
  readonly ticketsBajoMonitoreo = signal<TicketMonitoreoSla[]>([]);

  readonly areasPrioridad = signal<AreaPrioridadItem[]>([]);
  readonly cargandoAreas = signal<boolean>(false);

  constructor() {
    this.cargarConfiguracionApi();
    this.cargarMetasKpiApi();
    this.cargarReglasPersistidas();
    this.refrescarMetricasOperativas();
  }

  // Evalúa el estado SLA conforme a la regla de negocio institucional:
  // - A_TIEMPO: tiempo restante > 20% del total
  // - ALERTA: tiempo restante <= 20% del total
  // - INCUMPLIDO: tiempo restante <= 0
  evaluarEstadoSla(minutosRestantes: number, minutosTotales: number): EstadoSla {
    if (minutosRestantes <= 0) {
      return EstadoSla.INCUMPLIDO;
    }
    const porcentajeRestante = (minutosRestantes / minutosTotales) * 100;
    if (porcentajeRestante <= 20) {
      return EstadoSla.ALERTA;
    }
    return EstadoSla.A_TIEMPO;
  }

  cargarConfiguracionApi(): void {
    this.http.get<ReglaSlaConfiguracion[]>(API_ENDPOINTS.sla.configuracion).subscribe({
      next: (remotas) => {
        if (Array.isArray(remotas) && remotas.length > 0) {
          this.reglasSla.set(remotas);
        }
      },
      error: () => {
        this.cargarReglasPersistidas();
      },
    });
  }

  cargarMetasKpiApi(): void {
    this.http.get<ConfiguracionKpiItem[]>(API_ENDPOINTS.kpis.configuracion).subscribe({
      next: (metas) => {
        if (Array.isArray(metas) && metas.length > 0) {
          this.metasKpis.set(metas);
        }
      },
      error: () => {
        // Fallback resiliente
      },
    });
  }

  refrescarMetricasOperativas(): void {
    this.cargandoMetricas.set(true);
    // 1. Consultar Dashboard analítico del Backend
    this.http.get<any>(`${API_ENDPOINTS.indicadores.dashboard}?periodo=hoy`).subscribe({
      next: (d) => {
        if (d) {
          const abiertos = Number(d.ticketsAbiertos || 0);
          const resueltos = Number(d.ticketsResueltos || 0);
          const total = abiertos + resueltos;
          const cumplimiento = d.cumplimientoSlaPorcentaje != null ? Number(d.cumplimientoSlaPorcentaje) : 100;
          const tpr = d.tiempoPromedioRespuestaMinutos != null ? Number(d.tiempoPromedioRespuestaMinutos) : 0;
          const mttr = d.tiempoPromedioResolucionMinutos != null ? Number(d.tiempoPromedioResolucionMinutos) : 0;
          const cumplidosGlobal = Math.round((cumplimiento / 100) * total);
          const incumplidosGlobal = Math.max(0, total - cumplidosGlobal);

          this.metricasGlobales.set({
            porcentajeCumplimientoGlobal: Math.round(cumplimiento * 10) / 10,
            totalTicketsEvaluados: total,
            ticketsCumplidos: cumplidosGlobal,
            ticketsEnAlerta: this.metricasGlobales().ticketsEnAlerta,
            ticketsIncumplidos: incumplidosGlobal,
            tiempoPromedioRespuestaMin: Math.round(tpr),
            tiempoPromedioResolucionMin: Math.round(mttr),
          });

          if (Array.isArray(d.incidentesPorArea) && this.ticketsBajoMonitoreo().length === 0) {
            const pctRef = Math.round(cumplimiento * 10) / 10;
            const estadoRef =
              pctRef >= 90 ? EstadoSla.A_TIEMPO : pctRef >= 80 ? EstadoSla.ALERTA : EstadoSla.INCUMPLIDO;
            const areas: CumplimientoSlaPorArea[] = d.incidentesPorArea.map((item: any, idx: number) => {
              const totArea = Number(item.valor || 0);
              const cumpArea = Math.round((pctRef / 100) * totArea);
              return {
                idArea: idx + 1,
                areaNombre: item.etiqueta,
                totalTickets: totArea,
                cumplidos: cumpArea,
                porcentajeCumplimiento: totArea > 0 ? Math.round((cumpArea / totArea) * 1000) / 10 : 100,
                estadoGeneral: estadoRef,
              };
            });
            this.cumplimientoPorArea.set(areas);
          }
        }
        this.cargandoMetricas.set(false);
      },
      error: () => {
        this.cargandoMetricas.set(false);
      },
    });

    // 2. Consultar tickets activos del panel de control
    this.http.get<any[]>(API_ENDPOINTS.ticketsPanelControl).subscribe({
      next: (ticketsDevueltos) => {
        if (Array.isArray(ticketsDevueltos)) {
          const mapeados: TicketMonitoreoSla[] = ticketsDevueltos.map((t: any) => {
            const ahoraMs = Date.now();
            const finMs = t.fechaLimiteResolucion ? new Date(t.fechaLimiteResolucion).getTime() : ahoraMs + 3600000;
            const iniMs = t.fechaCreacion ? new Date(t.fechaCreacion).getTime() : ahoraMs;
            const totalMin = Math.max(1, Math.round((finMs - iniMs) / 60000));
            const restantesMin = Math.max(0, Math.round((finMs - ahoraMs) / 60000));
            const consumidosMin = Math.min(totalMin, Math.max(0, Math.round((ahoraMs - iniMs) / 60000)));
            const consumidoPct = Math.min(100, Math.max(0, Math.round((consumidosMin / totalMin) * 100)));

            const estadoSla = this.evaluarEstadoSla(restantesMin, totalMin);

            return {
              id: t.id,
              codigo: t.codigo,
              titulo: t.titulo,
              areaClinica: t.area?.nombre ?? t.areaNombre ?? 'General',
              prioridad: t.prioridad,
              estadoSla,
              tiempoTotalMinutos: totalMin,
              minutosConsumidos: consumidosMin,
              minutosRestantes: restantesMin,
              porcentajeConsumido: consumidoPct,
              fechaCreacion: t.fechaCreacion,
              fechaLimiteResolucion: t.fechaLimiteResolucion || t.fechaCreacion,
              tecnicoAsignado: t.asignadoA ? t.asignadoA.nombre : 'Sin Asignar',
            };
          });

          this.ticketsBajoMonitoreo.set(mapeados);

          // Recalcular cumplimiento real por área y tickets en alerta con fuente coherente
          if (mapeados.length > 0) {
            const enAlerta = mapeados.filter((t) => t.estadoSla === EstadoSla.ALERTA).length;
            this.metricasGlobales.update((m) => ({ ...m, ticketsEnAlerta: enAlerta }));

            const mapaAreas = new Map<string, { total: number; cumplidos: number }>();
            for (const tk of mapeados) {
              const actual = mapaAreas.get(tk.areaClinica) ?? { total: 0, cumplidos: 0 };
              actual.total += 1;
              if (tk.estadoSla !== EstadoSla.INCUMPLIDO) {
                actual.cumplidos += 1;
              }
              mapaAreas.set(tk.areaClinica, actual);
            }
            const areasCalculadas: CumplimientoSlaPorArea[] = Array.from(mapaAreas.entries()).map(
              ([areaNombre, datos], idx) => {
                const pct = datos.total > 0 ? Math.round((datos.cumplidos / datos.total) * 1000) / 10 : 100;
                const estadoGeneral =
                  pct >= 90 ? EstadoSla.A_TIEMPO : pct >= 80 ? EstadoSla.ALERTA : EstadoSla.INCUMPLIDO;
                return {
                  idArea: idx + 1,
                  areaNombre,
                  totalTickets: datos.total,
                  cumplidos: datos.cumplidos,
                  porcentajeCumplimiento: pct,
                  estadoGeneral,
                };
              }
            );
            this.cumplimientoPorArea.set(areasCalculadas);
          }
        }
      },
      error: () => {},
    });
  }

  actualizarReglasSla(nuevasReglas: ReglaSlaConfiguracion[]): void {
    this.reglasSla.set(nuevasReglas);
    try {
      localStorage.setItem('hsmsi_reglas_sla', JSON.stringify(nuevasReglas));
    } catch {
      // Ignorar fallo de storage
    }

    this.http.put<ReglaSlaConfiguracion[]>(API_ENDPOINTS.sla.configuracion, nuevasReglas).subscribe({
      next: () => { },
      error: () => { },
    });
  }

  actualizarMetasKpi(nuevasMetas: ConfiguracionKpiItem[]): void {
    this.metasKpis.set(nuevasMetas);
    try {
      localStorage.setItem('hsmsi_metas_kpi', JSON.stringify(nuevasMetas));
    } catch {
      // Ignorar fallo de storage
    }

    this.http.put<ConfiguracionKpiItem[]>(API_ENDPOINTS.kpis.configuracion, nuevasMetas).subscribe({
      next: () => { },
      error: () => { },
    });
  }

  cargarAreas(): void {
    this.cargandoAreas.set(true);
    this.http.get<any[]>(API_ENDPOINTS.admin.areas).subscribe({
      next: (areas) => {
        const mapeadas: AreaPrioridadItem[] = (areas || []).map((a) => ({
          id: a.id,
          nombre: a.nombre,
          piso: a.piso,
          anexo: a.anexo,
          activo: a.activo !== false,
          prioridadDefecto: a.prioridadDefecto || 'P3',
        }));
        this.areasPrioridad.set(mapeadas);
        this.cargandoAreas.set(false);
      },
      error: () => {
        this.cargandoAreas.set(false);
      },
    });
  }

  actualizarPrioridadArea(idArea: number, prioridad: string): Observable<any> {
    return this.http.patch(`${API_ENDPOINTS.admin.areas}/${idArea}/prioridad`, { prioridad }).pipe(
      tap(() => {
        this.areasPrioridad.update((areas) =>
          areas.map((a) => (a.id === idArea ? { ...a, prioridadDefecto: prioridad } : a))
        );
      })
    );
  }

  private cargarReglasPersistidas(): void {
    try {
      const guardadas = localStorage.getItem('hsmsi_reglas_sla');
      if (guardadas) {
        const parseadas = JSON.parse(guardadas) as ReglaSlaConfiguracion[];
        if (Array.isArray(parseadas) && parseadas.length > 0) {
          this.reglasSla.set(parseadas);
        }
      }
    } catch {
      // Usar valores de fallback
    }
  }
}
