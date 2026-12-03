import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { ActivoResumen } from '../../../compartido/modelos/activo-resumen.model';
import {
  ArticuloResumen,
  ArticuloDetalle,
  mapearArticuloResumen,
  mapearArticuloDetalle,
} from '../../../compartido/modelos/articulo-conocimiento.model';
import { ConocimientoApi } from '../../../compartido/servicios/conocimiento/conocimiento.api';
import { ConsultaRapidaApi } from './consulta-rapida.api';

@Injectable()
export class ConsultaRapidaHttp extends ConsultaRapidaApi {
  private readonly http = inject(HttpClient);
  private readonly conocimientoApi = inject(ConocimientoApi);
  private readonly baseEquipos = `${environment.apiUrl}/prestamos/equipos-disponibles`;

  buscarActivos(texto: string): Observable<ActivoResumen[]> {
    const filtro = (texto || '').trim().toLowerCase();
    return this.http.get<any[]>(this.baseEquipos).pipe(
      map((lista) =>
        (lista || [])
          .map((eq): ActivoResumen => ({
            id: Number(eq.idCi ?? eq.id ?? 0),
            nombre: eq.nombre || eq.codigoInventario || `Equipo ${eq.idCi}`,
            hostname: eq.codigoInventario || eq.nombre || `EQ-${eq.idCi}`,
            ip: eq.ipVigente || eq.marcaModelo || eq.tipoCi || 'Sin IP',
            areaNombre: eq.areaNombre || eq.nombre || 'Hospital HSMSI',
            areaId: Number(eq.idArea ?? 0),
            tipo: eq.tipoCi || 'EQUIPO',
            estado: eq.estado || 'ACTIVO',
            fallasUltimos90Dias: 0,
            enPrestamo: false,
          }))
          .filter((a) => {
            if (!filtro) return true;
            return (
              (a.hostname || '').toLowerCase().includes(filtro) ||
              (a.areaNombre || '').toLowerCase().includes(filtro) ||
              (a.ip || '').toLowerCase().includes(filtro) ||
              (a.tipo || '').toLowerCase().includes(filtro)
            );
          })
      )
    );
  }

  buscarArticulos(texto: string, categoriaId?: number): Observable<ArticuloResumen[]> {
    return this.conocimientoApi.listar({ texto, categoriaId }).pipe(
      map((articulos) => articulos.map((a) => mapearArticuloResumen(a)))
    );
  }

  obtenerArticulo(id: number): Observable<ArticuloDetalle> {
    return this.conocimientoApi.obtenerPorId(id).pipe(
      map((art) => mapearArticuloDetalle(art))
    );
  }

  sugerirArticulos(categoriaId: number): Observable<ArticuloResumen[]> {
    return this.conocimientoApi.listar({ categoriaId }).pipe(
      map((articulos) => articulos.slice(0, 3).map((a) => mapearArticuloResumen(a)))
    );
  }
}

