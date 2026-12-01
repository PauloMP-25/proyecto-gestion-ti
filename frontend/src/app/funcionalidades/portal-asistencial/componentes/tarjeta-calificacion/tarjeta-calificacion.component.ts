import {
  Component,
  input,
  output,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { CalificacionEstrellasComponent } from '../../../../compartido/ui/moleculas/calificacion-estrellas/calificacion-estrellas.component';
import { PortalSolicitudesApi } from '../../servicios/portal-solicitudes.api';
import { CalificacionAtencion } from '../../modelos/solicitud.model';

@Component({
  selector: 'app-tarjeta-calificacion',
  standalone: true,
  imports: [FormsModule, IconoComponent, CalificacionEstrellasComponent],
  templateUrl: './tarjeta-calificacion.component.html',
  styleUrl: './tarjeta-calificacion.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TarjetaCalificacionComponent {
  readonly ticketId = input.required<number>();
  readonly calificacionEnviada = output<CalificacionAtencion>();
  readonly pospuesto = output<void>();

  private readonly solicitudesApi = inject(PortalSolicitudesApi);

  readonly puntuacion = signal<number>(0);
  readonly velocidad = signal<'Rápida y oportuna' | 'Aceptable' | 'Demoró más de lo esperado' | null>(null);
  readonly comentario = signal<string>('');
  readonly enviando = signal<boolean>(false);
  readonly enviadoExitoso = signal<boolean>(false);
  readonly errorMensaje = signal<string | null>(null);

  get puedeEnviar(): boolean {
    return this.puntuacion() >= 1 && this.puntuacion() <= 5 && !this.enviando();
  }

  onPuntuacionCambiada(valor: number): void {
    this.puntuacion.set(valor);
    this.errorMensaje.set(null);
  }

  seleccionarVelocidad(opcion: 'Rápida y oportuna' | 'Aceptable' | 'Demoró más de lo esperado'): void {
    this.velocidad.set(opcion);
  }

  enviar(): void {
    if (!this.puedeEnviar) return;
    this.enviando.set(true);
    this.errorMensaje.set(null);

    const valorPuntuacion = this.puntuacion() as 1 | 2 | 3 | 4 | 5;
    const comentarioLimpio = this.comentario().trim() || undefined;

    this.solicitudesApi
      .calificar(this.ticketId(), {
        puntuacion: valorPuntuacion,
        velocidadRespuesta: this.velocidad() ?? undefined,
        comentario: comentarioLimpio,
      })
      .subscribe({
        next: (res) => {
          this.enviando.set(false);
          this.enviadoExitoso.set(true);
          this.calificacionEnviada.emit(res);
        },
        error: () => {
          this.enviando.set(false);
          this.errorMensaje.set('No se pudo registrar su opinión en este momento. Por favor, reintente.');
        },
      });
  }

  posponer(): void {
    this.pospuesto.emit();
  }
}
