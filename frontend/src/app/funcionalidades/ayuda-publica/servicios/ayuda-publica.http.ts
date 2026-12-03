import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { ArticuloConocimiento } from '../../../compartido/modelos/articulo-conocimiento.model';
import {
  ArticuloConocimientoDto,
  mapearArticuloConocimiento,
} from '../../../compartido/modelos/articulo-conocimiento.mapper';
import { AyudaPublicaApi, FiltrosAyudaPublica } from './ayuda-publica.api';

@Injectable()
export class AyudaPublicaHttp extends AyudaPublicaApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/publico/guias`;

  listar(filtros?: FiltrosAyudaPublica): Observable<ArticuloConocimiento[]> {
    let params = new HttpParams().set('tamano', '100');
    if (filtros?.texto && filtros.texto.trim()) {
      params = params.set('texto', filtros.texto.trim());
    }
    if (filtros?.categoriaId) {
      params = params.set('categoriaId', String(filtros.categoriaId));
    }
    return this.http
      .get<ArticuloConocimientoDto[] | { contenido: ArticuloConocimientoDto[] }>(this.base, {
        params,
      })
      .pipe(
        map((res) => {
          const lista = Array.isArray(res) ? res : res.contenido ?? [];
          return lista.map(mapearArticuloConocimiento);
        }),
      );
  }

  destacadas(limite = 6): Observable<ArticuloConocimiento[]> {
    const params = new HttpParams().set('limite', String(limite));
    return this.http
      .get<ArticuloConocimientoDto[]>(`${this.base}/destacadas`, { params })
      .pipe(map((lista) => (Array.isArray(lista) ? lista.map(mapearArticuloConocimiento) : [])));
  }

  obtenerPorId(id: number): Observable<ArticuloConocimiento> {
    return this.http
      .get<ArticuloConocimientoDto>(`${this.base}/${id}`)
      .pipe(map(mapearArticuloConocimiento));
  }

  urlDescargaAdjunto(idAdjunto: number): string {
    return `${this.base}/adjuntos/${idAdjunto}/descargar`;
  }
}
