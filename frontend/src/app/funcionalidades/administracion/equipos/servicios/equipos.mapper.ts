import {
  DisponibilidadIp,
  EquipoFormulario,
  EquipoItem,
} from '../modelos/equipos.model';
import {
  DisponibilidadIpRespuestaDto,
  EquipoDetalleDto,
  EquipoResumenDto,
  EquipoSolicitudDto,
} from './equipos.dto';

export function aEquipoItem(
  dto: EquipoResumenDto | EquipoDetalleDto
): EquipoItem {
  const detalle = dto as EquipoDetalleDto;
  const rawEstado = (dto.estado || '').toUpperCase();
  const estadoNormalizado =
    rawEstado === 'ACTIVO' || rawEstado === 'EN_SERVICIO'
      ? 'EN_SERVICIO'
      : rawEstado === 'DADO_DE_BAJA' || rawEstado === 'DE_BAJA'
      ? 'DE_BAJA'
      : rawEstado === 'EN_MANTENIMIENTO'
      ? 'EN_MANTENIMIENTO'
      : dto.estado;
  const esActivo = dto.activo ?? (estadoNormalizado === 'EN_SERVICIO');

  return {
    id: dto.id,
    codigoInventario: dto.codigoInventario,
    tipo: dto.tipo,
    idArea: dto.idArea,
    nombreArea: dto.nombreArea,
    marcaModelo: dto.marcaModelo ?? null,
    referenciaUbicacion: dto.referenciaUbicacion ?? null,
    ipVigente: dto.ipVigente ?? null,
    estado: estadoNormalizado,
    activo: esActivo,
    hostname: detalle.hostname ?? (dto as any).hostname ?? null,
  };
}

export function aEquipoSolicitudDto(
  form: EquipoFormulario
): EquipoSolicitudDto {
  return {
    tipo: form.tipo,
    idArea: form.idArea,
    codigoInventario: form.codigoInventario.trim().toUpperCase(),
    marcaModelo: form.marcaModelo?.trim() || null,
    referenciaUbicacion: form.referenciaUbicacion?.trim() || null,
    ipEstatica: form.ipEstatica?.trim() || null,
    hostname: form.hostname?.trim() || null,
  };
}

export function aDisponibilidadIp(
  dto: DisponibilidadIpRespuestaDto
): DisponibilidadIp {
  return {
    disponible: dto.disponible,
    mensaje: dto.mensaje,
    equipoEnUso: dto.equipoEnUso ?? null,
    idEquipoEnUso: dto.idEquipoEnUso ?? null,
  };
}
