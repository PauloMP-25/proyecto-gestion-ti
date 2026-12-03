import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  output,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { API_ENDPOINTS } from '../../../../nucleo/config/api-endpoints';
import { CampoFormularioComponent } from '../../../../compartido/ui/moleculas/campo-formulario/campo-formulario.component';
import { DialogoFormularioComponent } from '../../../../compartido/ui/organismos/dialogo-formulario/dialogo-formulario.component';
import { PrestamosStore } from '../../estado/prestamos.store';
import { EntregarPrestamoForm } from '../../modelos/prestamos.model';

interface EquipoOpcion {
  idCi: number;
  codigoInventario: string;
  nombre: string;
  tipoCi: string;
  marcaModelo?: string;
  estado?: string;
}

interface AreaOpcion {
  id: number;
  nombre: string;
  piso?: number;
}

@Component({
  selector: 'app-dialogo-entregar-prestamo',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogoFormularioComponent,
    CampoFormularioComponent,
  ],
  templateUrl: './dialogo-entregar-prestamo.component.html',
  styleUrl: './dialogo-entregar-prestamo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoEntregarPrestamoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  readonly store = inject(PrestamosStore);

  readonly cerrado = output<boolean>();

  readonly equiposDisponibles = signal<EquipoOpcion[]>([]);
  readonly areasHospitalarias = signal<AreaOpcion[]>([]);
  readonly cargandoRecursos = signal<boolean>(true);
  readonly errorGeneral = signal<string | null>(null);

  form!: FormGroup;
  fechaMinima = '';

  private formatearLocalInput(fecha: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}T${pad(fecha.getHours())}:${pad(fecha.getMinutes())}`;
  }

  private fechaFuturaValidator = (control: AbstractControl): ValidationErrors | null => {
    const val = control.value;
    if (!val) return null;
    const seleccionada = new Date(val);
    if (Number.isNaN(seleccionada.getTime())) {
      return { fechaInvalida: true };
    }
    if (seleccionada.getTime() <= Date.now()) {
      return { fechaPasada: true };
    }
    return null;
  };

  ngOnInit(): void {
    const ahora = new Date();
    this.fechaMinima = this.formatearLocalInput(ahora);
    // Calculamos fecha pactada por defecto: 24 horas después en hora local
    const fechaDefecto = new Date(ahora.getTime() + 24 * 3600 * 1000);
    const fechaPactadaStr = this.formatearLocalInput(fechaDefecto);

    this.form = this.fb.group({
      idCi: [null, [Validators.required]],
      idAreaDestino: [null, [Validators.required]],
      solicitante: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      fechaDevolucionPactada: [fechaPactadaStr, [Validators.required, this.fechaFuturaValidator]],
      idTicket: [null],
      observaciones: ['', [Validators.maxLength(250)]],
    });

    this.cargarCatalogos();
  }

  private cargarCatalogos(): void {
    this.cargandoRecursos.set(true);
    this.errorGeneral.set(null);
    // Cargamos equipos disponibles reales (accesible a PRACTICANTE y ADMINISTRADOR)
    this.http.get<any[]>(`${API_ENDPOINTS.prestamos}/equipos-disponibles`).subscribe({
      next: (resp) => {
        const contenido = Array.isArray(resp) ? resp : [];
        this.equiposDisponibles.set(
          contenido.map((e: any) => ({
            idCi: Number(e.idCi ?? e.id),
            codigoInventario: e.codigoInventario || `EQ-${e.idCi ?? e.id}`,
            nombre: e.nombre || e.nombreEquipo || 'Equipo',
            tipoCi: e.tipoCi || e.tipo || 'General',
            marcaModelo: e.marcaModelo || e.modelo || '',
            estado: e.estado || 'ACTIVO',
          }))
        );
      },
      error: () => {
        this.equiposDisponibles.set([]);
        this.errorGeneral.set('No se pudo cargar la lista de equipos disponibles del inventario.');
      },
    });

    this.http.get<any[]>(API_ENDPOINTS.areas).subscribe({
      next: (areas) => {
        this.areasHospitalarias.set(
          (areas || []).map((a: any) => ({
            id: a.idArea || a.id,
            nombre: a.nombre,
            piso: a.piso,
          }))
        );
        this.cargandoRecursos.set(false);
      },
      error: () => {
        this.areasHospitalarias.set([]);
        this.cargandoRecursos.set(false);
      },
    });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.value;
    const fechaLocal = String(val.fechaDevolucionPactada || '').trim();
    const fechaFormateada = fechaLocal.length === 16 ? `${fechaLocal}:00` : fechaLocal;
    const req: EntregarPrestamoForm = {
      idCi: Number(val.idCi),
      idAreaDestino: Number(val.idAreaDestino),
      solicitante: val.solicitante.trim(),
      fechaDevolucionPactada: fechaFormateada,
      idTicket: val.idTicket ? Number(val.idTicket) : null,
      observaciones: val.observaciones?.trim() || null,
    };

    this.store.entregarEquipo(req, () => {
      this.cerrado.emit(true);
    });
  }

  cerrar(): void {
    this.cerrado.emit(false);
  }

  obtenerError(campo: string): string | null {
    const ctrl = this.form.get(campo);
    if (!ctrl || !ctrl.touched || !ctrl.errors) return null;
    if (ctrl.errors['required']) return 'Este campo es obligatorio.';
    if (ctrl.errors['fechaPasada']) return 'La fecha y hora de devolución debe ser posterior a la actual.';
    if (ctrl.errors['fechaInvalida']) return 'Ingrese una fecha y hora válida.';
    if (ctrl.errors['minlength']) return `Mínimo ${ctrl.errors['minlength'].requiredLength} caracteres.`;
    if (ctrl.errors['maxlength']) return `Máximo ${ctrl.errors['maxlength'].requiredLength} caracteres.`;
    return 'Dato no válido.';
  }
}
