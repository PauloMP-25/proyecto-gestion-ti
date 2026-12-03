import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';

@Component({
  selector: 'app-cambio-equipo-page',
  standalone: true,
  imports: [RouterLink, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main style="max-width: 960px; margin: 0 auto; padding: 1.5rem 1rem; display: flex; flex-direction: column; gap: 1.25rem;">
      <header style="display: flex; align-items: center; gap: 0.75rem;">
        <app-icono nombre="swap_horiz" tamano="lg" aria-hidden="true" />
        <div>
          <h1 style="margin: 0; font-size: 1.5rem; color: var(--color-text-main);">
            Solicitud de Cambio de Equipo
          </h1>
          <p style="margin: 0.25rem 0 0; color: var(--color-text-secondary); font-size: 0.925rem;">
            Módulo en prueba para solicitar el reemplazo de computadoras o impresoras averiadas en su área asistencial.
          </p>
        </div>
      </header>

      <section style="background: var(--color-surface-card); border: 1px solid var(--color-border-subtle); border-radius: 12px; padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
        <h2 style="margin: 0; font-size: 1.125rem; color: var(--color-text-main);">
          ¿Cuándo usar este módulo?
        </h2>
        <p style="margin: 0; color: var(--color-text-secondary); line-height: 1.6;">
          Cuando un equipo de su servicio (computadora, monitor o impresora) presenta una falla permanente o ya no opera correctamente,
          puede registrar aquí la solicitud formal de cambio para que la Oficina de Informática evalúe el reemplazo y lleve trazabilidad junto al trámite institucional.
        </p>

        <div style="display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.5rem;">
          <a routerLink="/solicitudes/nuevo" class="btn btn--primario" style="padding: 0.65rem 1.25rem; border-radius: 8px; text-decoration: none; display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 600;">
            <app-icono nombre="add_circle" tamano="sm" aria-hidden="true" />
            <span>Registrar solicitud de cambio</span>
          </a>
          <a routerLink="/portal/mis-solicitudes" class="btn btn--secundario" style="padding: 0.65rem 1.25rem; border-radius: 8px; text-decoration: none; display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 600; border: 1px solid var(--color-border-strong); color: var(--color-text-main);">
            <app-icono nombre="receipt_long" tamano="sm" aria-hidden="true" />
            <span>Ver mis solicitudes</span>
          </a>
        </div>
      </section>
    </main>
  `,
})
export class CambioEquipoPage {}
