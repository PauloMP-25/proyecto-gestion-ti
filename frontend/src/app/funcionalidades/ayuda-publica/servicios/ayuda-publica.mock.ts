import { Injectable, inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { map } from 'rxjs/operators';
import { ArticuloConocimiento } from '../../../compartido/modelos/articulo-conocimiento.model';
import { ConocimientoApi } from '../../../compartido/servicios/conocimiento/conocimiento.api';
import { AyudaPublicaApi, FiltrosAyudaPublica } from './ayuda-publica.api';

@Injectable()
export class AyudaPublicaMock extends AyudaPublicaApi {
  private readonly conocimientoApi = inject(ConocimientoApi);

  listar(filtros?: FiltrosAyudaPublica): Observable<ArticuloConocimiento[]> {
    return this.conocimientoApi.listar({
      texto: filtros?.texto,
      categoriaId: filtros?.categoriaId ?? undefined,
      soloPublicos: true,
    });
  }

  destacadas(limite = 6): Observable<ArticuloConocimiento[]> {
    return this.conocimientoApi
      .listar({ soloPublicos: true })
      .pipe(map((lista) => lista.slice(0, limite)));
  }

  obtenerPorId(id: number): Observable<ArticuloConocimiento> {
    return this.conocimientoApi.obtenerPorId(id).pipe(
      map((art) => {
        if (!art.esPublico) {
          throw new Error('Guía no disponible en el portal público');
        }
        return art;
      }),
    );
  }

  urlDescargaAdjunto(idAdjunto: number): string {
    return `/api/publico/guias/adjuntos/${idAdjunto}/descargar`;
  }
}
