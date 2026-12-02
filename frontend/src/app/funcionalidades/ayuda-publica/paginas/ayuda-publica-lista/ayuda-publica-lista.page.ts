import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { ArticuloConocimiento } from '../../../../compartido/modelos/articulo-conocimiento.model';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { rutaInicioPorRol } from '../../../../nucleo/auth/ruta-inicio';
import { AyudaPublicaApi } from '../../servicios/ayuda-publica.api';

interface TemaRapido {
  readonly id: number;
  readonly nombre: string;
  readonly icono: string;
  readonly busqueda: string;
}

@Component({
  selector: 'app-ayuda-publica-lista-page',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, IconoComponent],
  templateUrl: './ayuda-publica-lista.page.html',
  styleUrl: './ayuda-publica-lista.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AyudaPublicaListaPage implements OnInit {
  private readonly ayudaApi = inject(AyudaPublicaApi);
  private readonly authService = inject(AuthService);

  readonly busquedaControl = new FormControl('');
  readonly guias = signal<ArticuloConocimiento[]>([]);
  readonly cargando = signal(true);
  readonly error = signal(false);
  readonly categoriaActiva = signal<number | null>(null);
  readonly paginaActual = signal(0);
  readonly tamanoPagina = 9;

  readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.guias().length / this.tamanoPagina))
  );

  readonly guiasPaginadas = computed(() => {
    const inicio = this.paginaActual() * this.tamanoPagina;
    return this.guias().slice(inicio, inicio + this.tamanoPagina);
  });

  readonly usuarioActual = this.authService.usuarioActual;
  readonly rutaPanel = computed(() => {
    const u = this.usuarioActual();
    return u ? rutaInicioPorRol(u.rol) : '/login';
  });

  readonly categorias = [
    { id: null as number | null, nombre: 'Todas las guías', descripcion: 'Todas las soluciones disponibles' },
    { id: 1, nombre: 'Sistemas Médicos (Galenos / HIS)', descripcion: 'Atenciones clínicas, citas y registro HIS' },
    { id: 2, nombre: 'Impresoras y Tickets', descripcion: 'Impresoras térmicas, tóner y hojas trabadas' },
    { id: 3, nombre: 'Internet y Red', descripcion: 'Sin señal, Wi-Fi o conexión de red' },
    { id: 4, nombre: 'Computadoras y Equipos', descripcion: 'Pantallas, mouse, teclado o encendido' },
    { id: 5, nombre: 'Programas y Accesos', descripcion: 'Claves, correo y aplicaciones de oficina' },
  ];

  colorCategoria(categoriaId: number | null | undefined): string {
    switch (categoriaId) {
      case 1: return '#701c1c';
      case 2: return '#0d9488';
      case 3: return '#2563eb';
      case 4: return '#d97706';
      case 5: return '#7c3aed';
      default: return '#1b5e20';
    }
  }

  readonly temasFrecuentes: readonly TemaRapido[] = [
    { id: 1, nombre: 'GalenHos', icono: 'desktop_windows', busqueda: 'GalenHos' },
    { id: 2, nombre: 'Impresoras', icono: 'print', busqueda: 'impresora' },
    { id: 3, nombre: 'Red y wifi', icono: 'wifi', busqueda: 'red' },
    { id: 4, nombre: 'Contraseña', icono: 'security', busqueda: 'contraseña' },
  ];

  ngOnInit(): void {
    this.cargarGuias();

    this.busquedaControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => {
        this.cargarGuias();
      });
  }

  cargarGuias(): void {
    this.cargando.set(true);
    this.error.set(false);
    const texto = (this.busquedaControl.value ?? '').trim();
    const categoriaId = this.categoriaActiva();

    this.ayudaApi.listar({ texto: texto || undefined, categoriaId }).subscribe({
      next: (lista) => {
        const ordenadas = [...lista].sort((a, b) =>
          (a.titulo || '').localeCompare(b.titulo || '', 'es', { sensitivity: 'base' })
        );
        this.guias.set(ordenadas);
        this.paginaActual.set(0);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  irAPagina(pagina: number): void {
    const max = this.totalPaginas() - 1;
    this.paginaActual.set(Math.min(Math.max(0, pagina), max));
  }

  seleccionarCategoria(id: number | null): void {
    this.categoriaActiva.set(id);
    this.cargarGuias();
  }

  seleccionarTema(busqueda: string): void {
    this.busquedaControl.setValue(busqueda);
  }

  limpiarFiltros(): void {
    this.categoriaActiva.set(null);
    this.busquedaControl.setValue('');
  }
}
