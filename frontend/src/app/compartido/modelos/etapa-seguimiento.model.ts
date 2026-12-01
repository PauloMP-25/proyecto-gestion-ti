import { EstadoTicket } from './estado-ticket.enum';

export type EtapaSeguimiento = 'REGISTRADO' | 'EN_CAMINO' | 'EN_ATENCION' | 'RESUELTO' | 'CERRADO';
export const ETAPAS_SEGUIMIENTO: readonly EtapaSeguimiento[] = ['REGISTRADO', 'EN_CAMINO', 'EN_ATENCION', 'RESUELTO', 'CERRADO'];

/**
 * Proyecta los 7 estados técnicos internos del ciclo de vida a las 5 etapas
 * asistenciales entendibles por el personal del Hospital Santa María del Socorro.
 */
export function etapaDesdeEstado(e: EstadoTicket | string): EtapaSeguimiento {
  const est = String(e || '').toUpperCase().trim();
  switch (est) {
    case 'NUEVO':
    case 'ABIERTO':
      return 'REGISTRADO';
    case 'ASIGNADO':
      return 'EN_CAMINO';
    case 'EN_PROCESO':
    case 'EN_PROGRESO':
    case 'EN_ATENCION':
    case 'ESCALADO':
    case 'REABIERTO':
      return 'EN_ATENCION';
    case 'RESUELTO':
      return 'RESUELTO';
    case 'CERRADO':
      return 'CERRADO';
    default:
      return 'REGISTRADO';
  }
}
