import { Component, Input, OnDestroy, OnInit, inject } from '@angular/core';
import { MotivationService } from '../services/motivation.service';

/** Duración del desvanecimiento (entrada y salida) */
const FADE_MS = 1200;
/** Pausa con la zona vacía entre una frase y la siguiente */
const GAP_MS = 700;

/**
 * Muestra una frase de motivación al azar: aparece suavemente, se queda unos
 * segundos y se desvanece antes de que aparezca la siguiente.
 * No muestra nada si no hay frases guardadas.
 */
@Component({
  selector: 'app-motivation-quote',
  standalone: true,
  template: `
    @if (current) {
      <figure class="w-full max-w-xl mx-auto text-center transition-opacity ease-in-out motion-reduce:transition-none"
              [style.transition-duration.ms]="fadeMs"
              [style.opacity]="visible ? 1 : 0"
              [class.text-lg]="size === 'md'" [class.text-3xl]="size === 'lg'"
              aria-live="polite">
        <div class="mx-auto mb-3 h-px w-12 bg-gradient-to-r from-transparent via-amber/60 to-transparent"></div>
        <blockquote class="text-smoke/80 font-medium italic leading-relaxed px-4">
          “{{ current }}”
        </blockquote>
        <div class="mx-auto mt-3 h-px w-12 bg-gradient-to-r from-transparent via-amber/60 to-transparent"></div>
      </figure>
    }
  `
})
export class MotivationQuoteComponent implements OnInit, OnDestroy {
  private motivation = inject(MotivationService);

  /** Milisegundos que cada frase permanece visible */
  @Input() intervalMs = 8000;
  @Input() size: 'md' | 'lg' = 'md';

  readonly fadeMs = FADE_MS;
  phrases: string[] = [];
  current = '';
  visible = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  ngOnInit() {
    this.motivation.ensureLoaded((list) => {
      // La descarga pudo terminar después de que se cerró esta pantalla
      if (this.destroyed) return;
      this.phrases = list;
      if (!this.phrases.length) return;
      this.current = this.pick();
      // Un instante para que el navegador pinte la frase invisible y luego la muestre
      this.schedule(() => this.fadeIn(), 50);
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    if (this.timer) clearTimeout(this.timer);
  }

  private fadeIn() {
    this.visible = true;
    // Con una sola frase, se queda fija
    if (this.phrases.length > 1) {
      this.schedule(() => this.fadeOut(), FADE_MS + this.intervalMs);
    }
  }

  private fadeOut() {
    this.visible = false;
    // Cambiar el texto solo cuando ya es invisible
    this.schedule(() => {
      this.current = this.pick();
      this.schedule(() => this.fadeIn(), 50);
    }, FADE_MS + GAP_MS);
  }

  private schedule(fn: () => void, ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!this.destroyed) fn();
    }, ms);
  }

  /** Frase al azar, sin repetir la anterior */
  private pick(): string {
    let next = this.phrases[Math.floor(Math.random() * this.phrases.length)];
    if (this.phrases.length > 1) {
      while (next === this.current) {
        next = this.phrases[Math.floor(Math.random() * this.phrases.length)];
      }
    }
    return next;
  }
}
