import { Observable } from 'rxjs';
import { ArticuloConocimiento } from '../../../compartido/modelos/articulo-conocimiento.model';

export interface FiltrosAyudaPublica {
  texto?: string;
  categoriaId?: number | null;
}

export abstract class AyudaPublicaApi {
  abstract listar(filtros?: FiltrosAyudaPublica): Observable<ArticuloConocimiento[]>;
  abstract destacadas(limite?: number): Observable<ArticuloConocimiento[]>;
  abstract obtenerPorId(id: number): Observable<ArticuloConocimiento>;
  abstract urlDescargaAdjunto(idAdjunto: number): string;
}
