import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SocketService } from './services/socket.service';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-game-player',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="h-screen bg-slate-900 flex flex-col font-sans overflow-hidden select-none">

      <!-- Header -->
      <div class="bg-slate-800/80 backdrop-blur px-3 py-3 flex justify-between items-center gap-2 shadow-md z-10">
        <div class="flex items-center gap-2 min-w-0 flex-1">
           <span class="text-xl bg-white/10 w-9 h-9 flex items-center justify-center rounded-full shrink-0">{{ myAvatar || '👤' }}</span>
           <div class="text-white font-bold text-base truncate">{{ myName }}</div>
        </div>
        <button (click)="goToHome()" class="flex items-center gap-1.5 shrink-0">
           <span class="text-xl bg-white/10 w-9 h-9 flex items-center justify-center rounded-full">🏠</span>
           <span class="text-white font-bold text-base">Inicio</span>
        </button>
        <div class="flex-1 flex justify-end">
          <div class="px-2 py-1 bg-indigo-500/20 text-indigo-300 rounded-full font-mono text-xs font-bold border border-indigo-500/30 shrink-0">
            EN VIVO
          </div>
        </div>
      </div>

      <!-- Nombre del juego, justo debajo del nav -->
      <h1 class="px-4 pt-4 text-center text-white font-extrabold text-2xl leading-snug line-clamp-2 break-words">{{ gameTitle || 'Juego' }}</h1>

      <!-- Botón para volver a la lista de juegos (debajo del texto de cada pantalla) -->
      <ng-template #homeButton>
        <button (click)="goToHome()"
                class="mt-10 flex items-center gap-2 bg-white/10 active:bg-white/20 text-white font-semibold rounded-full px-6 py-3 border border-white/15">
          <span class="text-lg leading-none">←</span> Regresar al inicio
        </button>
      </ng-template>

      <!-- LÓGICA DE ESTADOS CON @if -->

      @if (status === 'WAITING') {
        <div class="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <p class="animate-pulse">El juego aun no ha iniciado, espera a que el organizador lo inicie.. <br/>
          Revisa que no estes en el juego equivocado.</p>
          <ng-container *ngTemplateOutlet="homeButton"></ng-container>
        </div>
      }
      
      @if (status === 'RESULT' || status === 'FINISHED') {
        <div class="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div class="animate-pulse">
          @if (status === 'FINISHED') {
             <div class="text-7xl mb-6">🏁</div>
             <h2 class="text-3xl text-white font-bold mb-2">Juego Terminado</h2>
             <p class="text-slate-400 mb-4">{{ resultMessage }}</p>
          } @else {
             <div class="text-7xl mb-6">👀</div>
             <h2 class="text-2xl text-white font-bold mb-2">Mira la pantalla</h2>
             <p class="text-slate-400">
                @if (status === 'RESULT') {
                  <span class="text-yellow-400 font-bold block mb-2 text-xl">{{ resultMessage }}</span>
                }
                Esperando indicaciones del organizador...
             </p>
          }
          </div>
          <ng-container *ngTemplateOutlet="homeButton"></ng-container>
        </div>
      }

      <!-- 2. ENVIADO -->
      @if (status === 'ANSWER_SENT') {
        <div class="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900">
          <div class="text-7xl mb-6 animate-bounce">🚀</div>
          <h2 class="text-3xl text-white font-bold mb-2">¡Enviado!</h2>
          <p class="text-slate-400">Ahora cruza los dedos...</p>
          <ng-container *ngTemplateOutlet="homeButton"></ng-container>
        </div>
      }

      <!-- 3. PREGUNTA ACTIVA (BOTONES) -->
      @if (status === 'QUESTION') {
        <div class="flex-1 flex flex-col p-4 pb-8 h-full">
          
          <!-- Pregunta Texto -->
          @if (currentQuestionText) {
            <div class="mb-6 p-4 bg-slate-800 rounded-xl border border-slate-700 shadow-lg">
                <h2 class="text-xl text-white font-bold text-center">{{ currentQuestionText }}</h2>
            </div>
          }

          <div class="grid grid-cols-1 gap-4 flex-1 overflow-y-auto pb-4">
            <!-- Rojo -->
            <button (click)="submitAnswer(0)" class="active:scale-95 transition-transform bg-red-600 rounded-2xl shadow-[0_4px_0_rgb(153,27,27)] flex items-center justify-start p-4 min-h-[80px]">
                <span class="text-white text-3xl drop-shadow-md mr-4 shrink-0">▲</span>
                <span class="text-white text-lg font-bold text-left leading-tight break-words">{{ currentOptions[0] }}</span>
            </button>

            <!-- Azul -->
            <button (click)="submitAnswer(1)" class="active:scale-95 transition-transform bg-blue-600 rounded-2xl shadow-[0_4px_0_rgb(30,58,138)] flex items-center justify-start p-4 min-h-[80px]">
                <span class="text-white text-3xl drop-shadow-md mr-4 shrink-0">◆</span>
                <span class="text-white text-lg font-bold text-left leading-tight break-words">{{ currentOptions[1] }}</span>
            </button>

            <!-- Amarillo -->
            <button (click)="submitAnswer(2)" class="active:scale-95 transition-transform bg-yellow-500 rounded-2xl shadow-[0_4px_0_rgb(161,98,7)] flex items-center justify-start p-4 min-h-[80px]">
                <span class="text-white text-3xl drop-shadow-md mr-4 shrink-0">●</span>
                <span class="text-white text-lg font-bold text-left leading-tight break-words">{{ currentOptions[2] }}</span>
            </button>

            <!-- Verde -->
            <button (click)="submitAnswer(3)" class="active:scale-95 transition-transform bg-green-600 rounded-2xl shadow-[0_4px_0_rgb(21,128,61)] flex items-center justify-start p-4 min-h-[80px]">
                <span class="text-white text-3xl drop-shadow-md mr-4 shrink-0">■</span>
                <span class="text-white text-lg font-bold text-left leading-tight break-words">{{ currentOptions[3] }}</span>
            </button>
          </div>
        </div>
      }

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
  gameId: string | null = null;
  currentQuestionText: string = '';
  currentOptions: string[] = [];

  private subscriptions: Subscription[] = [];
  private revealTimer: any = null;

  constructor() {
    this.myName = localStorage.getItem('player_name') || 'Jugador';
    this.myAvatar = localStorage.getItem('player_avatar') || '';
  }

  ngOnInit() {
    // gameId de la ruta (funciona al recargar la página) o del último juego elegido
    const gameId = this.route.snapshot.paramMap.get('gameId') || localStorage.getItem('game_id');
    const name = localStorage.getItem('player_name');
    const extra = localStorage.getItem('player_extra');
    const avatar = localStorage.getItem('player_avatar') || '';

    if (!name || !extra || extra.replace(/\s+/g, '').length < 4) {
      this.router.navigate(['/']);
      return;
    }
    if (!gameId) {
      this.router.navigate(['/games']);
      return;
    }
    // Título guardado al elegir el juego (solo si es el mismo); el servidor lo confirma en JOIN_ACK
    if (localStorage.getItem('game_id') === gameId) {
      this.gameTitle = localStorage.getItem('game_title') || '';
    }
    this.gameId = gameId;
    localStorage.setItem('game_id', gameId);

    this.listen<any>('JOIN_ACK', (ack) => {
      // El servidor confirma la identidad normalizada (mayúsculas)
      localStorage.setItem('player_id', ack.playerId);
      localStorage.setItem('player_name', ack.name);
      localStorage.setItem('player_extra', ack.extra);
      this.myName = ack.name;
      if (ack.gameTitle) {
        this.gameTitle = ack.gameTitle;
        localStorage.setItem('game_title', ack.gameTitle);
      }
    });

    // Sin pantallas de advertencia para el jugador:
    // datos inválidos → volver al formulario; juego inexistente → volver a la lista de juegos
    this.listen<any>('JOIN_REJECTED', () => this.changeData());
    this.listen<any>('ERROR', () => {
      this.socketService.leaveGame();
      localStorage.removeItem('game_id');
      this.router.navigate(['/games']);
    });

    // 1. Nueva pregunta inicia -> Mostrar botones
    this.listen<any>('NEW_QUESTION', (q) => {
      this.clearRevealTimer();
      this.status = 'QUESTION';
      this.resultMessage = '';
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
      this.status = 'ANSWER_SENT';
    });

    // 3. Resultados de pregunta
    this.listen<any>('ROUND_RESULTS', (res) => {
      if (this.status !== 'FINISHED') this.status = 'RESULT';
      this.resultMessage = this.amIWinner(res.roundWinners)
        ? "¡GANASTE! VE POR TU PREMIO 🎁"
        : "¡Ronda finalizada!";
      this.currentQuestionText = '';
    });

    // 4. Resultados del sorteo: se revelan cuando termina la animación del host
    this.listen<any>('LOTTERY_RESULTS', (res) => {
      if (this.status !== 'FINISHED') this.status = 'RESULT';
      this.currentQuestionText = '';
      this.resultMessage = '';

      const won = this.amIWinner(res.lotteryWinners);
      const delay = typeof res.revealInMs === 'number'
        ? res.revealInMs
        : (res.durationSeconds || 25) * 1000;

      this.clearRevealTimer();
      this.revealTimer = setTimeout(() => {
        this.resultMessage = won
          ? "¡GANASTE EL SORTEO! 🎁 VE POR TU PREMIO"
          : "Sorteo finalizado. ¡Suerte la próxima!";
      }, delay);
    });

    // Unirse (y re-unirse solo tras reconexiones)
    this.socketService.joinGame({ gameId, name, extra, avatar });
  }

  ngOnDestroy() {
    this.subscriptions.forEach(s => s.unsubscribe());
    this.subscriptions = [];
    this.clearRevealTimer();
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

  private amIWinner(winners: any[] | undefined): boolean {
    const myId = this.socketService.socketId;
    const myPlayerId = localStorage.getItem('player_id');
    return (winners || []).some((w: any) =>
      (myPlayerId && w.playerId === myPlayerId) || (myId && w.id === myId)
    );
  }

  submitAnswer(idx: number) {
    if (this.status !== 'QUESTION' || !this.gameId) return;
    this.socketService.emit('SUBMIT_ANSWER', {
      gameId: this.gameId,
      answerIdx: idx
    });
  }

  changeData() {
    this.socketService.leaveGame();
    localStorage.removeItem('player_name');
    localStorage.removeItem('player_extra');
    localStorage.removeItem('player_id');
    this.router.navigate(['/']);
  }

  /** Volver a la lista de juegos (el jugador sigue inscrito en este juego) */
  goToHome() {
    this.router.navigate(['/games']);
  }
}
