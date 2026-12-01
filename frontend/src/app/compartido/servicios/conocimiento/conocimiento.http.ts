import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { AdjuntoGuia, ArticuloConocimiento } from '../../modelos/articulo-conocimiento.model';
import { ArticuloConocimientoDto, mapearArticuloConocimiento } from '../../modelos/articulo-conocimiento.mapper';
import { ConocimientoApi, FiltrosConocimiento } from './conocimiento.api';

@Injectable()
export class ConocimientoHttp extends ConocimientoApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/conocimiento`;

  listar(filtros?: FiltrosConocimiento): Observable<ArticuloConocimiento[]> {
    let params = new HttpParams().set('tamano', '100');
    if (filtros?.texto && filtros.texto.trim()) {
      params = params.set('texto', filtros.texto.trim());
    }
    if (filtros?.categoriaId) {
      params = params.set('categoriaId', filtros.categoriaId.toString());
    }
    if (filtros?.soloPublicos) {
      params = params.set('soloPublicas', 'true');
    }

    return this.http
      .get<ArticuloConocimientoDto[] | { contenido: ArticuloConocimientoDto[] }>(this.base, { params })
      .pipe(
        map((res) => {
          const lista = Array.isArray(res) ? res : res.contenido ?? [];
          return lista.map(mapearArticuloConocimiento);
        }),
      );
  }

  obtenerPorId(id: number): Observable<ArticuloConocimiento> {
    return this.http
      .get<ArticuloConocimientoDto>(`${this.base}/${id}`)
      .pipe(map(mapearArticuloConocimiento));
  }

  destacados(): Observable<ArticuloConocimiento[]> {
    return this.http
      .get<ArticuloConocimientoDto[] | { contenido: ArticuloConocimientoDto[] }>(`${this.base}/destacadas`)
      .pipe(
        map((res) => {
          const lista = Array.isArray(res) ? res : res.contenido ?? [];
          return lista.map(mapearArticuloConocimiento);
        }),
      );
  }

  votarUtil(id: number, esUtil: boolean): Observable<void> {
    return this.http.post<void>(`${this.base}/${id}/votar`, { util: esUtil });
  }

  crear(payload: Partial<ArticuloConocimiento>): Observable<ArticuloConocimiento> {
    return this.http
      .post<ArticuloConocimientoDto>(this.base, this.construirFormulario(payload))
      .pipe(map(mapearArticuloConocimiento));
  }

  actualizar(id: number, payload: Partial<ArticuloConocimiento>): Observable<ArticuloConocimiento> {
    return this.http
      .put<ArticuloConocimientoDto>(`${this.base}/${id}`, this.construirFormulario(payload))
      .pipe(map(mapearArticuloConocimiento));
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  subirAdjunto(idGuia: number, archivo: File): Observable<AdjuntoGuia> {
    const formData = new FormData();
    formData.append('archivo', archivo);
    return this.http.post<AdjuntoGuia>(`${this.base}/${idGuia}/adjuntos`, formData);
  }

  eliminarAdjunto(idGuia: number, idAdjunto: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${idGuia}/adjuntos/${idAdjunto}`);
  }

  descargarAdjunto(idAdjunto: number): Observable<Blob> {
    return this.http.get(`${this.base}/adjuntos/${idAdjunto}/descargar`, {
      responseType: 'blob',
    });
  }

  private construirFormulario(payload: Partial<ArticuloConocimiento>): Record<string, unknown> {
    const pasos = (payload.pasos ?? [])
      .map((p) => p.trim())
      .filter((p) => p.length > 0)
      .map((descripcion) => ({ descripcion, advertencia: null }));

    const resumen = (payload.resumen ?? payload.sintoma ?? '').trim();
    const contenidoHtml =
      (payload.contenidoHtml ?? payload.solucionTemporal ?? '').trim() ||
      (pasos.length > 0 ? `<ol>${pasos.map((p) => `<li>${p.descripcion}</li>`).join('')}</ol>` : resumen);

    return {
      titulo: (payload.titulo ?? '').trim(),
      resumen,
      sintoma: (payload.sintoma ?? resumen).trim() || null,
      causaRaiz: payload.causaRaiz?.trim() || null,
      contenidoHtml,
      categoriaId: payload.categoriaId ?? 5,
      ambito: (payload.esPublico ?? true) ? 'PUBLICO_ASISTENCIAL' : 'INTERNO_TECNICO',
      nivelDificultad: payload.nivelDificultad ?? 'BASICO',
      minutosEstimados: payload.minutosEstimados ?? 5,
      requiereTecnico: payload.requiereTecnico ?? false,
      palabrasClave: (payload.palabrasClave ?? []).map((p) => p.trim()).filter((p) => p.length > 0),
      equiposCompatibles: (payload.equiposCompatibles ?? []).map((e) => e.trim()).filter((e) => e.length > 0),
      precauciones: (payload.precauciones ?? []).map((p) => p.trim()).filter((p) => p.length > 0),
      pasos,
      urlVideo: payload.urlVideo?.trim() || null,
    };
  }
}
