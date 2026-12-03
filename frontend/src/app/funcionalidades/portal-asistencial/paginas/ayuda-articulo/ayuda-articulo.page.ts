import {
  Component,
  OnInit,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { ConocimientoApi } from '../../../../compartido/servicios/conocimiento/conocimiento.api';
import {
  AdjuntoGuia,
  ArticuloConocimiento,
} from '../../../../compartido/modelos/articulo-conocimiento.model';
import {
  convertirAUrlEmbedSeguro,
  formatearTamanoArchivo,
} from '../../../../compartido/utilidades/video-embed.util';

@Component({
  selector: 'app-ayuda-articulo-page',
  standalone: true,
  imports: [CommonModule, RouterModule, IconoComponent],
  templateUrl: './ayuda-articulo.page.html',
  styleUrls: ['./ayuda-articulo.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AyudaArticuloPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly conocimientoApi = inject(ConocimientoApi);
  private readonly sanitizer = inject(DomSanitizer);

  readonly cargando = signal(true);
  readonly articulo = signal<ArticuloConocimiento | null>(null);
  readonly noEncontrado = signal(false);
  readonly resueltoPorGuia = signal(false);
  readonly formatearTamano = formatearTamanoArchivo;

  readonly videoEmbedSeguro = computed<SafeResourceUrl | null>(() => {
    const embed = convertirAUrlEmbedSeguro(this.articulo()?.urlVideo);
    return embed ? this.sanitizer.bypassSecurityTrustResourceUrl(embed) : null;
  });

  descargarAdjunto(adjunto: AdjuntoGuia): void {
    this.conocimientoApi.descargarAdjunto(adjunto.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = adjunto.nombreOriginal;
        enlace.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
    });
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('articuloId');
    const id = idParam ? parseInt(idParam, 10) : NaN;

    if (isNaN(id)) {
      this.cargando.set(false);
      this.noEncontrado.set(true);
      return;
    }

    this.cargarArticulo(id);
  }

  private claveVoto(id: number): string {
    return `hsmsi_guia_voto_${id}`;
  }

  private yaVoto(id: number): boolean {
    try {
      return localStorage.getItem(this.claveVoto(id)) === '1';
    } catch {
      return false;
    }
  }

  private registrarVotoLocal(id: number): void {
    try {
      localStorage.setItem(this.claveVoto(id), '1');
    } catch {
      // Ignorar si storage no está disponible
    }
  }

  cargarArticulo(id: number): void {
    this.cargando.set(true);
    this.noEncontrado.set(false);
    this.resueltoPorGuia.set(this.yaVoto(id));

    this.conocimientoApi.obtenerPorId(id).subscribe({
      next: (data) => {
        this.articulo.set(data);
        this.cargando.set(false);
      },
      error: () => {
        this.articulo.set(null);
        this.noEncontrado.set(true);
        this.cargando.set(false);
      },
    });
  }

  marcarComoUtil(): void {
    const art = this.articulo();
    if (!art || this.resueltoPorGuia()) return;

    this.resueltoPorGuia.set(true);
    this.registrarVotoLocal(art.id);

    this.conocimientoApi.votarUtil(art.id, true).subscribe({
      next: (res: any) => {
        const nuevoConteo =
          res && typeof res.conteoUtil === 'number'
            ? res.conteoUtil
            : art.conteoUtil + 1;
        this.articulo.update((prev) =>
          prev ? { ...prev, conteoUtil: nuevoConteo } : null
        );
      },
      error: () => {
        // Mantener estado de confirmación sin inflar localmente en error
      },
    });
  }

  reportarProblema(): void {
    const art = this.articulo();
    if (art) {
      this.conocimientoApi.votarUtil(art.id, false).subscribe();
      this.router.navigate(['/solicitudes/nuevo'], {
        queryParams: {
          categoria: art.categoriaId,
          origen: 'ayuda',
          articulo: art.id,
        },
      });
    } else {
      this.router.navigate(['/solicitudes/nuevo']);
    }
  }
}

