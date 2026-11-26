import { Component, Input, Output, EventEmitter, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Kernel {
    key: string;
    name: string;
    avatar: string;
    style: Record<string, string>;
}

/** Cantidad mínima de "palomitas" en pantalla (se repiten nombres si hay pocos jugadores) */
const MIN_KERNELS = 30;
/** Tope para no sobrecargar el navegador con muchos participantes */
const MAX_KERNELS = 200;

@Component({
    selector: 'app-host-lottery',
    standalone: true,
    imports: [CommonModule],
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
            background: radial-gradient(ellipse at 50% 110%, rgba(236, 72, 153, 0.25), transparent 60%),
                        radial-gradient(ellipse at 50% -10%, rgba(234, 179, 8, 0.15), transparent 55%);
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
            color: #fff;
            background: rgba(15, 23, 42, 0.75);
            border: 1px solid rgba(255, 255, 255, 0.15);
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
        <div class="h-full flex flex-col items-center justify-center text-center p-4">
            <h1 class="text-7xl font-extrabold mb-8 text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-yellow-500">
              GRAN SORTEO
            </h1>
            <p class="text-2xl text-gray-400 mb-12">Esperando para iniciar...</p>
            
            <button (click)="onStartLottery()" [disabled]="allPlayersForLottery.length === 0"
                    class="px-12 py-4 bg-gradient-to-r from-pink-600 to-yellow-600 text-white text-2xl font-bold rounded-full hover:scale-105 transition shadow-lg shadow-pink-500/50 disabled:opacity-40 disabled:hover:scale-100 disabled:cursor-not-allowed">
              INICIAR SORTEO 🎲
            </button>
            
            <button (click)="onExit()" class="mt-8 text-gray-500 hover:text-white underline">
                Salir al Panel
            </button>
        </div>
    }

    @if (lotteryState === 'RUNNING') {
        <!-- Popcorn: nombres e íconos saltando por toda la pantalla -->
        <div class="popcorn-layer" aria-hidden="true">
            @for (k of kernels; track k.key) {
                <div class="kernel" [style]="k.style">
                    <span class="kernel-avatar">{{ k.avatar }}</span>
                    <span class="kernel-name">{{ k.name }}</span>
                </div>
            }
        </div>

        <div class="h-full flex flex-col items-center justify-center relative z-20 pointer-events-none">
            <div class="bg-slate-900/70 backdrop-blur-md border border-white/10 rounded-3xl px-12 py-8 text-center shadow-2xl">
                <h2 class="text-5xl font-extrabold text-white mb-2 animate-pulse">Buscando ganadores...</h2>
                <p class="text-gray-300 text-xl mb-6">{{ allPlayersForLottery.length }} participantes</p>
                <div class="text-7xl font-black text-yellow-400 tabular-nums mb-6">{{ timeLeft }}</div>
                <div class="w-96 max-w-full h-4 bg-gray-800 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-pink-500 to-yellow-500 transition-all duration-1000 ease-linear"
                         [style.width.%]="(timeLeft / timerDuration) * 100"></div>
                </div>
            </div>
        </div>
    }

    @if (lotteryState === 'RESULT') {
        <div class="h-full overflow-y-auto custom-scrollbar">
            <div class="min-h-full flex flex-col items-center justify-center py-20">
                <h1 class="text-6xl font-extrabold mb-12 text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-yellow-600 text-center">
                  🎉 ¡GANADORES! 🎉
                </h1>
                
                <div class="flex flex-wrap justify-center gap-8 max-w-6xl px-4">
                    @for (winner of lotteryWinners; track winner.id) {
                        <div class="bg-gradient-to-b from-slate-800 to-slate-900 p-8 rounded-2xl border-2 border-yellow-500/50 shadow-2xl flex flex-col items-center min-w-[250px] animate-scaleIn">
                            <div class="text-8xl mb-4">{{ winner.avatar }}</div>
                            <div class="text-3xl font-bold text-white mb-2 text-center">{{ winner.name }}</div>
                            <div class="text-yellow-400 font-mono">{{ winner.extra }}</div>
                        </div>
                    }
                </div>
                
                <button (click)="onExit()" class="mt-16 px-8 py-3 bg-white/10 hover:bg-white/20 text-white rounded-full transition border border-white/20 shrink-0">
                    Volver al Panel
                </button>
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

    @Output() startLottery = new EventEmitter<void>();
    @Output() exit = new EventEmitter<void>();
    @Output() finishLottery = new EventEmitter<void>();

    timeLeft: number = 0;
    timerInterval: any;
    kernels: Kernel[] = [];
    private kernelStyles = new Map<string, Record<string, string>>();

    ngOnChanges(changes: SimpleChanges) {
        if (changes['lotteryState']) {
            if (this.lotteryState === 'RUNNING') {
                this.kernelStyles.clear();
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

    private buildKernels() {
        const pool = (this.allPlayersForLottery || []).filter(p => p && (p.name || p.avatar));
        if (pool.length === 0) {
            this.kernels = [];
            return;
        }

        const count = Math.min(MAX_KERNELS, Math.max(MIN_KERNELS, pool.length));
        const kernels: Kernel[] = [];
        for (let i = 0; i < count; i++) {
            const p = pool[i % pool.length];
            const key = `${p.name}|${p.avatar}|${Math.floor(i / pool.length)}`;
            let style = this.kernelStyles.get(key);
            if (!style) {
                style = this.randomStyle(count);
                this.kernelStyles.set(key, style);
            }
            kernels.push({ key, name: p.name, avatar: p.avatar, style });
        }
        this.kernels = kernels;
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
