import { Component, Input, OnInit } from '@angular/core';

interface Piece {
  style: Record<string, string>;
}

const COLORS = ['#E5383B', '#F39C12', '#F5F3F4', '#F6B444', '#EC5F62'];

/**
 * Lluvia de confeti en CSS puro (sin librerías). Los estilos están en styles.css.
 */
@Component({
  selector: 'app-confetti',
  standalone: true,
  template: `
    <div class="confetti" aria-hidden="true">
      @for (p of pieces; track $index) {
        <i [style]="p.style"></i>
      }
    </div>
  `
})
export class ConfettiComponent implements OnInit {
  /** Cantidad de piezas (mantener bajo en celulares) */
  @Input() count = 60;
  /** Repetir indefinidamente (pantallas del host) */
  @Input() loop = false;

  pieces: Piece[] = [];

  ngOnInit() {
    const rand = (min: number, max: number) => min + Math.random() * (max - min);
    this.pieces = Array.from({ length: this.count }, () => {
      const w = rand(6, 12);
      return {
        style: {
          left: `${rand(0, 100).toFixed(1)}vw`,
          width: `${w.toFixed(0)}px`,
          height: `${(w * rand(1.2, 1.9)).toFixed(0)}px`,
          background: COLORS[Math.floor(Math.random() * COLORS.length)],
          '--x': `${rand(-18, 18).toFixed(1)}vw`,
          '--r': `${rand(360, 1080).toFixed(0)}deg`,
          '--dur': `${rand(2.6, 4.8).toFixed(2)}s`,
          '--delay': `${rand(0, this.loop ? 4 : 1.2).toFixed(2)}s`,
          '--iter': this.loop ? 'infinite' : '1',
          'border-radius': Math.random() > 0.6 ? '9999px' : '2px'
        }
      };
    });
  }
}
