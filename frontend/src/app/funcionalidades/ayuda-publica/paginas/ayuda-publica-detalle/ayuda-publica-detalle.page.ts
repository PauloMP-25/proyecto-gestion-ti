import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ArticuloConocimiento } from '../../../../compartido/modelos/articulo-conocimiento.model';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { rutaInicioPorRol } from '../../../../nucleo/auth/ruta-inicio';
import { AyudaPublicaApi } from '../../servicios/ayuda-publica.api';

@Component({
  selector: 'app-ayuda-publica-detalle-page',
  standalone: true,
  imports: [RouterLink, IconoComponent],
  templateUrl: './ayuda-publica-detalle.page.html',
  styleUrl: './ayuda-publica-detalle.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AyudaPublicaDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly ayudaApi = inject(AyudaPublicaApi);
  private readonly authService = inject(AuthService);

  readonly cargando = signal(true);
  readonly articulo = signal<ArticuloConocimiento | null>(null);
  readonly noEncontrado = signal(false);

  readonly usuarioActual = this.authService.usuarioActual;
  readonly rutaPanel = computed(() => {
    const u = this.usuarioActual();
    return u ? rutaInicioPorRol(u.rol) : '/login';
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('articuloId');
    const id = idParam ? Number.parseInt(idParam, 10) : Number.NaN;

    if (Number.isNaN(id)) {
      this.cargando.set(false);
      this.noEncontrado.set(true);
      return;
    }

    this.ayudaApi.obtenerPorId(id).subscribe({
      next: (guia) => {
        this.articulo.set(guia);
        this.cargando.set(false);
      },
      error: () => {
        this.articulo.set(null);
        this.noEncontrado.set(true);
        this.cargando.set(false);
      },
    });
  }
}
