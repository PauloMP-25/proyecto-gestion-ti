import { AdjuntoGuia, ArticuloConocimiento, NivelDificultad } from './articulo-conocimiento.model';

export interface PasoGuiaDto {
  orden?: number;
  descripcion?: string;
  advertencia?: string | null;
}

export interface ArticuloConocimientoDto {
  id?: number;
  idError?: number;
  titulo?: string;
  asunto?: string;
  resumen?: string;
  descripcionProblema?: string;
  sintoma?: string | null;
  causaRaiz?: string | null;
  contenidoHtml?: string;
  solucionTrabajo?: string;
  categoria?: string;
  categoriaId?: number;
  categoriaNombre?: string;
  ambito?: 'PUBLICO_ASISTENCIAL' | 'INTERNO_TECNICO' | string;
  nivelDificultad?: NivelDificultad;
  minutosEstimados?: number;
  requiereTecnico?: boolean;
  autorNombre?: string;
  autorId?: number | null;
  puedeEditar?: boolean;
  palabrasClave?: string[] | string;
  equiposCompatibles?: string[] | string;
  precauciones?: string[];
  pasos?: (string | PasoGuiaDto)[];
  publicado?: boolean;
  esPublico?: boolean;
  conteoUtil?: number;
  fechaCreacion?: string;
  fechaActualizacion?: string;
  fechaActualizacionIso?: string;
  urlVideo?: string | null;
  adjuntos?: AdjuntoGuia[];
}

const CATEGORIAS_POR_CLAVE: Record<string, { id: number; nombre: string }> = {
  SISTEMA_CLINICO: { id: 1, nombre: 'Sistema clínico (HIS)' },
  IMPRESORAS_TERMICAS: { id: 2, nombre: 'Impresoras de etiquetas y térmicas' },
  REDES: { id: 3, nombre: 'Redes y conectividad' },
  HARDWARE: { id: 4, nombre: 'Hardware y periféricos' },
  SOFTWARE_ASISTENCIAL: { id: 5, nombre: 'Software asistencial' },
};

export function mapearArticuloConocimiento(dto: ArticuloConocimientoDto): ArticuloConocimiento {
  const id = dto.id ?? dto.idError ?? 0;
  const titulo = dto.titulo || dto.asunto || 'Guía de Soporte';
  const resumen = dto.resumen || dto.descripcionProblema || 'Instrucciones técnicas de autoatención';
  const contenidoHtml = dto.contenidoHtml || dto.solucionTrabajo || '';

  // Resolver categoría desde id o clave enum
  const catEnum = dto.categoria ? CATEGORIAS_POR_CLAVE[dto.categoria] : undefined;
  const categoriaId = dto.categoriaId ?? catEnum?.id ?? 1;
  const categoriaNombre = dto.categoriaNombre ?? catEnum?.nombre ?? 'General';

  // Parsear palabras clave si vienen como CSV string o array
  let palabrasClave: string[] = [];
  if (Array.isArray(dto.palabrasClave)) {
    palabrasClave = dto.palabrasClave;
  } else if (typeof dto.palabrasClave === 'string' && dto.palabrasClave.trim()) {
    palabrasClave = dto.palabrasClave.split(',').map((p) => p.trim());
  }

  // Parsear equipos compatibles
  let equiposCompatibles: string[] = [];
  if (Array.isArray(dto.equiposCompatibles)) {
    equiposCompatibles = dto.equiposCompatibles;
  } else if (typeof dto.equiposCompatibles === 'string' && dto.equiposCompatibles.trim()) {
    equiposCompatibles = dto.equiposCompatibles.split(',').map((e) => e.trim());
  }

  // Usar pasos estructurados si el backend los provee; sino derivar del HTML
  let pasos: string[] = [];
  if (Array.isArray(dto.pasos) && dto.pasos.length > 0) {
    pasos = dto.pasos
      .map((p) => (typeof p === 'string' ? p.trim() : (p.descripcion ?? '').trim()))
      .filter((p) => p.length > 0);
  }
  if (pasos.length === 0) {
    const lineas = contenidoHtml
      .replace(/<[^>]*>/g, '\n')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    pasos = lineas.length > 1 ? lineas : [contenidoHtml || 'Siga los pasos indicados.'];
  }

  const esPublico =
    dto.ambito !== undefined
      ? dto.ambito === 'PUBLICO_ASISTENCIAL'
      : (dto.esPublico ?? dto.publicado ?? true);

  return {
    id,
    titulo,
    resumen,
    contenidoHtml,
    categoriaId,
    categoriaNombre,
    palabrasClave,
    equiposCompatibles,
    esPublico,
    conteoUtil: dto.conteoUtil ?? 0,
    fechaActualizacion:
      dto.fechaActualizacionIso ??
      dto.fechaActualizacion ??
      dto.fechaCreacion ??
      new Date().toISOString(),
    sintoma: dto.sintoma || resumen,
    causaRaiz: dto.causaRaiz ?? null,
    solucionTemporal: limpiarHtmlTextoPlano(contenidoHtml),
    pasos,
    precauciones: Array.isArray(dto.precauciones) ? dto.precauciones : [],
    nivelDificultad: dto.nivelDificultad ?? 'BASICO',
    minutosEstimados: dto.minutosEstimados ?? 5,
    requiereTecnico: dto.requiereTecnico ?? false,
    autorNombre: dto.autorNombre ?? 'Equipo de soporte',
    autorId: dto.autorId ?? null,
    puedeEditar: dto.puedeEditar ?? false,
    urlVideo: dto.urlVideo ?? null,
    adjuntos: Array.isArray(dto.adjuntos) ? dto.adjuntos : [],
  };
}

import { ArticuloResumen, ArticuloDetalle } from './articulo-conocimiento.model';

export function mapearArticuloResumen(art: ArticuloConocimiento): ArticuloResumen {
  return {
    id: art.id,
    titulo: art.titulo,
    categoriaId: art.categoriaId,
    categoriaNombre: art.categoriaNombre,
    sintoma: art.sintoma || art.resumen,
  };
}

function limpiarHtmlTextoPlano(html: string): string {
  if (!html) return '';
  return html
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/(p|div|li|br|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function mapearArticuloDetalle(art: ArticuloConocimiento): ArticuloDetalle {
  return {
    id: art.id,
    titulo: art.titulo,
    categoriaId: art.categoriaId,
    categoriaNombre: art.categoriaNombre,
    sintoma: art.sintoma || art.resumen,
    causaRaiz: art.causaRaiz ?? null,
    solucionTemporal: limpiarHtmlTextoPlano(art.solucionTemporal || art.contenidoHtml),
    pasos: art.pasos && art.pasos.length > 0 ? art.pasos : [art.resumen],
    precauciones: art.precauciones ?? [],
    urlVideo: art.urlVideo ?? null,
    adjuntos: art.adjuntos ?? [],
  };
}

