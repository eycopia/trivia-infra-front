import { Component, Input, Output, EventEmitter, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MotivationQuoteComponent } from './motivation-quote.component';
import { ConfettiComponent } from './confetti.component';

interface Kernel {
    /** Posición fija en pantalla; el participante que muestra va rotando */
    slot: number;
    name: string;
    avatar: string;
    style: Record<string, string>;
}

/** Cantidad mínima de "palomitas" en pantalla (se repiten nombres si hay pocos jugadores) */
const MIN_KERNELS = 30;
/** Tope para no sobrecargar el navegador con muchos participantes */
const MAX_KERNELS = 200;

interface PoolPlayer {
    name: string;
    avatar: string;
}

const playerKey = (p: PoolPlayer) => `${p.name}|${p.avatar}`;

function shuffle<T>(list: T[]): T[] {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

@Component({
    selector: 'app-host-lottery',
    standalone: true,
    imports: [CommonModule, MotivationQuoteComponent, ConfettiComponent],
    styles: [`
        :host {
            display: block;
            height: 100%;
        }

        .popcorn-layer {
            position: fixed;
            inset: 0;
            overflow: hidden;
            pointer-events: none;
            background: radial-gradient(ellipse at 50% 110%, rgba(229, 56, 59, 0.28), transparent 60%),
                        radial-gradient(ellipse at 50% -10%, rgba(243, 156, 18, 0.18), transparent 55%);
        }

        .kernel {
            position: absolute;
            bottom: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 0.25rem;
            transform: translate(-50%, 120%);
            opacity: 0;
            will-change: transform, opacity;
            animation-name: popcorn;
            animation-iteration-count: infinite;
        }

        .kernel-avatar {
            font-size: var(--size, 3rem);
            line-height: 1;
            filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.5));
        }

        .kernel-name {
            font-weight: 800;
            font-size: calc(var(--size, 3rem) * 0.32);
            white-space: nowrap;
            color: #F5F3F4;
            background: rgba(11, 19, 43, 0.8);
            border: 1px solid rgba(243, 156, 18, 0.35);
            padding: 0.1rem 0.6rem;
            border-radius: 9999px;
        }

        /* Sube rápido (desacelera), "explota" arriba y cae acelerando */
        @keyframes popcorn {
            0% {
                transform: translate(-50%, 120%) scale(0.3) rotate(0deg);
                opacity: 0;
                animation-timing-function: cubic-bezier(0.15, 0.85, 0.35, 1);
            }
            8% { opacity: 1; }
            42% {
                transform: translate(calc(-50% + var(--drift)), calc(-1 * var(--peak))) scale(1.25) rotate(var(--rot));
                animation-timing-function: ease-out;
            }
            50% {
                transform: translate(calc(-50% + var(--drift)), calc(-1 * var(--peak))) scale(1) rotate(var(--rot));
                animation-timing-function: cubic-bezier(0.55, 0, 0.85, 0.35);
            }
            92% { opacity: 1; }
            100% {
                transform: translate(calc(-50% + var(--drift) * 1.8), 120%) scale(0.85) rotate(calc(var(--rot) * 2.5));
                opacity: 0;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .kernel { animation-duration: 8s !important; }
        }
    `],
    template: `
    @if (lotteryState === 'WAITING') {
        <div class="h-full flex flex-col items-center justify-center text-center pt-20 pb-8 px-8">
            <div class="text-8xl mb-4 motion-safe:animate-wiggle">🎲</div>
            <h1 class="text-8xl font-black mb-6 text-gradient motion-safe:animate-pop-in">
              GRAN SORTEO
            </h1>
            <p class="text-2xl text-smoke/60 mb-10 motion-safe:animate-fade-up delay-2">
              @if (allPlayersForLottery.length > 0) {
                <span class="text-amber font-black tabular-nums">{{ allPlayersForLottery.length }}</span> participantes listos
              } @else {
                Esperando participantes...
              }
            </p>

            <div class="motion-safe:animate-fade-up delay-3">
              <button (click)="onStartLottery()" [disabled]="allPlayersForLottery.length === 0"
                      class="btn-amber shine rounded-full px-14 py-5 text-2xl tracking-wide motion-safe:animate-glow-amber disabled:animate-none">
                INICIAR SORTEO 🎲
              </button>
            </div>

            <button (click)="onExit()" class="mt-8 text-smoke/40 hover:text-smoke underline">
                Salir al Panel
            </button>

            <div class="w-full max-w-3xl mt-12">
              <app-motivation-quote size="lg" [intervalMs]="9000"></app-motivation-quote>
            </div>
        </div>
    }

    @if (lotteryState === 'RUNNING') {
        <!-- Popcorn: nombres e íconos saltando por toda la pantalla -->
        <div class="popcorn-layer" aria-hidden="true">
            @for (k of kernels; track k.slot) {
                <!-- Al terminar cada salto (invisible) la palomita pasa al siguiente participante -->
                <div class="kernel" [style]="k.style" (animationiteration)="onKernelCycle(k)">
                    <span class="kernel-avatar">{{ k.avatar }}</span>
                    <span class="kernel-name">{{ k.name }}</span>
                </div>
            }
        </div>

        <div class="h-full flex flex-col items-center justify-center relative z-20 pointer-events-none">
            <div class="panel !bg-navy/80 rounded-3xl px-12 py-8 text-center shadow-2xl">
                <h2 class="text-5xl font-black text-smoke mb-2 motion-safe:animate-pulse">Buscando ganadores...</h2>
                <p class="text-smoke/60 text-xl mb-6">{{ allPlayersForLottery.length }} participantes</p>
                <div class="text-8xl font-black tabular-nums mb-6"
                     [ngClass]="timeLeft <= 5 ? 'text-raspberry motion-safe:animate-timer-urgent' : 'text-amber'">{{ timeLeft }}</div>
                <div class="w-96 max-w-full h-4 bg-surface rounded-full overflow-hidden border border-surface-border">
                    <div class="h-full bg-gradient-to-r from-raspberry to-amber transition-all duration-1000 ease-linear"
                         [style.width.%]="(timeLeft / timerDuration) * 100"></div>
                </div>
            </div>
        </div>
    }

    @if (lotteryState === 'RESULT') {
        <app-confetti [count]="110" [loop]="true"></app-confetti>
        <div class="h-full overflow-y-auto">
            <div class="min-h-full flex flex-col items-center justify-center py-24">
                <h1 class="text-7xl font-black mb-12 text-gradient text-center motion-safe:animate-pop-in">
                  <!-- Un solo ganador: frase neutra (no sabemos si es hombre o mujer) -->
                  {{ lotteryWinners.length === 1 ? '¡FELICIDADES!' : '¡GANADORES!' }}
                </h1>

                <div class="flex flex-wrap justify-center gap-8 max-w-6xl px-4">
                    @for (winner of lotteryWinners; track winner.id; let i = $index) {
                        <div class="motion-safe:animate-pop-in" [style.animation-delay.ms]="300 + i * 220">
                          <div class="relative bg-gradient-to-b from-surface-light to-surface p-8 rounded-3xl border-2 border-amber/70 flex flex-col items-center min-w-[250px] motion-safe:animate-glow-amber">
                            <div class="absolute -top-4 bg-raspberry text-smoke text-sm font-black px-3 py-1 rounded-full shadow">🏆 #{{ i + 1 }}</div>
                            <div class="text-8xl mb-4 motion-safe:animate-float">{{ winner.avatar }}</div>
                            <div class="text-3xl font-black text-smoke mb-2 text-center">{{ winner.name }}</div>
                            <div class="text-amber font-mono font-bold">{{ winner.extra }}</div>
                          </div>
                        </div>
                    }
                </div>

                <div class="mt-16 flex flex-wrap items-center justify-center gap-4 shrink-0 relative z-[61]">
                    <button (click)="onExit()" class="btn-ghost rounded-full px-8 py-3">
                        Volver al Panel
                    </button>
                    @if (canFinish) {
                        <button (click)="finishGame.emit()" class="btn-primary rounded-full px-8 py-3">
                            🏁 Terminar Juego
                        </button>
                    }
                </div>
            </div>
        </div>
    }
  `
})
export class HostLotteryComponent implements OnChanges, OnDestroy {
    @Input() lotteryState: 'WAITING' | 'RUNNING' | 'RESULT' = 'WAITING';
    @Input() lotteryWinners: any[] = [];
    @Input() allPlayersForLottery: any[] = [];
    @Input() timerDuration: number = 25;
    /** Mostrar "Terminar Juego" junto a "Volver al Panel" (en el resultado) */
    @Input() canFinish = false;

    @Output() startLottery = new EventEmitter<void>();
    @Output() exit = new EventEmitter<void>();
    @Output() finishLottery = new EventEmitter<void>();
    @Output() finishGame = new EventEmitter<void>();

    timeLeft: number = 0;
    timerInterval: any;
    kernels: Kernel[] = [];
    /** Orden en que aparecen los participantes (primero los que aún no salieron) */
    private queue: PoolPlayer[] = [];
    private cursor = 0;
    /** Participantes que ya aparecieron en pantalla en este sorteo */
    private shown = new Set<string>();

    ngOnChanges(changes: SimpleChanges) {
        if (changes['lotteryState']) {
            if (this.lotteryState === 'RUNNING') {
                this.kernels = [];
                this.shown.clear();
                this.buildKernels();
                this.startAnimation();
            } else {
                this.stopAnimation();
                this.kernels = [];
            }
        } else if (changes['allPlayersForLottery'] && this.lotteryState === 'RUNNING') {
            // Llegó la lista definitiva: actualizar sin reiniciar las palomitas existentes
            this.buildKernels();
        }
    }

    ngOnDestroy() {
        this.stopAnimation();
    }

    /**
     * Arma las palomitas. Hay como máximo MAX_KERNELS en pantalla, pero cada una
     * va mostrando participantes distintos (ver onKernelCycle), así que todos
     * aparecen aunque haya más inscritos que palomitas. Antes, con más de 200, los
     * últimos en inscribirse (los que llegaron tarde) nunca se mostraban.
     */
    private buildKernels() {
        const pool: PoolPlayer[] = (this.allPlayersForLottery || [])
            .filter(p => p && (p.name || p.avatar))
            .map(p => ({ name: p.name || '', avatar: p.avatar || '' }));
        if (pool.length === 0) {
            this.kernels = [];
            this.queue = [];
            return;
        }

        // Los que todavía no salieron en pantalla van primero (p. ej. los que llegaron tarde)
        const pending = pool.filter(p => !this.shown.has(playerKey(p)));
        const seen = pool.filter(p => this.shown.has(playerKey(p)));
        this.queue = [...shuffle(pending), ...shuffle(seen)];
        this.cursor = 0;

        const count = Math.min(MAX_KERNELS, Math.max(MIN_KERNELS, pool.length));
        // Conservar las palomitas que ya están en vuelo; agregar las que falten
        const kernels = this.kernels.slice(0, count);
        for (let i = kernels.length; i < count; i++) {
            kernels.push({ slot: i, ...this.nextPlayer(), style: this.randomStyle(count) });
        }
        this.kernels = kernels;
    }

    /** Siguiente participante de la cola (vuelve a barajar al completar una vuelta) */
    private nextPlayer(): PoolPlayer {
        if (this.cursor >= this.queue.length) {
            this.queue = shuffle(this.queue);
            this.cursor = 0;
        }
        const p = this.queue[this.cursor++];
        this.shown.add(playerKey(p));
        return { name: p.name, avatar: p.avatar };
    }

    /** La palomita terminó un salto (está invisible): mostrar a otro participante */
    onKernelCycle(k: Kernel) {
        if (!this.queue.length) return;
        const p = this.nextPlayer();
        k.name = p.name;
        k.avatar = p.avatar;
    }

    private randomStyle(count: number): Record<string, string> {
        const rand = (min: number, max: number) => min + Math.random() * (max - min);
        const duration = rand(2.6, 4.6);
        // Con muchos participantes, palomitas un poco más pequeñas
        const size = count > 120 ? rand(1.8, 2.6) : count > 60 ? rand(2.2, 3.2) : rand(2.8, 4);
        return {
            left: `${rand(9, 91).toFixed(1)}vw`,
            '--peak': `${rand(35, 92).toFixed(1)}vh`,
            '--drift': `${rand(-6, 6).toFixed(1)}vw`,
            '--rot': `${rand(-35, 35).toFixed(0)}deg`,
            '--size': `${size.toFixed(2)}rem`,
            'animation-duration': `${duration.toFixed(2)}s`,
            // Retraso negativo: la pantalla se llena de inmediato, cada una en un punto distinto
            'animation-delay': `${(-rand(0, duration)).toFixed(2)}s`
        };
    }

    startAnimation() {
        this.stopAnimation();
        this.timeLeft = this.timerDuration;

        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            if (this.timeLeft <= 0) {
                this.stopAnimation();
                this.finishLottery.emit();
            }
        }, 1000);
    }

    stopAnimation() {
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = null;
    }

    onStartLottery() {
        this.startLottery.emit();
    }

    onExit() {
        this.exit.emit();
    }
}
