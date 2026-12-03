import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class AlertaSonoraService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);

  private contextoAudio: AudioContext | null = null;
  private desbloqueoPendiente = false;
  private reproduccionPendiente = false;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.registrarDesbloqueoAutomatico();
    }
  }

  /**
   * Reproduce un timbre breve y claro de dos tonos usando Web Audio API,
   * compartido entre llegadas de tickets y notificaciones al usuario asistencial.
   */
  reproducirNotificacion(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const ctx = this.obtenerContexto();
    if (!ctx) {
      return;
    }

    if (ctx.state === 'suspended') {
      this.reproduccionPendiente = true;
      ctx
        .resume()
        .then(() => {
          if (this.reproduccionPendiente) {
            this.reproduccionPendiente = false;
            this.tocarTimbre(ctx);
          }
        })
        .catch(() => {
          // El navegador espera una interacción previa del usuario para habilitar audio
        });
      return;
    }

    this.reproduccionPendiente = false;
    this.tocarTimbre(ctx);
  }

  /**
   * Verifica si una clave de notificación aún no sonó en la sesión actual y la marca.
   * Devuelve true únicamente la primera vez que se registra esa clave.
   */
  esPrimeraAlertaEnSesion(ambito: string, clave: string): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }

    const storageKey = `hsmsi_alertas_${ambito}`;
    try {
      const guardado = sessionStorage.getItem(storageKey);
      const lista: string[] = guardado ? JSON.parse(guardado) : [];
      if (lista.includes(clave)) {
        return false;
      }
      const actualizada = [...lista.slice(-49), clave];
      sessionStorage.setItem(storageKey, JSON.stringify(actualizada));
      return true;
    } catch {
      return true;
    }
  }

  private obtenerContexto(): AudioContext | null {
    if (this.contextoAudio) {
      return this.contextoAudio;
    }
    const win = this.document.defaultView as
      | (Window & {
          AudioContext?: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        })
      | null;
    const AudioCtx = win?.AudioContext ?? win?.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    try {
      this.contextoAudio = new AudioCtx();
      return this.contextoAudio;
    } catch {
      return null;
    }
  }

  private registrarDesbloqueoAutomatico(): void {
    if (this.desbloqueoPendiente) {
      return;
    }
    this.desbloqueoPendiente = true;

    const desbloquear = () => {
      const ctx = this.obtenerContexto();
      if (ctx && ctx.state === 'suspended') {
        ctx
          .resume()
          .then(() => {
            if (this.reproduccionPendiente) {
              this.reproduccionPendiente = false;
              this.tocarTimbre(ctx);
            }
          })
          .catch(() => undefined);
      } else if (ctx && this.reproduccionPendiente) {
        this.reproduccionPendiente = false;
        this.tocarTimbre(ctx);
      }
    };

    this.document.addEventListener('pointerdown', desbloquear, { passive: true });
    this.document.addEventListener('keydown', desbloquear, { passive: true });
  }

  private tocarTimbre(ctx: AudioContext): void {
    try {
      const ahora = ctx.currentTime;
      this.programarNota(ctx, 659.25, ahora, 0.14, 0.16);
      this.programarNota(ctx, 880, ahora + 0.12, 0.24, 0.18);
    } catch {
      // Ignorar fallos de audio en navegadores restringidos
    }
  }

  private programarNota(
    ctx: AudioContext,
    frecuencia: number,
    inicio: number,
    duracion: number,
    volumen: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frecuencia, inicio);

    gain.gain.setValueAtTime(0.0001, inicio);
    gain.gain.exponentialRampToValueAtTime(volumen, inicio + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(inicio);
    osc.stop(inicio + duracion + 0.02);
  }
}
