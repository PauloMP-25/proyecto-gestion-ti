import { Injectable, inject } from '@angular/core';
import { LoggerService } from '../../nucleo/servicios/logger.service';
import { EstadoTicket } from './estado-ticket.enum';
import { EstadoSLA } from './estado-sla.enum';
import { PrioridadTicket } from './prioridad.enum';
import { NivelSoporte } from './nivel-soporte.enum';
import { Pagina } from './pagina.model';
import { Ticket, TicketResumen } from './ticket.model';

const ALIAS_ESTADO: Record<string, EstadoTicket> = {
  EN_ATENCION: EstadoTicket.EN_PROCESO,
  ABIERTO: EstadoTicket.NUEVO,
  EN_PROGRESO: EstadoTicket.EN_PROCESO,
};

const ALIAS_PRIORIDAD: Record<string, PrioridadTicket> = {
  P1_CRITICA: PrioridadTicket.P1,
  CRITICA: PrioridadTicket.P1,
  P2_ALTA: PrioridadTicket.P2,
  ALTA: PrioridadTicket.P2,
  P3_MEDIA: PrioridadTicket.P3,
  MEDIA: PrioridadTicket.P3,
  P4_BAJA: PrioridadTicket.P4,
  BAJA: PrioridadTicket.P4,
};

const ALIAS_SLA: Record<string, EstadoSLA> = {
  DENTRO_TIEMPO: EstadoSLA.A_TIEMPO,
  POR_VENCER: EstadoSLA.ALERTA,
  VENCIDO: EstadoSLA.INCUMPLIDO,
};

@Injectable({ providedIn: 'root' })
export class TicketMapper {
  private logger = inject(LoggerService);

  estado(raw: unknown): EstadoTicket {
    const valor = String(raw ?? '');
    if (valor in ALIAS_ESTADO) return ALIAS_ESTADO[valor];
    if (Object.values(EstadoTicket).includes(valor as EstadoTicket)) return valor as EstadoTicket;
    this.logger.warn(`Estado de ticket desconocido: "${valor}". Se usa NUEVO.`);
    return EstadoTicket.NUEVO;
  }

  prioridad(raw: unknown): PrioridadTicket {
    const valor = String(raw ?? '');
    if (valor in ALIAS_PRIORIDAD) return ALIAS_PRIORIDAD[valor];
    if (Object.values(PrioridadTicket).includes(valor as PrioridadTicket)) return valor as PrioridadTicket;
    if (valor in PrioridadTicket) return PrioridadTicket[valor as keyof typeof PrioridadTicket];
    this.logger.warn(`Prioridad desconocida: "${valor}". Se usa P4.`);
    return PrioridadTicket.P4;
  }

  estadoSla(raw: unknown): EstadoSLA {
    const valor = String(raw ?? '');
    if (valor in ALIAS_SLA) return ALIAS_SLA[valor];
    if (Object.values(EstadoSLA).includes(valor as EstadoSLA)) return valor as EstadoSLA;
    this.logger.warn(`Estado SLA desconocido: "${valor}". Se usa A_TIEMPO.`);
    return EstadoSLA.A_TIEMPO;
  }

  nivelSoporte(raw: unknown): NivelSoporte {
    const valor = String(raw ?? '');
    if (valor === NivelSoporte.N1 || valor === NivelSoporte.N2) return valor;
    this.logger.warn(`Nivel de soporte desconocido: "${valor}". Se usa N1.`);
    return NivelSoporte.N1;
  }

  private mapearReferencia(valor: any, nombreFallback: string, idFallback = 0): { id: number; nombre: string } {
    if (!valor) {
      return { id: idFallback, nombre: nombreFallback };
    }
    if (typeof valor === 'string') {
      return { id: idFallback, nombre: valor.trim() || nombreFallback };
    }
    if (typeof valor === 'object') {
      return {
        id: Number(valor.id ?? valor.idArea ?? valor.idUsuario ?? idFallback),
        nombre: String(valor.nombre ?? valor.nombreCompleto ?? nombreFallback).trim(),
      };
    }
    return { id: idFallback, nombre: nombreFallback };
  }

  resumen(raw: any): TicketResumen {
    const areaRef = this.mapearReferencia(raw.area ?? raw.areaNombre, 'Área General');
    const categoriaRef = this.mapearReferencia(
      raw.categoria ?? raw.categoriaNombre ?? raw.nombreCategoria ?? raw.ciNombre,
      'Soporte General'
    );
    const solicitanteRef = this.mapearReferencia(
      raw.solicitante ?? raw.solicitanteNombre ?? raw.usuarioReporta,
      'Personal Hospitalario'
    );
    const asignadoRef = raw.asignadoA
      ? this.mapearReferencia(raw.asignadoA, 'Técnico')
      : raw.tecnicoNombre
      ? { id: Number(raw.tecnicoId ?? 0), nombre: String(raw.tecnicoNombre) }
      : null;

    return {
      id: Number(raw.id ?? raw.idTicket),
      codigo: raw.codigo ?? `TCK-${String(raw.id ?? raw.idTicket).padStart(5, '0')}`,
      tipo: raw.tipo === 'SOLICITUD' ? 'SOLICITUD' : 'INCIDENTE',
      titulo: raw.titulo ?? raw.asunto ?? 'Sin asunto',
      prioridad: this.prioridad(raw.prioridad),
      estado: this.estado(raw.estado),
      estadoSla: this.estadoSla(raw.estadoSla),
      nivelSoporte: this.nivelSoporte(raw.nivelSoporte),
      area: areaRef,
      categoria: categoriaRef,
      solicitante: solicitanteRef,
      asignadoA: asignadoRef,
      fechaCreacion: raw.fechaCreacion ? String(raw.fechaCreacion).split('.')[0] : '',
      fechaLimiteResolucion: raw.fechaLimiteResolucion ? String(raw.fechaLimiteResolucion).split('.')[0] : null,
    };
  }

  detalle(raw: any): Ticket {
    const categoriaRef = this.mapearReferencia(
      raw.categoria ?? raw.categoriaNombre ?? raw.nombreCategoria ?? raw.ciNombre,
      'Sistemas e Infraestructura TI'
    );

    const impactoValor = raw.impacto ? String(raw.impacto).toUpperCase().trim() : 'MEDIO';
    const urgenciaValor = raw.urgencia ? String(raw.urgencia).toUpperCase().trim() : 'MEDIA';

    const fechaLimiteRespuesta = raw.fechaLimiteRespuesta ?? raw.slaVista?.limiteRespuestaIso ?? null;
    const anexo = raw.anexoContacto ?? raw.anexo ?? null;

    const equipoObj = raw.equipo ?? (raw.ciNombre ? {
      id: Number(raw.ciId ?? 1),
      hostname: String(raw.ciNombre),
      ip: raw.ipOrigen ?? null,
    } : null);

    return {
      ...this.resumen(raw),
      descripcion: raw.descripcion ?? '',
      categoria: categoriaRef,
      impacto: impactoValor as any,
      urgencia: urgenciaValor as any,
      anexoContacto: anexo,
      equipo: equipoObj,
      ipOrigen: raw.ipOrigen ?? null,
      fechaAsignacion: raw.fechaAsignacion ? String(raw.fechaAsignacion).split('.')[0] : null,
      fechaLimiteRespuesta: fechaLimiteRespuesta ? String(fechaLimiteRespuesta).split('.')[0] : null,
      fechaRespuestaReal: raw.fechaRespuestaReal ? String(raw.fechaRespuestaReal).split('.')[0] : null,
      fechaResolucionReal: raw.fechaResolucionReal ? String(raw.fechaResolucionReal).split('.')[0] : null,
      fechaCierre: raw.fechaCierre ? String(raw.fechaCierre).split('.')[0] : null,
      historial: (raw.historial ?? []).map((h: any) => {
        const accionNorm = h.accion ? String(h.accion).toUpperCase().trim() : null;
        let estadoNuevoMapeado: EstadoTicket | null = null;
        if (h.estadoNuevo != null && String(h.estadoNuevo).trim() !== '') {
          estadoNuevoMapeado = this.estado(h.estadoNuevo);
        } else if (accionNorm) {
          if (accionNorm === 'CREACION') estadoNuevoMapeado = EstadoTicket.NUEVO;
          else if (accionNorm === 'ASIGNACION' || accionNorm === 'TOMAR_TICKET' || accionNorm === 'INICIO_ATENCION') estadoNuevoMapeado = EstadoTicket.EN_PROCESO;
          else if (accionNorm === 'ESCALAMIENTO') estadoNuevoMapeado = EstadoTicket.ESCALADO;
          else if (accionNorm === 'RESOLUCION' || accionNorm === 'SOLUCION') estadoNuevoMapeado = EstadoTicket.RESUELTO;
          else if (accionNorm === 'CIERRE' || accionNorm === 'CALIFICACION') estadoNuevoMapeado = EstadoTicket.CERRADO;
          else if (accionNorm === 'REAPERTURA') estadoNuevoMapeado = EstadoTicket.REABIERTO;
        }
        return {
          fecha: h.fechaAccion ? String(h.fechaAccion).split('.')[0] : (h.fecha ? String(h.fecha).split('.')[0] : ''),
          usuario: h.usuario?.nombreVisible ?? (typeof h.usuario === 'string' ? h.usuario : 'Personal HSMSI'),
          accion: accionNorm,
          ipOrigen: h.ipOrigen ?? null,
          estadoAnterior: h.estadoAnterior == null || String(h.estadoAnterior).trim() === '' ? null : this.estado(h.estadoAnterior),
          estadoNuevo: estadoNuevoMapeado,
          comentario: h.detalle ?? h.comentario ?? '',
        };
      }),
      escalamientos: (raw.escalamientos ?? []).map((e: any) => ({
        fecha: e.fecha ? String(e.fecha).split('.')[0] : '',
        nivelOrigen: this.nivelSoporte(e.nivelOrigen),
        nivelDestino: this.nivelSoporte(e.nivelDestino),
        usuarioOrigen: e.usuarioOrigen,
        usuarioDestino: e.usuarioDestino ?? null,
        motivo: e.motivo,
        detallesTecnicos: e.detallesTecnicos ?? e.detalleTecnico ?? null,
      })),
      soluciones: raw.soluciones ?? [],
    };
  }

  pagina<T>(raw: any, mapearItem: (item: any) => T): Pagina<T> {
    return {
      contenido: (raw.contenido ?? []).map(mapearItem),
      pagina: raw.pagina ?? 0,
      tamano: raw.tamano ?? 10,
      totalElementos: raw.totalElementos ?? 0,
      totalPaginas: raw.totalPaginas ?? 0,
    };
  }
}