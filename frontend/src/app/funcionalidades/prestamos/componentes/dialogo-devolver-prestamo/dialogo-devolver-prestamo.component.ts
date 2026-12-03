import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { CampoFormularioComponent } from '../../../../compartido/ui/moleculas/campo-formulario/campo-formulario.component';
import { DialogoFormularioComponent } from '../../../../compartido/ui/organismos/dialogo-formulario/dialogo-formulario.component';
import { Tecnico } from '../../../../compartido/modelos/ticket.dto';
import { TicketsService } from '../../../../compartido/servicios/tickets/tickets.service';
import { AuthService } from '../../../../nucleo/auth/auth.service';
import { PrestamosStore } from '../../estado/prestamos.store';
import {
  DevolverPrestamoForm,
  PrestamoItem,
  ProgramarRecojoForm,
} from '../../modelos/prestamos.model';

@Component({
  selector: 'app-dialogo-devolver-prestamo',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogoFormularioComponent,
    CampoFormularioComponent,
  ],
  templateUrl: './dialogo-devolver-prestamo.component.html',
  styleUrl: './dialogo-devolver-prestamo.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoDevolverPrestamoComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly ticketsService = inject(TicketsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly store = inject(PrestamosStore);

  readonly prestamo = input.required<PrestamoItem>();
  readonly cerrado = output<boolean>();

  readonly modo = signal<'NOTIFICAR' | 'CONFIRMAR'>('NOTIFICAR');
  readonly personalTi = signal<Tecnico[]>([]);

  readonly estadosRetorno = [
    { valor: 'OPERATIVO', etiqueta: 'Operativo — Sin novedades técnicas', descripcion: 'Equipo en perfecto funcionamiento y completo' },
    { valor: 'CON_DANOS', etiqueta: 'Con daños o deterioro físico', descripcion: 'Requiere revisión o mantenimiento técnico' },
    { valor: 'INCOMPLETO', etiqueta: 'Incompleto — Faltan accesorios', descripcion: 'Faltó cargador, cable de red, mouse u otro periférico' },
  ];

  formRecojo!: FormGroup;
  form!: FormGroup;

  ngOnInit(): void {
    const p = this.prestamo();
    this.modo.set(p.estado === 'POR_RECOGER' ? 'CONFIRMAR' : 'NOTIFICAR');

    const nombreActual = this.auth.usuarioActual()?.nombreCompleto?.trim() || '';
    this.formRecojo = this.fb.group({
      personaRecoge: [p.personaRecoge || nombreActual, [Validators.required, Validators.maxLength(120)]],
      observaciones: ['', [Validators.maxLength(250)]],
    });

    this.form = this.fb.group({
      estadoDevolucion: ['OPERATIVO', [Validators.required]],
      observaciones: ['', [Validators.maxLength(250)]],
    });

    this.ticketsService
      .tecnicos()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lista) => {
          this.personalTi.set(lista);
          const actual = this.formRecojo.get('personaRecoge')?.value;
          if (!actual && lista.length > 0) {
            this.formRecojo.patchValue({ personaRecoge: lista[0].nombreCompleto });
          }
        },
        error: () => this.personalTi.set([]),
      });
  }

  cambiarModo(nuevoModo: 'NOTIFICAR' | 'CONFIRMAR'): void {
    this.modo.set(nuevoModo);
  }

  guardar(): void {
    if (this.modo() === 'NOTIFICAR') {
      if (this.formRecojo.invalid) {
        this.formRecojo.markAllAsTouched();
        return;
      }
      const val = this.formRecojo.value;
      const req: ProgramarRecojoForm = {
        personaRecoge: val.personaRecoge.trim(),
        observaciones: val.observaciones?.trim() || null,
      };
      this.store.programarRecojoEquipo(this.prestamo().id, req, () => {
        this.cerrado.emit(true);
      });
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.value;
    const req: DevolverPrestamoForm = {
      estadoDevolucion: val.estadoDevolucion,
      observaciones: val.observaciones?.trim() || null,
    };

    this.store.devolverEquipo(this.prestamo().id, req, () => {
      this.cerrado.emit(true);
    });
  }

  cerrar(): void {
    this.cerrado.emit(false);
  }

  obtenerError(campo: string): string | null {
    const grupo = this.modo() === 'NOTIFICAR' ? this.formRecojo : this.form;
    const ctrl = grupo.get(campo);
    if (!ctrl || !ctrl.touched || !ctrl.errors) return null;
    if (ctrl.errors['required']) return 'Este campo es obligatorio.';
    if (ctrl.errors['maxlength']) return `Máximo ${ctrl.errors['maxlength'].requiredLength} caracteres.`;
    return 'Dato no válido.';
  }
}
