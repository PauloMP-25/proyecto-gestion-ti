import {
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, interval } from 'rxjs';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { LineaTiempoEtapasComponent } from '../../../../compartido/ui/organismos/linea-tiempo-etapas/linea-tiempo-etapas.component';
import { TarjetaConfirmacionSolucionComponent } from '../../componentes/tarjeta-confirmacion-solucion/tarjeta-confirmacion-solucion.component';
import { TarjetaCalificacionComponent } from '../../componentes/tarjeta-calificacion/tarjeta-calificacion.component';
import { PortalSolicitudesApi } from '../../servicios/portal-solicitudes.api';
import { SolicitudDetalle } from '../../modelos/solicitud.model';
import { ETAPAS_SEGUIMIENTO } from '../../../../compartido/modelos/etapa-seguimiento.model';
import { Prioridad } from '../../../../compartido/modelos/prioridad.enum';

@Component({
  selector: 'app-solicitud-detalle-page',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    IconoComponent,
    LineaTiempoEtapasComponent,
    TarjetaConfirmacionSolucionComponent,
    TarjetaCalificacionComponent,
  ],
  templateUrl: './solicitud-detalle.page.html',
  styleUrls: ['./solicitud-detalle.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SolicitudDetallePage implements OnInit {
  private route = inject(ActivatedRoute);
  private solicitudesApi = inject(PortalSolicitudesApi);
  private destroyRef = inject(DestroyRef);

  readonly cargando = signal(true);
  readonly solicitud = signal<SolicitudDetalle | null>(null);
  readonly noEncontrado = signal(false);
  readonly calificacionPospuesta = signal(false);

  ngOnInit(): void {
    const idParam = (this.route.snapshot.paramMap.get('id') || '').trim();
    if (!/^\d+$/.test(idParam)) {
      this.cargando.set(false);
      this.noEncontrado.set(true);
      return;
    }
    const id = Number(idParam);
    if (!Number.isSafeInteger(id) || id <= 0) {
      this.cargando.set(false);
      this.noEncontrado.set(true);
      return;
    }

    this.cargarSolicitud(id);

    // Refresco ligero automático al volver a la pestaña y cada 15s solo si está visible
    fromEvent(document, 'visibilitychange')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (document.visibilityState === 'visible') {
          this.refrescarSilencioso(id);
        }
      });

    interval(15000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (document.visibilityState === 'visible') {
          this.refrescarSilencioso(id);
        }
      });
  }

  private refrescarSilencioso(id: number): void {
    this.solicitudesApi.obtenerDetalle(id).subscribe({
      next: (data) => this.solicitud.set(data),
      error: () => {},
    });
  }

  cargarSolicitud(id: number): void {
    this.cargando.set(true);
    this.noEncontrado.set(false);

    this.solicitudesApi.obtenerDetalle(id).subscribe({
      next: (data) => {
        this.solicitud.set(data);
        this.cargando.set(false);
      },
      error: () => {
        this.solicitud.set(null);
        this.noEncontrado.set(true);
        this.cargando.set(false);
      },
    });
  }

  readonly cancelando = signal(false);
  readonly resolviendo = signal(false);

  marcarComoResuelto(): void {
    const s = this.solicitud();
    if (!s || this.resolviendo()) return;

    const seguro = confirm(
      '¿El personal técnico ya atendió y solucionó el inconveniente en su equipo o servicio?\n\nElija Aceptar para marcar el ticket como Resuelto y acceder a la breve encuesta de satisfacción.'
    );
    if (!seguro) return;

    this.resolviendo.set(true);
    this.solicitudesApi.marcarResuelto(s.id).subscribe({
      next: () => {
        this.resolviendo.set(false);
        this.solicitud.set({
          ...s,
          etapa: 'RESUELTO',
          requiereConfirmacion: true,
          hitos: [
            ...s.hitos,
            {
              id: s.hitos.length + 1,
              etapa: 'RESUELTO',
              mensaje: 'Atención presencial en sitio concluida y verificada con el personal asistencial.',
              fechaIso: new Date().toISOString(),
            },
          ],
        });
      },
      error: () => {
        this.resolviendo.set(false);
        alert('No se pudo actualizar el estado de la solicitud en este momento.');
      },
    });
  }

  confirmarCancelacion(): void {
    const s = this.solicitud();
    if (!s || this.cancelando()) return;

    const seguro = confirm(
      '¿Desea cancelar esta solicitud?\n\nElija Aceptar si el inconveniente ya se solucionó por sí solo o ya no requiere atención técnica.'
    );
    if (!seguro) return;

    this.cancelando.set(true);
    this.solicitudesApi.cancelar(s.id).subscribe({
      next: () => {
        this.cancelando.set(false);
        this.solicitud.set({
          ...s,
          etapa: 'CERRADO',
          hitos: [
            ...s.hitos,
            {
              id: s.hitos.length + 1,
              etapa: 'CERRADO',
              mensaje: 'El usuario canceló la solicitud porque el servicio se restableció automáticamente.',
              fechaIso: new Date().toISOString(),
            },
          ],
        });
      },
      error: () => {
        this.cancelando.set(false);
        alert('No se pudo cancelar la solicitud en este momento.');
      },
    });
  }

  onSolucionConfirmada(): void {
    const s = this.solicitud();
    if (s) {
      this.solicitud.set({
        ...s,
        etapa: 'CERRADO',
        requiereConfirmacion: false,
        hitos: [
          ...s.hitos,
          {
            id: s.hitos.length + 1,
            etapa: 'CERRADO',
            mensaje: 'Confirmó que el problema fue resuelto satisfactoriamente.',
            fechaIso: new Date().toISOString(),
          },
        ],
      });
    }
  }

  onSolicitudReabierta(motivo: string): void {
    const s = this.solicitud();
    if (s) {
      this.solicitud.set({
        ...s,
        etapa: 'EN_ATENCION',
        reabierta: true,
        requiereConfirmacion: false,
        hitos: [
          ...s.hitos,
          {
            id: s.hitos.length + 1,
            etapa: 'EN_ATENCION',
            mensaje: `Usted indicó que el problema continúa: ${motivo}`,
            fechaIso: new Date().toISOString(),
          },
        ],
      });
    }
  }

  onCalificacionEnviada(): void {
    const s = this.solicitud();
    if (s) {
      this.solicitud.set({
        ...s,
        etapa: 'CERRADO',
        calificada: true,
        requiereConfirmacion: false,
        hitos: [
          ...s.hitos,
          {
            id: s.hitos.length + 1,
            etapa: 'CERRADO',
            mensaje: 'Atención calificada y solicitud cerrada formalmente con conformidad del usuario.',
            fechaIso: new Date().toISOString(),
          },
        ],
      });
    }
  }

  onCalificacionPospuesta(): void {
    this.calificacionPospuesta.set(true);
    this.onSolucionConfirmada();
  }

  esTiempoExcedido(isoFecha: string | null): boolean {
    if (!isoFecha) return false;
    const tiempo = new Date(isoFecha).getTime();
    return tiempo < Date.now();
  }

  formatearFechaHora(isoFecha: string): string {
    const d = new Date(isoFecha);
    return d.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  obtenerTextoUrgencia(urgencia: Prioridad): string {
    switch (urgencia) {
      case Prioridad.P1_CRITICA:
      case Prioridad.P1:
        return 'Urgencia Inmediata';
      case Prioridad.P2_ALTA:
      case Prioridad.P2:
        return 'Atención Prioritaria';
      case Prioridad.P3_MEDIA:
      case Prioridad.P3:
        return 'Atención Normal';
      default:
        return 'Sin Urgencia';
    }
  }

  obtenerClaseUrgencia(urgencia: Prioridad): string {
    switch (urgencia) {
      case Prioridad.P1_CRITICA:
      case Prioridad.P1:
        return 'solicitud-detalle__badge--critica';
      case Prioridad.P2_ALTA:
      case Prioridad.P2:
        return 'solicitud-detalle__badge--alta';
      case Prioridad.P3_MEDIA:
      case Prioridad.P3:
        return 'solicitud-detalle__badge--media';
      default:
        return 'solicitud-detalle__badge--baja';
    }
  }
}
