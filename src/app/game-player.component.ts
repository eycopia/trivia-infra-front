import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SocketService } from './services/socket.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { storage } from './services/storage';
import { MotivationQuoteComponent } from './components/motivation-quote.component';
import { ConfettiComponent } from './components/confetti.component';
import { ANSWER_STYLES } from './components/answer-styles';


/** Si no llega la confirmación del servidor en este tiempo, ofrecer reintentar */
const JOIN_TIMEOUT_MS = 8000;

@Component({
  selector: 'app-game-player',
  standalone: true,
  imports: [CommonModule, MotivationQuoteComponent, ConfettiComponent],
  template: `
    <div class="app-bg h-screen h-dvh flex flex-col overflow-hidden select-none">

      <!-- Header -->
      <!-- "Inicio" al centro exacto; los dos laterales miden lo mismo y centran su contenido -->
      <div class="bg-surface/90 border-b border-surface-border px-2 py-2.5 flex items-center gap-2 shadow-lg shadow-black/20 z-10 safe-top">
        <div class="flex-1 basis-0 min-w-0 flex items-center justify-center gap-2">
           <span class="text-xl bg-smoke/10 w-9 h-9 flex items-center justify-center rounded-full shrink-0">{{ myAvatar || '👤' }}</span>
           <div class="min-w-0 text-smoke font-bold text-sm truncate">{{ myName }}</div>
        </div>
        <button (click)="goToHome()" class="shrink-0 flex items-center justify-center gap-1.5 active:scale-95 transition">
           <span class="text-lg bg-smoke/10 w-9 h-9 flex items-center justify-center rounded-full shrink-0">🏠</span>
           <span class="text-smoke font-bold text-sm">Inicio</span>
        </button>
        <div class="flex-1 basis-0 min-w-0 flex items-center justify-center">
          @if (joined && connected) {
            <div class="chip px-2 text-[11px] bg-raspberry/15 text-raspberry-light border-raspberry/40 font-mono shrink-0">
              <span class="relative flex w-2 h-2">
                <span class="absolute inset-0 rounded-full bg-raspberry motion-safe:animate-ping"></span>
                <span class="relative w-2 h-2 rounded-full bg-raspberry"></span>
              </span>
              EN VIVO
            </div>
          } @else {
            <div class="chip px-2 text-[11px] bg-amber/15 text-amber-light border-amber/40 font-mono shrink-0">
              <span class="w-2 h-2 rounded-full bg-amber motion-safe:animate-pulse"></span>
              CONECTANDO
            </div>
          }
        </div>
      </div>

      <!-- Nombre del juego, justo debajo del nav -->
      <h1 class="px-4 pt-3 text-center text-smoke font-extrabold text-xl leading-snug line-clamp-2 break-words shrink-0">{{ gameTitle || 'Juego' }}</h1>

      <!-- Botón para volver a la lista de juegos -->
      <ng-template #homeButton>
        <button (click)="goToHome()" class="btn-ghost rounded-full px-6 py-3 mt-8">
          <span class="text-lg leading-none">←</span> Regresar al inicio
        </button>
      </ng-template>

      <ng-template #quote>
        <div class="w-full mt-8 px-1">
          <app-motivation-quote></app-motivation-quote>
        </div>
      </ng-template>

      <!-- Contenido con scroll propio (en iPhone 100vh es más alto que lo visible) -->
      <div class="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col safe-bottom">

      <!-- Problema de conexión: ofrecer reintentar en lugar de esperar para siempre -->
      @if (joinSlow && !joined) {
        <div class="mx-4 mt-3 p-3 rounded-xl bg-amber/15 border border-amber/40 text-sm text-smoke flex items-center gap-3 motion-safe:animate-scale-in" role="alert">
          <span class="text-xl">📡</span>
          <span class="flex-1">No logramos conectarte al juego. Revisa tu conexión a internet.</span>
          <button (click)="retry()" class="btn-amber text-sm px-3 py-1.5 shrink-0">Reintentar</button>
        </div>
      }

      @if (status === 'WAITING') {
        <div class="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div class="relative w-28 h-28 mb-6 motion-safe:animate-pop-in">
            <span class="absolute inset-0 rounded-full border-2 border-amber/50 motion-safe:animate-ripple"></span>
            <span class="absolute inset-0 rounded-full border-2 border-raspberry/50 motion-safe:animate-ripple" style="animation-delay: 1.2s"></span>
            <span class="relative w-full h-full rounded-full bg-gradient-to-br from-surface-light to-surface border border-surface-border flex items-center justify-center text-5xl shadow-xl">
              <span class="motion-safe:animate-float">{{ myAvatar || '⏳' }}</span>
            </span>
          </div>
          <h2 class="text-2xl font-black text-smoke mb-2 motion-safe:animate-fade-up">{{ joined ? '¡Estás dentro!' : 'Conectando al juego…' }}</h2>
          <p class="text-smoke/60 motion-safe:animate-fade-up delay-2">
            El juego aún no ha iniciado, espera a que el organizador lo inicie.<br/>
            <span class="text-smoke/40 text-sm">Revisa que no estés en el juego equivocado.</span>
          </p>
          <ng-container *ngTemplateOutlet="quote"></ng-container>
          <ng-container *ngTemplateOutlet="homeButton"></ng-container>
        </div>
      }

      @if (status === 'RESULT' || status === 'FINISHED') {
        <div class="flex-1 flex flex-col items-center justify-center p-6 text-center">
          @if (won) {
            <app-confetti [count]="70"></app-confetti>
            <div class="text-8xl mb-4 motion-safe:animate-pop-in">🏆</div>
            <div class="motion-safe:animate-scale-in">
              <div class="px-5 py-4 rounded-2xl bg-gradient-to-br from-amber to-amber-light text-navy font-black text-2xl shadow-2xl motion-safe:animate-glow-amber">
                {{ resultMessage }}
              </div>
            </div>
          } @else if (status === 'FINISHED') {
            <div class="text-7xl mb-5 motion-safe:animate-pop-in">🏁</div>
            <h2 class="text-3xl text-smoke font-black mb-2 motion-safe:animate-fade-up">Juego terminado</h2>
            <p class="text-smoke/60 motion-safe:animate-fade-up delay-2">{{ resultMessage }}</p>
          } @else {
            <div class="text-7xl mb-5 motion-safe:animate-float">👀</div>
            <h2 class="text-2xl text-smoke font-black mb-2 motion-safe:animate-fade-up">Mira la pantalla</h2>
            @if (resultMessage) {
              <span class="text-amber font-bold block mb-2 text-xl motion-safe:animate-pop-in">{{ resultMessage }}</span>
            }
            <p class="text-smoke/50 motion-safe:animate-fade-up delay-2">Esperando indicaciones del organizador...</p>
          }
          <ng-container *ngTemplateOutlet="quote"></ng-container>
          <ng-container *ngTemplateOutlet="homeButton"></ng-container>
        </div>
      }

      <!-- ENVIADO -->
      @if (status === 'ANSWER_SENT') {
        <div class="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div class="text-7xl mb-5 motion-safe:animate-launch">🚀</div>
          <h2 class="text-3xl text-smoke font-black mb-2 motion-safe:animate-fade-up">¡Respuesta enviada!</h2>
          @if (sentAnswerIdx !== null) {
            <div class="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-bold mb-2 motion-safe:animate-scale-in delay-2"
                 [ngClass]="[answerStyles[sentAnswerIdx].bg, answerStyles[sentAnswerIdx].text]">
              <span>{{ answerStyles[sentAnswerIdx].symbol }}</span>
              <span class="max-w-[14rem] truncate">{{ currentOptions[sentAnswerIdx] }}</span>
            </div>
          }
          <p class="text-smoke/50 motion-safe:animate-fade-up delay-3">Ahora cruza los dedos 🤞</p>
          <ng-container *ngTemplateOutlet="quote"></ng-container>
          <ng-container *ngTemplateOutlet="homeButton"></ng-container>
        </div>
      }

      <!-- PREGUNTA ACTIVA (BOTONES) -->
      @if (status === 'QUESTION') {
        <div class="flex-1 flex flex-col px-4 pt-3 pb-4">
          @if (currentQuestionText) {
            <div class="mb-4 p-4 panel motion-safe:animate-scale-in">
                <h2 class="text-lg text-smoke font-bold text-center leading-snug">{{ currentQuestionText }}</h2>
            </div>
          }

          <div class="grid grid-cols-1 gap-3.5 pb-2">
            @for (opt of currentOptions; track $index; let i = $index) {
              @if (i < answerStyles.length) {
                <button (click)="submitAnswer(i)"
                        class="answer-btn min-h-[72px] active:shadow-none motion-safe:animate-fade-up"
                        [ngClass]="[answerStyles[i].bg, answerStyles[i].key, answerStyles[i].text]"
                        [style.animation-delay.ms]="i * 70">
                  <span class="text-2xl mr-4 shrink-0 w-8 text-center">{{ answerStyles[i].symbol }}</span>
                  <span class="text-lg font-bold leading-tight break-words">{{ opt }}</span>
                </button>
              }
            }
          </div>
        </div>
      }

      </div>
    </div>
  `
})
export class GamePlayerComponent implements OnInit, OnDestroy {
  private socketService = inject(SocketService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  status: 'WAITING' | 'QUESTION' | 'ANSWER_SENT' | 'RESULT' | 'FINISHED' = 'WAITING';
  myName: string = '';
  myAvatar: string = '';
  gameTitle: string = '';
  resultMessage: string = '';
  won = false;
  gameId: string | null = null;
  currentQuestionText: string = '';
  currentOptions: string[] = [];
  sentAnswerIdx: number | null = null;
  readonly answerStyles = ANSWER_STYLES;

  /** El servidor confirmó la unión (JOIN_ACK) */
  joined = false;
  connected = false;
  /** La unión está tardando: mostrar "Reintentar" */
  joinSlow = false;

  private subscriptions: Subscription[] = [];
  private revealTimer: any = null;
  private joinTimer: any = null;
  private pendingAnswerIdx: number | null = null;

  constructor() {
    this.myName = storage.get('player_name') || 'Jugador';
    this.myAvatar = storage.get('player_avatar') || '';
  }

  ngOnInit() {
    // gameId de la ruta (funciona al recargar la página) o del último juego elegido
    const gameId = this.route.snapshot.paramMap.get('gameId') || storage.get('game_id');
    const name = storage.get('player_name');
    const extra = storage.get('player_extra');
    const avatar = storage.get('player_avatar') || '';

    if (!name || !extra || extra.replace(/\s+/g, '').length < 4) {
      this.router.navigate(['/']);
      return;
    }
    if (!gameId) {
      this.router.navigate(['/games']);
      return;
    }
    // Título guardado al elegir el juego (solo si es el mismo); el servidor lo confirma en JOIN_ACK
    if (storage.get('game_id') === gameId) {
      this.gameTitle = storage.get('game_title') || '';
    }
    this.gameId = gameId;
    storage.set('game_id', gameId);

    this.connected = this.socketService.connected;
    this.listen('connect', () => this.connected = true);
    this.listen('disconnect', () => {
      this.connected = false;
      this.joined = false;
      this.startJoinTimer();
    });

    this.listen<any>('JOIN_ACK', (ack) => {
      this.joined = true;
      this.joinSlow = false;
      this.clearJoinTimer();
      // El servidor confirma la identidad normalizada (mayúsculas)
      storage.set('player_id', ack.playerId);
      storage.set('player_name', ack.name);
      storage.set('player_extra', ack.extra);
      this.myName = ack.name;
      if (ack.gameTitle) {
        this.gameTitle = ack.gameTitle;
        storage.set('game_title', ack.gameTitle);
      }
    });

    // Datos no aceptados → volver al formulario mostrando el motivo (sin borrar lo escrito)
    this.listen<any>('JOIN_REJECTED', (res) => this.changeData(res?.message));
    // Juego inexistente → volver a la lista de juegos
    this.listen<any>('ERROR', () => {
      this.socketService.leaveGame();
      storage.remove('game_id');
      this.router.navigate(['/games']);
    });

    // 1. Nueva pregunta inicia -> Mostrar botones
    this.listen<any>('NEW_QUESTION', (q) => {
      this.clearRevealTimer();
      this.status = 'QUESTION';
      this.resultMessage = '';
      this.won = false;
      this.sentAnswerIdx = null;
      this.pendingAnswerIdx = null;
      this.currentQuestionText = q.t;
      this.currentOptions = q.options || [];

      if (navigator.vibrate) navigator.vibrate(200);
    });

    // Escuchar actualizaciones de estado general (WAITING, FINISHED)
    this.listen<any>('GAME_STATUS', (st) => {
      if (st.status === 'FINISHED') {
        this.status = 'FINISHED';
        if (!this.resultMessage) {
          this.resultMessage = "Gracias por participar.";
        }
      } else if (st.status === 'WAITING') {
        this.status = 'WAITING';
      }
    });

    // 2. Confirmación de que el server recibió mi clic -> Mostrar cohete
    this.listen('ANSWER_RECEIVED', () => {
      this.sentAnswerIdx = this.pendingAnswerIdx;
      this.status = 'ANSWER_SENT';
    });

    // 3. Resultados de pregunta
    this.listen<any>('ROUND_RESULTS', (res) => {
      if (this.status !== 'FINISHED') this.status = 'RESULT';
      this.won = this.amIWinner(res.roundWinners);
      this.resultMessage = this.won
        ? "¡GANASTE! VE POR TU PREMIO 🎁"
        : "¡Ronda finalizada!";
      this.currentQuestionText = '';
      if (this.won && navigator.vibrate) navigator.vibrate([100, 60, 100, 60, 300]);
    });

    // 4. Resultados del sorteo: se revelan cuando termina la animación del host
    this.listen<any>('LOTTERY_RESULTS', (res) => {
      if (this.status !== 'FINISHED') this.status = 'RESULT';
      this.currentQuestionText = '';
      this.resultMessage = '';
      this.won = false;

      const won = this.amIWinner(res.lotteryWinners);
      const delay = typeof res.revealInMs === 'number'
        ? res.revealInMs
        : (res.durationSeconds || 25) * 1000;

      this.clearRevealTimer();
      this.revealTimer = setTimeout(() => {
        this.won = won;
        this.resultMessage = won
          ? "¡GANASTE EL SORTEO! 🎁 VE POR TU PREMIO"
          : "Sorteo finalizado. ¡Suerte la próxima!";
        if (won && navigator.vibrate) navigator.vibrate([100, 60, 100, 60, 300]);
      }, delay);
    });

    // Unirse (y re-unirse solo tras reconexiones)
    this.socketService.joinGame({ gameId, name, extra, avatar });
    this.startJoinTimer();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(s => s.unsubscribe());
    this.subscriptions = [];
    this.clearRevealTimer();
    this.clearJoinTimer();
    this.socketService.leaveGame();
  }

  private listen<T>(event: string, handler: (data: T) => void) {
    this.subscriptions.push(this.socketService.fromEvent<T>(event).subscribe(handler));
  }

  private clearRevealTimer() {
    if (this.revealTimer) {
      clearTimeout(this.revealTimer);
      this.revealTimer = null;
    }
  }

  private startJoinTimer() {
    this.clearJoinTimer();
    this.joinTimer = setTimeout(() => {
      if (!this.joined) this.joinSlow = true;
    }, JOIN_TIMEOUT_MS);
  }

  private clearJoinTimer() {
    if (this.joinTimer) {
      clearTimeout(this.joinTimer);
      this.joinTimer = null;
    }
  }

  retry() {
    this.joinSlow = false;
    this.socketService.retryJoin();
    this.startJoinTimer();
  }

  private amIWinner(winners: any[] | undefined): boolean {
    const myId = this.socketService.socketId;
    const myPlayerId = storage.get('player_id');
    return (winners || []).some((w: any) =>
      (myPlayerId && w.playerId === myPlayerId) || (myId && w.id === myId)
    );
  }

  submitAnswer(idx: number) {
    if (this.status !== 'QUESTION' || !this.gameId) return;
    this.pendingAnswerIdx = idx;
    if (navigator.vibrate) navigator.vibrate(40);
    this.socketService.emit('SUBMIT_ANSWER', {
      gameId: this.gameId,
      answerIdx: idx
    });
  }

  /** Volver al formulario para corregir los datos (se conservan para editarlos) */
  changeData(reason?: string) {
    this.socketService.leaveGame();
    storage.remove('player_id');
    this.router.navigate(['/'], {
      state: { joinError: reason || 'No pudimos validar tus datos. Revísalos e inténtalo de nuevo.' }
    });
  }

  /** Volver a la lista de juegos (el jugador sigue inscrito en este juego) */
  goToHome() {
    this.router.navigate(['/games']);
  }
}
