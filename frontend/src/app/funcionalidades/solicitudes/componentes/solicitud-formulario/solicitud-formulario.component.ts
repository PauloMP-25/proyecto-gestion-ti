import { Component, ChangeDetectionStrategy, DestroyRef, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Area, Categoria } from '../../../../compartido/modelos/ticket.dto';
import { Impacto, TipoTicket, Urgencia } from '../../../../compartido/modelos/impacto-urgencia.enum';
import { Ticket } from '../../../../compartido/modelos/ticket.model';
import { TicketsService } from '../../../../compartido/servicios/tickets/tickets.service';
import { ContextoAtencionApi } from '../../../portal-asistencial/servicios/contexto-atencion.api';
import {
  ContextoAtencion,
  ObjetivoFalla,
  ReportarProblemaSolicitud,
} from '../../../portal-asistencial/modelos/contexto-atencion.model';
import { PrioridadPreviaService } from '../../servicios/prioridad-previa.service';
import {
  SelectorObjetivoFallaComponent,
  SeleccionObjetivo,
} from '../../../../compartido/ui/moleculas/selector-objetivo-falla/selector-objetivo-falla.component';
import { PrioridadInsigniaComponent } from '../../../../compartido/ui/atomos/prioridad-insignia/prioridad-insignia.component';
import { IconoComponent } from '../../../../compartido/ui/atomos/icono/icono.component';

import { AuthService } from '../../../../nucleo/auth/auth.service';
import { RolUsuario } from '../../../../nucleo/modelos/rol.enum';

const CLAVE_BORRADOR = 'hsmsi_borrador_ticket_v3';

export interface CategoriaVista {
  id: number;
  nombre: string;
  icono: string;
  subtitulo: string;
  tipoDefecto: TipoTicket;
  asuntoSugerido: string;
}

interface BorradorTicket {
  tipo: TipoTicket;
  idCategoria: number | null;
  impacto: Impacto;
  urgencia: Urgencia;
  objetivo: ObjetivoFalla;
  idImpresora: number | null;
  idAreaManual: number | null;
  titulo: string;
  descripcion: string;
  anexoContacto: string;
  solicitanteNombre?: string;
  solicitanteCargo?: string;
  equipoInventario?: string;
  hora: string;
}

@Component({
  selector: 'app-solicitud-formulario',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    SelectorObjetivoFallaComponent,
    PrioridadInsigniaComponent,
    IconoComponent,
  ],
  templateUrl: './solicitud-formulario.component.html',
  styleUrl: './solicitud-formulario.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SolicitudFormularioComponent implements OnInit {
  private fb = inject(FormBuilder);
  private ticketsService = inject(TicketsService);
  private contextoApi = inject(ContextoAtencionApi);
  private prioridadPrevia = inject(PrioridadPreviaService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  private authService = inject(AuthService);

  readonly alRegistrarExitoso = output<Ticket>();
  readonly alCancelar = output<void>();

  readonly esUsuarioFinal = computed(
    () => this.authService.rolActual() === RolUsuario.USUARIO_FINAL
  );

  readonly esTecnico = computed(
    () =>
      this.authService.rolActual() === RolUsuario.PRACTICANTE ||
      this.authService.rolActual() === RolUsuario.ADMINISTRADOR
  );

  // Stepper guiado de 3 pasos
  readonly pasoActual = signal<number>(1);

  readonly tipo = signal<TipoTicket>('INCIDENTE');
  readonly impacto = signal<Impacto>('MEDIO');
  readonly urgencia = signal<Urgencia>('MEDIA');
  readonly contexto = signal<ContextoAtencion | null>(null);
  readonly objetivo = signal<ObjetivoFalla>('OTRO');
  readonly idImpresora = signal<number | null>(null);
  readonly idAreaManual = signal<number | null>(null);
  readonly cambiarAreaManual = signal<boolean>(false);
  readonly categoriaSeleccionadaId = signal<number | null>(null);
  readonly errorPaso1 = signal<string | null>(null);

  readonly categorias = signal<Categoria[]>([]);
  readonly areas = signal<Area[]>([]);
  readonly guardando = signal(false);
  readonly errorServidor = signal<string | null>(null);
  readonly horaBorrador = signal<string | null>(null);

  readonly previa = computed(() => this.prioridadPrevia.calcular(this.impacto(), this.urgencia()));

  // Mapeo enriquecido de todas las categorías hospitalarias del backend
  readonly categoriasVista = computed<CategoriaVista[]>(() => {
    return this.categorias().map((c: any) => {
      const idReal = Number(c.id ?? c.idCategoria);
      const nom = (c.nombre ?? '').toLowerCase();
      if (nom.includes('galenos') || nom.includes('galenhos')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'desktop_windows',
          subtitulo: 'Sistema clínico lento, bloqueado o error al guardar atención médica',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: 'Falla o lentitud en Sistema Galenos',
        };
      }
      if (nom.includes('his-minsa')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'health_and_safety',
          subtitulo: 'Registro de atenciones asistenciales MINSA o sincronización',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: 'Problema en registro HIS-MINSA',
        };
      }
      if (nom.includes('impresora') || nom.includes('térmica')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'print',
          subtitulo: 'Atasco de papel, no imprime o desconectada en ventanilla o consultorio',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: `Problema con ${c.nombre}`,
        };
      }
      if (nom.includes('tóner') || nom.includes('toner')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'format_color_fill',
          subtitulo: 'Solicitud de cartucho nuevo o recarga de tinta para impresión',
          tipoDefecto: 'SOLICITUD',
          asuntoSugerido: 'Solicitud de cambio o recarga de tóner',
        };
      }
      if (nom.includes('internet') || nom.includes('conectividad') || nom.includes('red')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'wifi_off',
          subtitulo: 'Sin conexión a la red interna hospitalaria o cable desconectado',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: 'Sin conexión a la red institucional o internet',
        };
      }
      if (nom.includes('pc') || nom.includes('computadora')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'computer',
          subtitulo: 'No enciende, reinicios continuos, pantalla azul o lentitud extrema',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: 'Computadora asistencial no enciende o presenta falla',
        };
      }
      if (nom.includes('periférico') || nom.includes('teclado') || nom.includes('mouse')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'mouse',
          subtitulo: 'Teclado no responde, mouse averiado o cable dañado',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: 'Periférico averiado (teclado / mouse)',
        };
      }
      if (nom.includes('proyector')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'videocam',
          subtitulo: 'Configuración o falla de proyector multimedia en auditorio',
          tipoDefecto: 'SOLICITUD',
          asuntoSugerido: 'Soporte para proyector multimedia en auditorio',
        };
      }
      if (nom.includes('office') || nom.includes('word') || nom.includes('excel')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'description',
          subtitulo: 'Problemas con licencias, plantillas o archivos de oficina',
          tipoDefecto: 'SOLICITUD',
          asuntoSugerido: 'Soporte en Microsoft Office (Word / Excel)',
        };
      }
      if (nom.includes('chrome') || nom.includes('navegador')) {
        return {
          id: idReal,
          nombre: c.nombre,
          icono: 'language',
          subtitulo: 'Páginas bloqueadas, certificados de seguridad o navegador no abre',
          tipoDefecto: 'INCIDENTE',
          asuntoSugerido: 'Problema con navegador Google Chrome',
        };
      }
      return {
        id: idReal,
        nombre: c.nombre,
        icono: 'help_outline',
        subtitulo: 'Otros requerimientos o fallas del servicio asistencial',
        tipoDefecto: 'INCIDENTE',
        asuntoSugerido: `Requerimiento en ${c.nombre}`,
      };
    });
  });

  readonly nombreAreaSeleccionada = computed(() => {
    const id = this.formulario.controls.idAreaManual.value || this.idAreaManual();
    if (id) {
      const encontrada = this.areas().find((a) => a.id === id);
      if (encontrada) return encontrada.nombre;
    }
    const ctx = this.contexto();
    if (ctx?.persona?.areaAdscrita?.nombre) return ctx.persona.areaAdscrita.nombre;
    const sesionArea = this.authService.usuarioActual()?.areaProcedencia;
    if (sesionArea) return sesionArea;
    if (ctx?.area?.nombre) return ctx.area.nombre;
    return 'Área institucional';
  });

  readonly nivelUrgenciaActual = computed<'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA'>(() => {
    const imp = this.impacto();
    const urg = this.urgencia();
    if (imp === 'ALTO' && urg === 'ALTA') return 'CRITICA';
    if (urg === 'ALTA' || imp === 'MEDIO') return 'ALTA';
    if (urg === 'MEDIA') return 'MEDIA';
    return 'BAJA';
  });

  readonly esNoDetectado = computed(() => {
    const c = this.contexto();
    return c != null && c.estadoDeteccion !== 'DETECTADO';
  });

  readonly formulario = this.fb.group({
    idCategoria: this.fb.control<number | null>(null),
    idAreaManual: this.fb.control<number | null>(null),
    titulo: this.fb.control('', [Validators.required, Validators.maxLength(150)]),
    descripcion: this.fb.control('', [Validators.required, Validators.minLength(15), Validators.maxLength(2000)]),
    anexoContacto: this.fb.control('', Validators.maxLength(15)),
    solicitanteNombre: this.fb.control('', Validators.maxLength(100)),
    solicitanteCargo: this.fb.control('', Validators.maxLength(80)),
    equipoInventario: this.fb.control('', Validators.maxLength(50)),
  });

  private ultimoBorrador = '';

  constructor() {
    const intervalo = setInterval(() => this.guardarBorrador(), 5000);
    this.destroyRef.onDestroy(() => clearInterval(intervalo));
  }

  ngOnInit(): void {
    this.restaurarBorrador();

    const catParam = this.route.snapshot.queryParamMap.get('categoria');
    const catIdUrl = catParam ? parseInt(catParam, 10) : null;

    this.contextoApi
      .obtenerContexto()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (c) => {
          this.contexto.set(c);

          const areaIdDetectada = c.area?.id ?? c.persona?.areaAdscrita?.id;
          if (areaIdDetectada && !this.formulario.controls.idAreaManual.value) {
            this.formulario.controls.idAreaManual.setValue(areaIdDetectada);
            this.idAreaManual.set(areaIdDetectada);
          }

          if (c.estadoDeteccion !== 'DETECTADO' || !c.equipo) {
            this.objetivo.set('OTRO');
          }

          if (!this.formulario.controls.anexoContacto.value && c.area?.anexo) {
            this.formulario.controls.anexoContacto.setValue(c.area.anexo);
          }
        },
        error: () => {
          this.objetivo.set('OTRO');
        },
      });

    this.ticketsService
      .areas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lista) => {
        this.areas.set(lista);
        // Si aún no hay idAreaManual, intentar deducirlo por el usuario logueado
        if (!this.formulario.controls.idAreaManual.value) {
          const areaNombre = this.authService.usuarioActual()?.areaProcedencia;
          if (areaNombre) {
            const encontrada = lista.find(
              (a) => a.nombre.toLowerCase().trim() === areaNombre.toLowerCase().trim()
            );
            if (encontrada) {
              this.formulario.controls.idAreaManual.setValue(encontrada.id);
              this.idAreaManual.set(encontrada.id);
            }
          }
        }
      });

    this.ticketsService
      .categorias()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lista) => {
        this.categorias.set(lista);
        if (catIdUrl && !isNaN(catIdUrl) && lista.some((c) => c.id === catIdUrl)) {
          this.seleccionarCategoriaId(catIdUrl);
        } else if (this.formulario.controls.idCategoria.value != null) {
          this.seleccionarCategoriaId(this.formulario.controls.idCategoria.value);
        }
      });

    this.formulario.controls.idAreaManual.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((val) => this.idAreaManual.set(val));
  }

  // Métodos del Stepper
  irAlPaso(paso: number): void {
    if (paso < 1 || paso > 3) return;
    if (paso > 1 && !this.categoriaSeleccionadaId()) {
      this.errorPaso1.set('Seleccione primero el problema o sistema afectado para continuar.');
      return;
    }
    this.errorPaso1.set(null);
    this.pasoActual.set(paso);
  }

  siguientePaso(): void {
    const actual = this.pasoActual();
    if (actual === 1) {
      if (!this.categoriaSeleccionadaId()) {
        this.errorPaso1.set('Seleccione primero el problema o sistema afectado para continuar.');
        return;
      }
      this.errorPaso1.set(null);
      this.pasoActual.set(2);
    } else if (actual === 2) {
      this.pasoActual.set(3);
    }
  }

  anteriorPaso(): void {
    const actual = this.pasoActual();
    if (actual > 1) {
      this.pasoActual.set(actual - 1);
    }
  }

  seleccionarCategoriaId(idCategoria: number): void {
    const idNum = Number(idCategoria);
    this.categoriaSeleccionadaId.set(idNum);
    this.errorPaso1.set(null);
    this.formulario.controls.idCategoria.setValue(idNum);
    const cat = this.categoriasVista().find((c) => c.id === idNum);
    if (cat) {
      this.tipo.set(cat.tipoDefecto);
      const tituloActual = this.formulario.controls.titulo.value?.trim() || '';
      if (!tituloActual || this.categoriasVista().some((c) => c.asuntoSugerido === tituloActual)) {
        this.formulario.controls.titulo.setValue(cat.asuntoSugerido);
      }
      if (cat.nombre.toLowerCase().includes('impresora') && this.idImpresora()) {
        this.objetivo.set('IMPRESORA_AREA');
      } else if (this.contexto()?.estadoDeteccion === 'DETECTADO' && this.contexto()?.equipo) {
        this.objetivo.set('EQUIPO_ACTUAL');
      } else {
        this.objetivo.set('OTRO');
      }
    }
  }

  seleccionarTipo(tipo: TipoTicket): void {
    this.tipo.set(tipo);
  }

  seleccionarImpacto(impacto: Impacto): void {
    this.impacto.set(impacto);
  }

  seleccionarUrgencia(urgencia: Urgencia): void {
    this.urgencia.set(urgencia);
  }

  alternarCambiarArea(): void {
    this.cambiarAreaManual.update((v) => !v);
  }

  seleccionarNivelUrgenciaAsistencial(nivel: 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA'): void {
    if (nivel === 'CRITICA') {
      this.impacto.set('ALTO');
      this.urgencia.set('ALTA');
    } else if (nivel === 'ALTA') {
      this.impacto.set('MEDIO');
      this.urgencia.set('ALTA');
    } else if (nivel === 'MEDIA') {
      this.impacto.set('BAJO');
      this.urgencia.set('MEDIA');
    } else {
      this.impacto.set('BAJO');
      this.urgencia.set('BAJA');
    }
  }

  alCambiarObjetivo(seleccion: SeleccionObjetivo): void {
    this.objetivo.set(seleccion.objetivo);
    this.idImpresora.set(seleccion.idImpresora ?? null);
  }

  enviar(): void {
    if (this.guardando()) return;
    this.errorServidor.set(null);

    if (this.esTecnico() && !this.formulario.controls.solicitanteNombre.value?.trim()) {
      this.formulario.controls.solicitanteNombre.setErrors({ required: true });
    }

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      // Si hay error en paso 3, ir a paso 3
      if (this.formulario.controls.titulo.invalid || this.formulario.controls.descripcion.invalid) {
        this.pasoActual.set(3);
      }
      return;
    }

    this.guardando.set(true);
    const valores = this.formulario.getRawValue();

    let descripcionFinal = valores.descripcion!.trim();
    if (valores.anexoContacto?.trim()) {
      descripcionFinal = `${descripcionFinal}\n\n[CONTACTO / ANEXO: ${valores.anexoContacto.trim()}]`;
    }
    if (this.esTecnico() && valores.solicitanteNombre?.trim()) {
      const cargo = valores.solicitanteCargo?.trim() ? ` (${valores.solicitanteCargo.trim()})` : '';
      const equipo = valores.equipoInventario?.trim() ? `\n[EQUIPO AFECTADO: ${valores.equipoInventario.trim()}]` : '';
      descripcionFinal = `[REGISTRADO PARA: ${valores.solicitanteNombre.trim()}${cargo}]${equipo}\n\n${descripcionFinal}`;
    }

    const tieneEquipoDetectado =
      this.contexto()?.estadoDeteccion === 'DETECTADO' && !!this.contexto()?.equipo;

    let objetivoFinal: ObjetivoFalla = this.objetivo();
    if (objetivoFinal === 'EQUIPO_ACTUAL' && !tieneEquipoDetectado) {
      objetivoFinal = 'OTRO';
    }
    if (objetivoFinal === 'IMPRESORA_AREA' && !this.idImpresora()) {
      objetivoFinal = 'OTRO';
    }

    let areaIdFinal =
      valores.idAreaManual ??
      this.idAreaManual() ??
      this.contexto()?.persona?.areaAdscrita?.id ??
      null;

    if (!areaIdFinal) {
      const areaSesion = this.authService.usuarioActual()?.areaProcedencia;
      if (areaSesion && this.areas().length > 0) {
        const encontrada = this.areas().find(
          (a) => a.nombre.toLowerCase().trim() === areaSesion.toLowerCase().trim()
        );
        if (encontrada) {
          areaIdFinal = encontrada.id;
        }
      }
    }

    if (!areaIdFinal) {
      areaIdFinal = this.contexto()?.area?.id ?? null;
    }

    const solicitud: ReportarProblemaSolicitud = {
      tipo: this.tipo(),
      asunto: valores.titulo!.trim(),
      descripcion: descripcionFinal,
      impacto: this.impacto(),
      urgencia: this.urgencia(),
      objetivo: objetivoFinal,
      idImpresora: objetivoFinal === 'IMPRESORA_AREA' ? this.idImpresora() : undefined,
      idAreaManual: areaIdFinal ?? undefined,
      idCategoria: valores.idCategoria ?? undefined,
    };

    this.contextoApi
      .reportarProblema(solicitud)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ticket) => {
          localStorage.removeItem(CLAVE_BORRADOR);
          this.alRegistrarExitoso.emit(ticket);
        },
        error: (err) => {
          this.guardando.set(false);
          const msg =
            err?.error?.message ??
            err?.message ??
            'Ocurrió un error al registrar el ticket. Por favor intente nuevamente.';
          this.errorServidor.set(msg);
        },
      });
  }

  cancelar(): void {
    this.alCancelar.emit();
  }

  private snapshot(): BorradorTicket {
    const v = this.formulario.getRawValue();
    return {
      tipo: this.tipo(),
      idCategoria: v.idCategoria,
      impacto: this.impacto(),
      urgencia: this.urgencia(),
      objetivo: this.objetivo(),
      idImpresora: this.idImpresora(),
      idAreaManual: v.idAreaManual,
      titulo: v.titulo ?? '',
      descripcion: v.descripcion ?? '',
      anexoContacto: v.anexoContacto ?? '',
      solicitanteNombre: v.solicitanteNombre ?? '',
      solicitanteCargo: v.solicitanteCargo ?? '',
      equipoInventario: v.equipoInventario ?? '',
      hora: '',
    };
  }

  private guardarBorrador(): void {
    if (this.guardando()) return;
    const borrador = this.snapshot();
    const hayContenido = borrador.titulo.trim() !== '' || borrador.descripcion.trim() !== '';
    const serializado = JSON.stringify({ ...borrador, hora: '' });
    if (!hayContenido || serializado === this.ultimoBorrador) return;
    borrador.hora = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
    localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(borrador));
    this.ultimoBorrador = serializado;
    this.horaBorrador.set(borrador.hora);
  }

  private restaurarBorrador(): void {
    const crudo = localStorage.getItem(CLAVE_BORRADOR);
    if (!crudo) return;
    try {
      const b: BorradorTicket = JSON.parse(crudo);
      this.tipo.set(b.tipo);
      this.impacto.set(b.impacto);
      this.urgencia.set(b.urgencia);
      if (b.objetivo) this.objetivo.set(b.objetivo);
      if (b.idImpresora) this.idImpresora.set(b.idImpresora);
      this.formulario.patchValue({
        idCategoria: b.idCategoria,
        idAreaManual: b.idAreaManual,
        titulo: b.titulo,
        descripcion: b.descripcion,
        anexoContacto: b.anexoContacto,
        solicitanteNombre: b.solicitanteNombre ?? '',
        solicitanteCargo: b.solicitanteCargo ?? '',
        equipoInventario: b.equipoInventario ?? '',
      });
      this.ultimoBorrador = JSON.stringify({ ...b, hora: '' });
      this.horaBorrador.set(b.hora);
    } catch {
      localStorage.removeItem(CLAVE_BORRADOR);
    }
  }
}