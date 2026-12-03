import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../nucleo/auth/auth.service';
import { Pagina } from '../../../compartido/modelos/pagina.model';
import { Prioridad } from '../../../compartido/modelos/prioridad.enum';
import { EstadoTicket } from '../../../compartido/modelos/estado-ticket.enum';
import { NivelSoporte } from '../../../compartido/modelos/nivel-soporte.enum';
import {
  ResolverTicketPayload,
  EscalarTicketPayload,
} from '../../../compartido/modelos/dialogos-acciones.model';
import {
  TicketTurno,
  ResumenTurno,
  ConsultaTurno,
  TomarTicketPayload,
} from '../modelos/ticket-turno.model';
import {
  TicketTurnoDto,
  ResumenTurnoDto,
  TomarTicketPayloadDto,
  ResolverTicketPayloadDto,
  EscalarTicketPayloadDto,
} from '../modelos/dtos';
import { TurnoApi } from './turno.api';

@Injectable()
export class TurnoHttp extends TurnoApi {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = `${environment.apiUrl}/tickets`;

  private usuarioActualId(): number | null {
    const id = this.auth.usuarioActual()?.id;
    return id != null ? Number(id) : null;
  }

  resumen(): Observable<ResumenTurno> {
    return this.http.get<ResumenTurnoDto>(`${this.base}/turno/resumen`).pipe(
      map(dto => ({
        asignados: dto.asignados,
        porVencer: dto.porVencer,
        vencidos: dto.vencidos,
        resueltosHoy: dto.resueltosHoy,
        hayP1SinTomar: dto.hayP1SinTomar,
        ahoraServidorIso: dto.ahoraServidorIso || new Date().toISOString(),
      }))
    );
  }

  listar(c: ConsultaTurno): Observable<Pagina<TicketTurno>> {
    let params = new HttpParams()
      .set('pagina', c.pagina.toString())
      .set('tamano', c.tamano.toString());

    if (c.vista === 'POR_TOMAR') {
      params = params.set('asignadoA', 'sinAsignar').set('estado', EstadoTicket.NUEVO);
    } else if (c.vista === 'EN_ATENCION') {
      params = params.set('asignadoA', 'me').set('estados', `${EstadoTicket.ASIGNADO},${EstadoTicket.EN_PROCESO},${EstadoTicket.REABIERTO}`);
    } else if (c.vista === 'HISTORIAL') {
      params = params.set('asignadoA', 'me').set('estados', `${EstadoTicket.RESUELTO},${EstadoTicket.CERRADO},${EstadoTicket.ESCALADO}`);
    }

    if (c.soloP1P2) {
      params = params.set('prioridades', `${Prioridad.P1_CRITICA},${Prioridad.P2_ALTA}`);
    }

    if (c.texto && c.texto.trim()) {
      params = params.set('texto', c.texto.trim());
    }

    return this.http.get<{ contenido: TicketTurnoDto[]; totalElementos: number; totalPaginas: number; pagina: number; tamano: number }>(
      this.base,
      { params }
    ).pipe(
      map(res => ({
        contenido: res.contenido.map(dto => mapearTicketTurno(dto, this.usuarioActualId())),
        totalElementos: res.totalElementos,
        totalPaginas: res.totalPaginas,
        pagina: res.pagina,
        tamano: res.tamano,
      }))
    );
  }

  obtener(id: number): Observable<TicketTurno> {
    return this.http.get<TicketTurnoDto>(`${this.base}/${id}`).pipe(
      map(dto => mapearTicketTurno(dto, this.usuarioActualId()))
    );
  }

  tomar(id: number, p: TomarTicketPayload): Observable<TicketTurno> {
    const payload: TomarTicketPayloadDto = { iniciarAtencion: p.iniciarAtencion };
    return this.http.put<TicketTurnoDto>(`${this.base}/${id}/tomar`, payload).pipe(
      map(dto => mapearTicketTurno(dto, this.usuarioActualId()))
    );
  }

  iniciarAtencion(id: number): Observable<TicketTurno> {
    return this.http.put<TicketTurnoDto>(`${this.base}/${id}/iniciar-atencion`, {}).pipe(
      map(dto => mapearTicketTurno(dto, this.usuarioActualId()))
    );
  }

  resolver(id: number, p: ResolverTicketPayload): Observable<TicketTurno> {
    const payload: ResolverTicketPayloadDto = {
      diagnostico: p.diagnostico,
      accionRealizada: p.accionRealizada,
      insumosUtilizados: p.insumosUtilizados,
      tipoSolucion: p.tipoSolucion,
      articuloConocimientoId: p.articuloConocimientoId,
    };
    return this.http.post<TicketTurnoDto>(`${this.base}/${id}/solucion`, payload).pipe(
      map(dto => mapearTicketTurno(dto, this.usuarioActualId()))
    );
  }

  escalar(id: number, p: EscalarTicketPayload): Observable<TicketTurno> {
    const payload: EscalarTicketPayloadDto = {
      motivo: p.motivo,
      detallesTecnicos: p.detallesTecnicos,
      categoriaN2Id: p.categoriaN2Id,
    };
    return this.http.put<TicketTurnoDto>(`${this.base}/${id}/escalar`, payload).pipe(
      map(dto => mapearTicketTurno(dto, this.usuarioActualId()))
    );
  }
}

/**
 * Función pura de mapeo DTO -> TicketTurno
 */
export function normalizarEstadoTurno(raw: unknown): EstadoTicket {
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

export function normalizarPrioridad(raw: unknown): Prioridad {
  const v = String(raw ?? '').toUpperCase();
  if (v === 'P1' || v === 'P1_CRITICA' || v === 'CRITICA') return Prioridad.P1_CRITICA;
  if (v === 'P2' || v === 'P2_ALTA' || v === 'ALTA') return Prioridad.P2_ALTA;
  if (v === 'P3' || v === 'P3_MEDIA' || v === 'MEDIA') return Prioridad.P3_MEDIA;
  if (v === 'P4' || v === 'P4_BAJA' || v === 'BAJA') return Prioridad.P4_BAJA;
  return Prioridad.P3_MEDIA;
}

export function mapearTicketTurno(dto: TicketTurnoDto, usuarioActualId: number | null = null): TicketTurno {
  const raw = dto as any;
  const fechaCreacionIso = dto.fechaCreacionIso || (raw.fechaCreacion ? String(raw.fechaCreacion).split('.')[0] : '');
  const limiteRespuestaIso =
    dto.slaVista?.limiteRespuestaIso ||
    (raw.fechaLimiteRespuesta ? String(raw.fechaLimiteRespuesta).split('.')[0] : fechaCreacionIso);
  const limiteResolucionIso =
    dto.slaVista?.limiteResolucionIso ||
    (raw.fechaLimiteResolucion ? String(raw.fechaLimiteResolucion).split('.')[0] : fechaCreacionIso);
  const respuestaRealIso = raw.fechaRespuestaReal ? String(raw.fechaRespuestaReal).split('.')[0] : null;
  const estadoNormalizado = normalizarEstadoTurno(dto.estado);

  const asignadoA = dto.asignadoA
    ? {
        id: Number(dto.asignadoA.id),
        nombre: dto.asignadoA.nombre,
      }
    : raw.tecnicoId != null || raw.tecnicoNombre
    ? {
        id: Number(raw.tecnicoId ?? 0),
        nombre: String(raw.tecnicoNombre ?? 'Técnico'),
      }
    : null;

  const esMio =
    dto.esMio !== undefined
      ? !!dto.esMio
      : asignadoA != null && usuarioActualId != null && Number(asignadoA.id) === Number(usuarioActualId);

  const historialRaw: any[] | undefined = Array.isArray(raw.historial) ? raw.historial : undefined;
  const historial = historialRaw?.map((h: any) => ({
    fecha: h.fechaAccion ? String(h.fechaAccion).split('.')[0] : (h.fecha ? String(h.fecha).split('.')[0] : ''),
    usuario: h.usuario?.nombreVisible ?? (typeof h.usuario === 'string' ? h.usuario : 'Personal HSMSI'),
    accion: h.accion ? String(h.accion).toUpperCase().trim() : null,
    ipOrigen: h.ipOrigen ?? null,
    estadoAnterior: h.estadoAnterior ? normalizarEstadoTurno(h.estadoAnterior) : null,
    estadoNuevo: h.estadoNuevo ? normalizarEstadoTurno(h.estadoNuevo) : null,
    comentario: h.detalle ?? h.comentario ?? '',
  }));

  return {
    id: Number(dto.id ?? raw.idTicket),
    codigo: dto.codigo || `TCK-${String(dto.id ?? raw.idTicket ?? 0).padStart(5, '0')}`,
    titulo: dto.titulo || raw.asunto || 'Sin asunto',
    descripcion: dto.descripcion || '',
    prioridad: normalizarPrioridad(dto.prioridad),
    estado: estadoNormalizado,
    nivelSoporte: (dto.nivelSoporte as NivelSoporte) || NivelSoporte.N1,
    categoriaId: Number(dto.categoriaId ?? raw.categoria?.id ?? 1),
    categoriaNombre: dto.categoriaNombre || raw.categoria?.nombre || 'Sistemas e Infraestructura TI',
    areaNombre: dto.areaNombre || raw.area || 'Área General',
    solicitanteNombre: dto.solicitanteNombre || 'Personal Hospitalario',
    anexo: dto.anexo || raw.anexoContacto || null,
    equipo: dto.equipo
      ? {
          id: dto.equipo.id,
          hostname: dto.equipo.hostname,
          ip: dto.equipo.ip,
          areaId: dto.equipo.areaId,
          area: dto.equipo.area,
          tipo: dto.equipo.tipo as any,
        }
      : raw.ciNombre
      ? {
          id: Number(raw.ciId ?? 1),
          hostname: String(raw.ciNombre),
          ip: raw.ipOrigen ?? null,
          areaId: 0,
          area: dto.areaNombre || raw.area || '',
          tipo: 'COMPUTADORA' as any,
        }
      : null,
    asignadoA,
    esMio,
    reabierto: !!dto.reabierto,
    fechaCreacionIso,
    sla: {
      inicioIso: dto.slaVista?.inicioIso || fechaCreacionIso,
      limiteRespuestaIso,
      limiteResolucionIso,
      fase: dto.slaVista?.fase || (estadoNormalizado === EstadoTicket.EN_PROCESO ? 'RESOLUCION' : 'RESPUESTA'),
      respuestaRealIso,
      estadoServidor: (raw.estadoSla as any) || ('A_TIEMPO' as any),
      desfaseServidorMs: dto.ahoraServidorIso ? Date.parse(dto.ahoraServidorIso) - Date.now() : 0,
    },
    historial,
  };
}
