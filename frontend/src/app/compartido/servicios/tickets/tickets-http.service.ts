import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { API_ENDPOINTS } from '../../../nucleo/config/api-endpoints';
import { RolUsuario } from '../../../nucleo/modelos/rol.enum';
import { NivelSoporte } from '../../modelos/nivel-soporte.enum';
import { Area, Categoria, CrearTicketDto, Tecnico } from '../../modelos/ticket.dto';
import { Ticket, TicketResumen } from '../../modelos/ticket.model';
import { TicketFiltros, Paginacion } from '../../modelos/ticket-filtros.model';
import { Pagina } from '../../modelos/pagina.model';
import { TicketMapper } from '../../modelos/ticket.mapper';
import { AccionEstado, TicketsService } from './tickets.service';

@Injectable()
export class TicketsHttpService extends TicketsService {
  private http = inject(HttpClient);
  private mapper = inject(TicketMapper);

  crear(dto: CrearTicketDto): Observable<Ticket> {
    return this.http.post(API_ENDPOINTS.tickets, dto).pipe(map(r => this.mapper.detalle(r)));
  }

  listar(f: TicketFiltros, p: Paginacion): Observable<Pagina<TicketResumen>> {
    let params = new HttpParams()
      .set('pagina', p.pagina)
      .set('tamano', p.tamano)
      .set('orden', 'fechaCreacion,desc');
    if (f.estado) params = params.set('estado', f.estado);
    if (f.prioridad) params = params.set('prioridad', f.prioridad);
    if (f.idArea !== '' && f.idArea != null) params = params.set('idArea', f.idArea);
    if (f.texto?.trim()) params = params.set('texto', f.texto.trim());
    return this.http.get(API_ENDPOINTS.tickets, { params }).pipe(
      map(r => this.mapper.pagina(r, item => this.mapper.resumen(item)))
    );
  }

  listarPanelControl(): Observable<TicketResumen[]> {
    return this.http.get<any[]>(API_ENDPOINTS.ticketsPanelControl).pipe(
      map(lista => (lista || []).map(item => this.mapper.resumen(item)))
    );
  }

  misTickets(p: Paginacion): Observable<Pagina<TicketResumen>> {
    const params = new HttpParams().set('pagina', p.pagina).set('tamano', p.tamano).set('orden', 'fechaCreacion,desc');
    return this.http.get(API_ENDPOINTS.misTickets, { params }).pipe(
      map(r => this.mapper.pagina(r, item => this.mapper.resumen(item)))
    );
  }

  obtener(id: number): Observable<Ticket> {
    return this.http.get(`${API_ENDPOINTS.tickets}/${id}`).pipe(map(r => this.mapper.detalle(r)));
  }

  private tecnicosCache$?: Observable<Tecnico[]>;
  private categoriasCache$?: Observable<Categoria[]>;
  private areasCache$?: Observable<Area[]>;

  limpiarCacheCatalogos(): void {
    this.tecnicosCache$ = undefined;
    this.categoriasCache$ = undefined;
    this.areasCache$ = undefined;
  }

  tecnicos(): Observable<Tecnico[]> {
    if (!this.tecnicosCache$) {
      this.tecnicosCache$ = this.http.get<any[]>(API_ENDPOINTS.tecnicos).pipe(
        map((lista) =>
          (lista || [])
            .map((u) => {
              const id = Number(u.id ?? u.idUsuario ?? 0);
              const nombreCompuesto = [u.nombres, u.apellidos].filter(Boolean).join(' ').trim();
              const nombreCompleto =
                (u.nombreCompleto || u.nombreVisible || nombreCompuesto || u.correo || 'Técnico').trim();
              const rolStr = String(u.rol ?? '').toUpperCase();
              const rol = rolStr === 'ADMINISTRADOR' ? RolUsuario.ADMINISTRADOR : RolUsuario.PRACTICANTE;
              const nivelSoporte =
                u.nivelSoporte === 'N2' || rol === RolUsuario.ADMINISTRADOR ? NivelSoporte.N2 : NivelSoporte.N1;
              return {
                id,
                nombreCompleto,
                rol,
                nivelSoporte,
                ticketsAbiertos: Number(u.ticketsAbiertos ?? u.cargaActual ?? 0),
              };
            })
            .filter((t) => Number.isFinite(t.id) && t.id > 0)
        ),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.tecnicosCache$;
  }

  categorias(): Observable<Categoria[]> {
    if (!this.categoriasCache$) {
      this.categoriasCache$ = this.http.get<any[]>(API_ENDPOINTS.categorias).pipe(
        map((lista) =>
          lista.map((c) => ({
            id: c.id ?? c.idCategoria,
            nombre: c.nombre,
            idPadre: c.idPadre ?? c.idCategoriaPadre ?? null,
          }))
        ),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.categoriasCache$;
  }

  areas(): Observable<Area[]> {
    if (!this.areasCache$) {
      this.areasCache$ = this.http.get<any[]>(API_ENDPOINTS.areas).pipe(
        map((lista) =>
          lista.map((a) => ({
            id: a.id ?? a.idArea,
            nombre: a.nombre,
          }))
        ),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.areasCache$;
  }

  asignar(id: number, idTecnico: number, comentario?: string): Observable<Ticket> {
    return this.accion(id, 'asignar', { tecnicoId: idTecnico, idTecnico, comentario });
  }

  tomar(id: number): Observable<Ticket> {
    return this.accion(id, 'tomar', {});
  }

  cambiarEstado(id: number, accion: AccionEstado, texto?: string): Observable<Ticket> {
    const cuerpo = accion === 'reabrir' ? { motivo: texto } : { comentario: texto };
    return this.accion(id, accion, cuerpo);
  }

  escalar(id: number, motivo: string): Observable<Ticket> {
    return this.accion(id, 'escalar', { motivo });
  }

  resolver(id: number, solucion: string): Observable<Ticket> {
    return this.accion(id, 'resolver', { solucion });
  }

  private accion(id: number, accion: string, cuerpo: object): Observable<Ticket> {
    return this.http.put(`${API_ENDPOINTS.tickets}/${id}/${accion}`, cuerpo).pipe(map(r => this.mapper.detalle(r)));
  }
}