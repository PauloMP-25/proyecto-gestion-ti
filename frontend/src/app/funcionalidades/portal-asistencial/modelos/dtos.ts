import { EstadoTicket } from '../../../compartido/modelos/estado-ticket.enum';
import { etapaDesdeEstado } from '../../../compartido/modelos/etapa-seguimiento.model';
import { Prioridad } from '../../../compartido/modelos/prioridad.enum';
import { ContextoEquipo } from '../../../compartido/modelos/contexto-equipo.model';
import {
  SolicitudResumen,
  SolicitudDetalle,
  HitoSeguimiento,
  CalificacionAtencion,
} from './solicitud.model';

export interface SolicitudDto {
  id: number;
  codigo: string;
  titulo: string;
  descripcion?: string;
  solucionAplicada?: string | null;
  historial?: Array<{ accion?: string; detalle?: string; fechaAccion?: string }>;
  categoria?: { id: number; nombre: string };
  categoriaNombre?: string;
  area?: { id: number; nombre: string };
  areaNombre?: string;
  estado: EstadoTicket | string;
  prioridad: Prioridad | string;
  fechaCreacion: string;
  fechaActualizacion?: string;
  fechaUltimaNovedad?: string;
  tecnicoAsignado?: { id: number; nombre: string } | null;
  tecnicoVisible?: string | null;
  fechaLimiteResolucion?: string | null;
  reabierto?: boolean;
  equipo?: ContextoEquipo | null;
  hitos?: Array<{
    id: number;
    etapa?: string;
    estado?: string;
    mensaje: string;
    fecha: string;
  }>;
  calificacion?: {
    puntuacion: number;
    comentario?: string | null;
    fecha: string;
  } | null;
}

function normalizarEstadoPortal(raw: unknown): EstadoTicket {
  const v = String(raw ?? '').toUpperCase().trim();
  if (v === 'ABIERTO' || v === 'NUEVO') return EstadoTicket.NUEVO;
  if (v === 'ASIGNADO') return EstadoTicket.ASIGNADO;
  if (v === 'EN_PROGRESO' || v === 'EN_PROCESO' || v === 'EN_ATENCION') return EstadoTicket.EN_PROCESO;
  if (v === 'ESCALADO') return EstadoTicket.ESCALADO;
  if (v === 'RESUELTO') return EstadoTicket.RESUELTO;
  if (v === 'CERRADO') return EstadoTicket.CERRADO;
  if (v === 'REABIERTO') return EstadoTicket.REABIERTO;
  return EstadoTicket.NUEVO;
}

function normalizarPrioridadPortal(raw: unknown): Prioridad {
  const v = String(raw ?? '').toUpperCase().trim();
  if (v === 'CRITICA' || v === 'P1' || v === 'P1_CRITICA') return Prioridad.P1_CRITICA;
  if (v === 'ALTA' || v === 'P2' || v === 'P2_ALTA') return Prioridad.P2_ALTA;
  if (v === 'MEDIA' || v === 'P3' || v === 'P3_MEDIA') return Prioridad.P3_MEDIA;
  if (v === 'BAJA' || v === 'P4' || v === 'P4_BAJA') return Prioridad.P4_BAJA;
  return Prioridad.P3_MEDIA;
}

export function mapearSolicitudResumen(dto: SolicitudDto): SolicitudResumen {
  const estadoEnum = normalizarEstadoPortal(dto.estado);
  const etapa = etapaDesdeEstado(estadoEnum);
  const prioridadEnum = normalizarPrioridadPortal(dto.prioridad);

  return {
    id: dto.id,
    codigo: dto.codigo,
    titulo: dto.titulo,
    categoriaNombre: dto.categoria?.nombre || dto.categoriaNombre || 'Soporte General',
    areaNombre: dto.area?.nombre || dto.areaNombre || 'Hospital Santa María del Socorro',
    etapa,
    urgencia: prioridadEnum,
    fechaCreacionIso: dto.fechaCreacion,
    fechaUltimaNovedadIso: dto.fechaUltimaNovedad || dto.fechaActualizacion || dto.fechaCreacion,
    requiereConfirmacion: etapa === 'RESUELTO',
    calificada: Boolean(dto.calificacion),
  };
}

export function mapearSolicitudDetalle(dto: SolicitudDto): SolicitudDetalle {
  const resumen = mapearSolicitudResumen(dto);

  const hitos: HitoSeguimiento[] = (dto.hitos || []).map((h, i) => {
    const estado = normalizarEstadoPortal(h.estado);
    return {
      id: h.id || i + 1,
      etapa: (h.etapa as any) || etapaDesdeEstado(estado),
      mensaje: h.mensaje,
      fechaIso: h.fecha,
    };
  });

  let solucionAplicada = dto.solucionAplicada?.trim() || null;
  if (!solucionAplicada && Array.isArray(dto.historial)) {
    const eventoRes = [...dto.historial]
      .reverse()
      .find((h) => String(h.accion ?? '').toUpperCase() === 'RESOLUCION');
    if (eventoRes?.detalle) {
      solucionAplicada = eventoRes.detalle.replace(/^Ticket resuelto\.\s*Detalle técnico:\s*/i, '').trim();
    }
  }

  let calificacion: CalificacionAtencion | null = null;
  if (dto.calificacion) {
    calificacion = {
      puntuacion: Math.min(5, Math.max(1, dto.calificacion.puntuacion)) as 1 | 2 | 3 | 4 | 5,
      comentario: dto.calificacion.comentario ?? null,
      fechaIso: dto.calificacion.fecha,
    };
  }

  return {
    ...resumen,
    descripcion: dto.descripcion || '',
    solucionAplicada,
    tecnicoVisible: dto.tecnicoVisible || (dto.tecnicoAsignado ? dto.tecnicoAsignado.nombre : null),
    tiempoEstimadoSolucionIso: dto.fechaLimiteResolucion ?? null,
    reabierta: Boolean(dto.reabierto),
    equipo: dto.equipo ?? null,
    hitos,
    calificacion,
  };
}
