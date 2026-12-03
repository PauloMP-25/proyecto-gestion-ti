import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { rutaInicioPorRol } from '../../../../nucleo/auth/ruta-inicio';

@Component({
  selector: 'app-acceso-denegado',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './acceso-denegado.component.html',
  styleUrl: './acceso-denegado.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccesoDenegadoComponent {
  private readonly authService = inject(AuthService);

  readonly rutaPrincipal = computed(() => {
    const rol = this.authService.rolActual();
    return rol ? rutaInicioPorRol(rol) : '/login';
  });
}