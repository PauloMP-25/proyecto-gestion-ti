export type NivelDificultad = 'BASICO' | 'INTERMEDIO' | 'AVANZADO';

export interface AdjuntoGuia {
  id: number;
  nombreOriginal: string;
  tipoMime: string;
  tamanoBytes: number;
  fechaSubida?: string;
}

export interface ArticuloConocimiento {
  id: number;
  titulo: string;
  resumen: string;
  contenidoHtml: string;
  categoriaId: number;
  categoriaNombre: string;
  palabrasClave: string[];
  equiposCompatibles: string[];
  esPublico: boolean;
  conteoUtil: number;
  fechaActualizacion: string;
  sintoma?: string;
  causaRaiz?: string | null;
  solucionTemporal?: string;
  pasos?: string[];
  precauciones?: string[];
  nivelDificultad?: NivelDificultad;
  minutosEstimados?: number;
  requiereTecnico?: boolean;
  autorNombre?: string;
  autorId?: number | null;
  puedeEditar?: boolean;
  urlVideo?: string | null;
  adjuntos?: AdjuntoGuia[];
}

export interface ArticuloResumen {
  id: number;
  titulo: string;
  categoriaId: number;
  categoriaNombre: string;
  sintoma: string;
  resumen?: string;
  conteoUtil?: number;
  fechaActualizacion?: string;
}

export interface ArticuloDetalle extends ArticuloResumen {
  causaRaiz: string | null;
  solucionTemporal: string;
  pasos: string[];
  precauciones?: string[];
  contenidoHtml?: string;
  palabrasClave?: string[];
  equiposCompatibles?: string[];
  esPublico?: boolean;
  urlVideo?: string | null;
  adjuntos?: AdjuntoGuia[];
}

export {
  mapearArticuloResumen,
  mapearArticuloDetalle,
  mapearArticuloConocimiento,
} from './articulo-conocimiento.mapper';

