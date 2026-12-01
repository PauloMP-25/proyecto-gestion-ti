import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DialogoAccesibleDirective } from '../../../directivas/dialogo-accesible.directive';
import { IconoComponent } from '../../atomos/icono/icono.component';
import { EscalarTicketPayload } from '../../../modelos/dialogos-acciones.model';
import {
  minimoCaracteresUtiles,
  textoUtil,
} from '../../../utilidades/validadores-texto';

@Component({
  selector: 'app-dialogo-escalar-ticket',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogoAccesibleDirective,
    IconoComponent,
  ],
  templateUrl: './dialogo-escalar-ticket.component.html',
  styleUrl: './dialogo-escalar-ticket.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogoEscalarTicketComponent {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly ticketId = input<number>(0);
  readonly codigo = input.required<string>();
  readonly titulo = input<string>('');
  readonly procesando = input<boolean>(false);

  readonly alConfirmar = output<EscalarTicketPayload>();
  readonly alConfirmarTexto = output<string>();
  readonly alCancelar = output<void>();

  readonly form = this.fb.group({
    motivo: ['', [minimoCaracteresUtiles(20, 300)]],
    detallesTecnicos: [''],
    categoriaN2Id: [null as number | null],
  });

  readonly confirmandoDescarte = signal<boolean>(false);

  readonly sugerencias = [
    'Servidor / base de datos',
    'Red troncal hospitalaria',
    'Proveedor de internet',
    'Falla física de hardware',
  ];

  readonly especialidadesN2 = [
    { id: 1, nombre: 'Infraestructura, Redes y Comunicaciones' },
    { id: 2, nombre: 'Servidores y Bases de Datos Hospitalarias' },
    { id: 3, nombre: 'Sistemas de Información Clínica y Asistencial' },
    { id: 4, nombre: 'Hardware y Equipos Críticos' },
    { id: 5, nombre: 'Seguridad y Políticas de Red' },
  ];

  private readonly motivoValor = toSignal(this.form.controls.motivo.valueChanges, {
    initialValue: this.form.controls.motivo.value,
  });
  private readonly detallesValor = toSignal(this.form.controls.detallesTecnicos.valueChanges, {
    initialValue: this.form.controls.detallesTecnicos.value,
  });

  readonly conteoMotivo = computed(() => textoUtil(this.motivoValor()).length);
  readonly conteoDetalles = computed(() => (this.detallesValor() || '').trim().length);

  aplicarSugerencia(sugerencia: string): void {
    const actual = this.form.controls.motivo.value.trim();
    if (!actual) {
      this.form.controls.motivo.setValue(`Falla diagnosticada en ${sugerencia}. Se realizaron pruebas iniciales y se descarta problema local.`);
    } else {
      this.form.controls.motivo.setValue(`${actual} (Causa probable: ${sugerencia}).`);
    }
    this.form.markAsDirty();
  }

  intentarCerrar(): void {
    if (this.procesando()) return;

    if (this.form.dirty) {
      this.confirmandoDescarte.set(true);
    } else {
      this.alCancelar.emit();
    }
  }

  confirmarDescarte(): void {
    this.confirmandoDescarte.set(false);
    this.alCancelar.emit();
  }

  cancelarDescarte(): void {
    this.confirmandoDescarte.set(false);
  }

  enviar(): void {
    if (this.form.invalid || this.procesando()) {
      this.form.markAllAsTouched();
      return;
    }

    const motivoSaneado = textoUtil(this.form.controls.motivo.value);
    const detalles = (this.form.controls.detallesTecnicos.value || '').trim();
    const catId = this.form.controls.categoriaN2Id.value;

    const payload: EscalarTicketPayload = {
      motivo: motivoSaneado,
      detallesTecnicos: detalles ? detalles : undefined,
      categoriaN2Id: catId ? Number(catId) : undefined,
    };

    this.alConfirmar.emit(payload);
    this.alConfirmarTexto.emit(motivoSaneado);
  }
}

