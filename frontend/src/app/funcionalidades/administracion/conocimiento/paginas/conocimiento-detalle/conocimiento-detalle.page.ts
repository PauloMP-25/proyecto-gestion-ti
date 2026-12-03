import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PlantillaPaginaComponent } from '../../../../../compartido/ui/plantillas/plantilla-pagina/plantilla-pagina.component';
import { BotonComponent } from '../../../../../compartido/ui/atomos/boton/boton.component';
import { IconoComponent } from '../../../../../compartido/ui/atomos/icono/icono.component';
import { DialogoConfirmacionComponent } from '../../../../../compartido/ui/organismos/dialogo-confirmacion/dialogo-confirmacion.component';
import { DetalleGuiaComponent } from '../../componentes/detalle-guia/detalle-guia.component';
import {
  DialogoArticuloEditorComponent,
  GuardarArticuloPayload,
} from '../../componentes/dialogo-articulo-editor/dialogo-articulo-editor.component';
import { GuiasStore } from '../../estado/guias.store';
import { GuiaVista } from '../../modelos/guias.model';

@Component({
  selector: 'app-conocimiento-detalle-page',
  standalone: true,
  imports: [
    RouterLink,
    PlantillaPaginaComponent,
    BotonComponent,
    IconoComponent,
    DialogoConfirmacionComponent,
    DetalleGuiaComponent,
    DialogoArticuloEditorComponent,
  ],
  templateUrl: './conocimiento-detalle.page.html',
  styleUrl: './conocimiento-detalle.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConocimientoDetallePage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(GuiasStore);

  protected readonly editorAbierto = signal(false);
  protected readonly confirmarEliminarAbierto = signal(false);

  ngOnInit(): void {
    const idParam = Number(this.route.snapshot.paramMap.get('id'));
    if (!idParam || Number.isNaN(idParam)) {
      this.router.navigate(['/administracion/conocimiento']);
      return;
    }
    this.store.cargarPorId(idParam);
  }

  protected volver(): void {
    this.store.cerrarDetalle();
    this.router.navigate(['/administracion/conocimiento']);
  }

  protected abrirEditar(): void {
    this.editorAbierto.set(true);
  }

  protected cerrarEditor(): void {
    this.editorAbierto.set(false);
  }

  protected guardarArticulo(payload: GuardarArticuloPayload, guia: GuiaVista): void {
    const { archivosNuevos, adjuntosAEliminar, ...datosGuia } = payload;
    this.store.actualizar(guia.id, datosGuia, archivosNuevos, adjuntosAEliminar).subscribe({
      next: () => this.editorAbierto.set(false),
      error: () => undefined,
    });
  }

  protected solicitarEliminar(): void {
    this.confirmarEliminarAbierto.set(true);
  }

  protected cancelarEliminacion(): void {
    this.confirmarEliminarAbierto.set(false);
  }

  protected confirmarEliminacion(guia: GuiaVista): void {
    this.store.eliminar(guia.id).subscribe({
      next: () => {
        this.confirmarEliminarAbierto.set(false);
        this.router.navigate(['/administracion/conocimiento']);
      },
      error: () => this.confirmarEliminarAbierto.set(false),
    });
  }
}
