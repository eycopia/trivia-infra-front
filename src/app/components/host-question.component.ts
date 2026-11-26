import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MotivationQuoteComponent } from './motivation-quote.component';
import { ConfettiComponent } from './confetti.component';
import { ANSWER_STYLES } from './answer-styles';

@Component({
    selector: 'app-host-question',
    standalone: true,
    imports: [CommonModule, MotivationQuoteComponent, ConfettiComponent],
    template: `
    <!-- ESTADO: LOBBY -->
    @if (gameState === 'WAITING') {
      <div class="h-full flex flex-col items-center justify-center pt-20 pb-8 px-8">
        <h1 class="text-8xl font-black mb-6 text-gradient motion-safe:animate-pop-in">
          ¿Listos?
        </h1>
        <div class="text-3xl text-smoke/60 mb-10 motion-safe:animate-fade-up delay-2">
          @if (currentQIndex < totalQuestions) {
              Próxima pregunta
              <span class="inline-flex items-center justify-center ml-2 px-4 py-1 rounded-full bg-surface border border-surface-border text-amber font-black tabular-nums">
                {{ currentQIndex + 1 }} / {{ totalQuestions }}
              </span>
          } @else {
              ¡Juego Terminado!
          }
        </div>

        <div class="flex flex-col items-center gap-4 motion-safe:animate-fade-up delay-3">
          <button (click)="onStartQuestion()"
                  [disabled]="currentQIndex >= totalQuestions"
                  class="btn-primary shine rounded-full px-14 py-5 text-2xl tracking-wide motion-safe:animate-glow-pulse disabled:animate-none">
            {{ currentQIndex >= totalQuestions ? 'FIN DEL JUEGO' : 'INICIAR PREGUNTA ▶' }}
          </button>

          @if (canFinish) {
            <!-- Ya no quedan preguntas: terminar junto a volver al panel -->
            <div class="flex flex-wrap items-center justify-center gap-4">
              <button (click)="onExit()" class="btn-ghost rounded-full px-8 py-3">
                  Salir al Panel
              </button>
              <button (click)="finishGame.emit()" class="btn-primary rounded-full px-8 py-3">
                  🏁 Terminar Juego
              </button>
            </div>
          } @else {
            <button (click)="onExit()" class="text-smoke/40 hover:text-smoke underline">
                Salir al Panel
            </button>
          }
        </div>

        <div class="w-full max-w-3xl mt-14">
          <app-motivation-quote size="lg" [intervalMs]="9000"></app-motivation-quote>
        </div>
      </div>
    }

    <!-- ESTADO: PREGUNTA -->
    @if (gameState === 'QUESTION' && currentQuestion) {
      <div class="h-full flex flex-col pt-24 pb-8 px-8">
        <div class="flex items-center gap-5 mb-8">
          <div class="flex-1 h-5 bg-surface rounded-full overflow-hidden border border-surface-border">
            <div class="h-full rounded-full transition-all duration-1000 ease-linear"
                 [ngClass]="isUrgent ? 'bg-raspberry' : 'bg-gradient-to-r from-amber to-amber-light'"
                 [style.width.%]="(timeLeft / timerDuration) * 100"></div>
          </div>
          <div class="w-24 h-24 shrink-0 rounded-full flex items-center justify-center text-4xl font-black tabular-nums border-4 transition-colors"
               [ngClass]="isUrgent ? 'border-raspberry text-raspberry motion-safe:animate-timer-urgent' : 'border-amber text-amber'">
            {{ timeLeft }}
          </div>
        </div>

        <h2 class="text-5xl font-black text-center mb-10 leading-tight motion-safe:animate-scale-in">{{ currentQuestion.t }}</h2>

        <div class="grid grid-cols-2 gap-6 flex-1 min-h-0">
           @for (opt of currentQuestion.options; track $index; let i = $index) {
              <div class="rounded-3xl flex items-center p-8 text-4xl font-bold shadow-2xl motion-safe:animate-pop-in"
                   [ngClass]="[getOptionColor(i), getOptionKey(i), getOptionText(i)]"
                   [style.animation-delay.ms]="150 + i * 120">
                  <span class="mr-6 opacity-70">{{ getOptionSymbol(i) }}</span>
                  <span>{{ opt }}</span>
              </div>
           }
        </div>
      </div>
    }

    <!-- ESTADO: RESULTADO -->
    @if (gameState === 'RESULT') {
      <div class="absolute inset-0 z-50 bg-navy/95 grid-pattern flex flex-col items-center justify-center p-8 motion-safe:animate-fade-in">
        @if (roundWinners.length > 0) {
          <app-confetti [count]="90"></app-confetti>
        }
        <h2 class="text-3xl text-smoke/50 mb-6 uppercase tracking-[0.3em] font-bold">Respuesta correcta</h2>

        @if (currentQuestion && correctAnswerIdx >= 0) {
           <div class="flex items-center gap-5 text-6xl font-black mb-12 px-10 py-6 rounded-3xl motion-safe:animate-pop-in"
                [ngClass]="[getOptionColor(correctAnswerIdx), getOptionText(correctAnswerIdx)]"
                style="box-shadow: 0 0 80px rgba(243, 156, 18, 0.45);">
              <span class="opacity-70">{{ getOptionSymbol(correctAnswerIdx) }}</span>
              {{ currentQuestion.options[correctAnswerIdx] }}
           </div>
        }

        @if (roundWinners.length > 0) {
            <h3 class="text-4xl text-amber font-black mb-8 text-center motion-safe:animate-float">🏆 ¡GANADORES DE PREMIO FLASH! 🏆</h3>
            <div class="flex flex-wrap justify-center gap-6">
                @for (w of roundWinners; track w.id; let i = $index) {
                    <div class="motion-safe:animate-pop-in" [style.animation-delay.ms]="400 + i * 180">
                      <div class="relative bg-smoke text-navy p-6 rounded-3xl text-center min-w-[220px] border-4 border-amber motion-safe:animate-glow-amber">
                        <div class="absolute -top-4 left-1/2 -translate-x-1/2 bg-raspberry text-smoke text-sm font-black px-3 py-1 rounded-full shadow">#{{ i + 1 }}</div>
                        <div class="text-7xl mb-2">{{ w.avatar }}</div>
                        <div class="text-2xl font-black">{{ w.name }}</div>
                        <div class="text-lg text-raspberry font-bold font-mono mt-1">{{ w.extra }}</div>
                      </div>
                    </div>
                }
            </div>
        } @else {
            <div class="text-2xl text-smoke/50 mb-8">Nadie ganó premio inmediato en esta ronda</div>
        }

        <button (click)="onNextPhase()" class="btn-ghost rounded-full mt-12 px-10 py-3 text-lg">
            Siguiente →
        </button>
      </div>
    }
    <!-- ESTADO: FINISHED -->
    @if (gameState === 'FINISHED') {
      <div class="h-full flex flex-col items-center justify-center">
        <div class="text-9xl mb-6 motion-safe:animate-pop-in">🏁</div>
        <h1 class="text-7xl font-black mb-6 text-gradient motion-safe:animate-fade-up">
          JUEGO TERMINADO
        </h1>
        <div class="text-3xl text-smoke/60 mb-12 motion-safe:animate-fade-up delay-2">
          ¡Gracias por jugar!
        </div>
        <button (click)="onExit()" class="btn-amber rounded-full px-12 py-4 text-2xl">
            Salir al Panel
        </button>
      </div>
    }
  `
})
export class HostQuestionComponent implements OnInit, OnDestroy {
    @Input() gameState: 'WAITING' | 'QUESTION' | 'RESULT' | 'FINISHED' = 'WAITING';
    @Input() currentQuestion: any = null;
    @Input() currentQIndex: number = 0;
    @Input() totalQuestions: number = 0;
    @Input() leaderboard: any[] = [];
    @Input() roundWinners: any[] = [];
    @Input() correctAnswerIdx: number = -1;
    @Input() timerDuration: number = 25;
    /** Ya no quedan preguntas: mostrar "Terminar Juego" junto a "Salir al Panel" */
    @Input() canFinish = false;

    @Output() startQuestion = new EventEmitter<void>();
    @Output() nextPhase = new EventEmitter<void>();
    @Output() exit = new EventEmitter<void>();
    @Output() timeExpired = new EventEmitter<void>();
    @Output() finishGame = new EventEmitter<void>();

    timeLeft: number = 0;
    timerInterval: any;

    ngOnInit() {
        this.timeLeft = this.timerDuration;
        if (this.gameState === 'QUESTION') {
            this.startTimer();
        }
    }

    ngOnChanges(changes: any) {
        if (changes.gameState && changes.gameState.currentValue === 'QUESTION') {
            this.startTimer();
        }
        if (changes.gameState && changes.gameState.currentValue === 'RESULT') {
            this.stopTimer();
        }
    }

    ngOnDestroy() {
        this.stopTimer();
    }

    startTimer() {
        this.timeLeft = this.timerDuration;
        this.stopTimer();

        this.timerInterval = setInterval(() => {
            this.timeLeft--;
            if (this.timeLeft <= 0) {
                this.stopTimer();
                this.timeExpired.emit();
            }
        }, 1000);
    }

    stopTimer() {
        if (this.timerInterval) clearInterval(this.timerInterval);
    }

    onStartQuestion() {
        this.startQuestion.emit();
    }

    onNextPhase() {
        this.nextPhase.emit();
    }

    onExit() {
        this.exit.emit();
    }

    /** Últimos 5 segundos: el temporizador pasa a frambuesa y parpadea */
    get isUrgent(): boolean {
        return this.timeLeft <= 5;
    }

    getOptionColor(index: number) {
        return ANSWER_STYLES[index % ANSWER_STYLES.length].bg;
    }

    getOptionText(index: number) {
        return ANSWER_STYLES[index % ANSWER_STYLES.length].text;
    }

    getOptionKey(index: number) {
        return ANSWER_STYLES[index % ANSWER_STYLES.length].key;
    }

    getOptionSymbol(index: number) {
        return ANSWER_STYLES[index % ANSWER_STYLES.length].symbol;
    }
}
