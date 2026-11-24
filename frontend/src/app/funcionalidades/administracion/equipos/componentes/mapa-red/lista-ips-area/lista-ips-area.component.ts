import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { AreaResumen } from '../../../../areas/modelos/areas.model';
import { EquipoItem } from '../../../modelos/equipos.model';
import { EtiquetaIpComponent } from '../../../../../../compartido/ui/atomos/etiqueta-ip/etiqueta-ip.component';

@Component({
  selector: 'app-lista-ips-area',
  standalone: true,
  imports: [EtiquetaIpComponent],
  templateUrl: './lista-ips-area.component.html',
  styleUrl: './lista-ips-area.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListaIpsAreaComponent {
  readonly equipos = input.required<readonly EquipoItem[] | EquipoItem[]>();
  readonly areaSeleccionadaId = input<number | null>(null);
  readonly areas = input<readonly AreaResumen[] | AreaResumen[]>([]);

  readonly alEditar = output<EquipoItem>();
  readonly alRegistrar = output<void>();

  // Paginación local de 15 registros
  readonly pagina = signal<number>(0);
  readonly tamano = 15;

  readonly areaNombre = computed(() => {
    const id = this.areaSeleccionadaId();
    if (id === null) return null;
    const a = this.areas().find((item) => item.id === id);
    return a ? a.nombre : null;
  });

  readonly equiposFiltrados = computed(() => {
    const idArea = this.areaSeleccionadaId();
    const todos = this.equipos();
    if (idArea === null) return todos;
    return todos.filter((eq) => eq.idArea === idArea);
  });

  readonly totalPaginas = computed(() =>
    Math.ceil(this.equiposFiltrados().length / this.tamano) || 1
  );

  readonly equiposPaginados = computed(() => {
    const inicio = this.pagina() * this.tamano;
    return this.equiposFiltrados().slice(inicio, inicio + this.tamano);
  });

  readonly equiposConIp = computed(() =>
    this.equiposFiltrados().filter((eq) => !!eq.ipVigente)
  );

  readonly equiposSinIp = computed(() =>
    this.equiposFiltrados().filter((eq) => !eq.ipVigente)
  );

  irAPagina(p: number): void {
    if (p >= 0 && p < this.totalPaginas()) {
      this.pagina.set(p);
    }
  }

  primerElemento(): number {
    if (this.equiposFiltrados().length === 0) return 0;
    return this.pagina() * this.tamano + 1;
  }

  ultimoElemento(): number {
    return Math.min((this.pagina() + 1) * this.tamano, this.equiposFiltrados().length);
  }
}
