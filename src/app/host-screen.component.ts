import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SocketService } from './services/socket.service';
import { ActivatedRoute, Router } from '@angular/router';
import { HostQuestionComponent } from './components/host-question.component';
import { HostLotteryComponent } from './components/host-lottery.component';
import { Subscription } from 'rxjs';
import { adminSession } from './services/auth';
import { MotivationService } from './services/motivation.service';

@Component({
  selector: 'app-host-screen',
  standalone: true,
  imports: [CommonModule, HostQuestionComponent, HostLotteryComponent],
  template: `
    <div class="app-bg grid-pattern h-screen h-dvh text-smoke overflow-hidden relative">

      <!-- Top Bar -->
      <div class="absolute top-0 w-full px-6 py-4 flex justify-between items-center z-10 bg-navy/60 border-b border-surface-border/60"
           style="-webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);">
        <div class="flex items-center gap-3">
          <span class="w-10 h-10 rounded-xl bg-gradient-to-br from-raspberry to-amber flex items-center justify-center text-xl shadow-lg shadow-raspberry/30">🏆</span>
          <span class="text-xl font-black tracking-wide text-gradient">TRIVIA INFRA</span>
        </div>
        <div class="flex items-center gap-3 text-xl bg-surface border border-surface-border px-5 py-1.5 rounded-full shadow-lg">
          <span class="relative flex w-3 h-3">
            <span class="absolute inset-0 rounded-full bg-raspberry motion-safe:animate-ping"></span>
            <span class="relative w-3 h-3 rounded-full bg-raspberry"></span>
          </span>
          @for (c of [playerCount]; track c) {
            <span class="font-black tabular-nums text-amber inline-block motion-safe:animate-pop-in">{{ playerCount }}</span>
          }
          <span>inscritos</span>
          <span class="text-smoke/50 text-base">· {{ connectedCount }} conectados</span>
        </div>
      </div>

      @if (gameKind === 'questions') {
          <app-host-question
              [gameState]="gameState"
              [currentQuestion]="currentQuestion"
              [currentQIndex]="currentQIndex"
              [totalQuestions]="questionsList.length"
              [leaderboard]="leaderboard"
              [roundWinners]="roundWinners"
              [correctAnswerIdx]="correctAnswerIdx"
              [timerDuration]="questionDuration"
              [canFinish]="gameState !== 'FINISHED' && currentQIndex >= questionsList.length"
              (startQuestion)="startNextQuestion()"
              (nextPhase)="nextPhase()"
              (exit)="exitGame()"
              (finishGame)="finishGame()"
              (timeExpired)="closeQuestionManually()">
          </app-host-question>
      }

      @if (gameKind === 'lottery') {
          <app-host-lottery
              [lotteryState]="lotteryState"
              [lotteryWinners]="lotteryWinners"
              [allPlayersForLottery]="allPlayersForLottery"
              [timerDuration]="lotteryDuration"
              (startLottery)="startLottery()"
              [canFinish]="gameState !== 'FINISHED'"
              (finishLottery)="finishLottery()"
              (exit)="exitGame()"
              (finishGame)="finishGame()">
          </app-host-lottery>
      }
    </div>
  `
})
export class HostScreenComponent implements OnInit, OnDestroy {
  private socketService = inject(SocketService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private motivation = inject(MotivationService);

  playerCount = 0;
  connectedCount = 0;
  gameId: string | null = null;
  gameKind: 'questions' | 'lottery' = 'questions';

  // Estado compartido
  gameState: 'WAITING' | 'QUESTION' | 'RESULT' | 'FINISHED' = 'WAITING';
  questionDuration = 25;
  lotteryDuration = 25;

  // Estado Questions
  currentQuestion: any = null;
  roundWinners: any[] = [];
  leaderboard: any[] = [];
  correctAnswerIdx: number = -1;
  questionsList: any[] = [];
  currentQIndex = 0;

  // Estado Lottery
  lotteryState: 'WAITING' | 'RUNNING' | 'RESULT' = 'WAITING';
  lotteryWinners: any[] = [];
  allPlayersForLottery: any[] = [];

  private routeSubscription: Subscription | null = null;
  private socketSubscriptions: Subscription[] = [];
  private stopReconnect: (() => void) | null = null;

  ngOnInit() {
    // Frases de motivación para el lobby proyectado
    this.motivation.refresh();

    // Si la laptop pierde la conexión, se pierden las salas: volver a inicializar
    this.stopReconnect = this.socketService.onReconnect(() => this.initGame());

    // Escuchar cambios en la ruta para reiniciar el juego si cambia el ID
    this.routeSubscription = this.route.paramMap.subscribe(params => {
      const newGameId = params.get('gameId');
      if (newGameId && newGameId !== this.gameId) {
        this.gameId = newGameId;
        this.resetState();
        this.setupSocketListeners(); // Re-setup listeners for the new game
        this.initGame();
      } else if (!newGameId) {
        this.router.navigate(['/admin/create-game']);
      }
    });
  }

  ngOnDestroy() {
    if (this.routeSubscription) {
      this.routeSubscription.unsubscribe();
    }
    this.clearSocketSubscriptions();
    if (this.stopReconnect) this.stopReconnect();
  }

  clearSocketSubscriptions() {
    this.socketSubscriptions.forEach(sub => sub.unsubscribe());
    this.socketSubscriptions = [];
  }

  resetState() {
    this.gameState = 'WAITING';
    this.gameKind = 'questions'; // Default, se actualizará con sync
    this.currentQuestion = null;
    this.roundWinners = [];
    this.leaderboard = [];
    this.correctAnswerIdx = -1;
    this.questionsList = [];
    this.currentQIndex = 0;

    this.lotteryState = 'WAITING';
    this.lotteryWinners = [];
    this.allPlayersForLottery = [];
    this.playerCount = 0;
    this.connectedCount = 0;
  }

  initGame() {
    if (!this.gameId) return;
    const token = adminSession.token();
    this.socketService.emit('ADMIN_INIT_GAME', { token, gameId: this.gameId });
  }

  setupSocketListeners() {
    this.clearSocketSubscriptions(); // Clean up previous listeners

    // Escuchar Sincronización de Estado
    this.socketSubscriptions.push(
      this.socketService.fromEvent<any>('GAME_STATE_SYNC').subscribe(state => {
        if (state.durations) {
          this.questionDuration = state.durations.question || 25;
          this.lotteryDuration = state.durations.lottery || 25;
        }
        this.playerCount = state.playerCount;
        this.connectedCount = state.connectedCount ?? state.playerCount;
        if (state.players && this.lotteryState === 'WAITING') {
          this.allPlayersForLottery = state.players;
        }

        // Una re-sincronización (p. ej. tras reconexión) no debe cortar la animación del sorteo
        if (this.lotteryState === 'RUNNING') return;

        this.gameState = state.status;

        if (state.gameSettings) {
          this.gameKind = state.gameSettings.game_kind || 'questions';
        }

        if (this.gameState === 'WAITING') {
          this.currentQIndex = state.currentQIndex + 1;
        } else {
          this.currentQIndex = state.currentQIndex;
        }

        this.questionsList = state.questions || [];

        if (state.currentQuestion) {
          this.currentQuestion = state.currentQuestion;
        }

        if (this.gameState === 'RESULT' && state.lastRoundResult) {
          if (state.lastRoundResult.isLottery) {
            this.gameKind = 'lottery';
            this.lotteryWinners = state.lastRoundResult.lotteryWinners;
            if (state.lastRoundResult.playersPool) this.allPlayersForLottery = state.lastRoundResult.playersPool;
            this.lotteryState = 'RESULT';
          } else {
            this.correctAnswerIdx = state.lastRoundResult.correctIdx;
            this.roundWinners = state.lastRoundResult.roundWinners;
          }
        }
      })
    );

    // Escuchar actualizaciones
    this.socketSubscriptions.push(
      this.socketService.fromEvent<number>('PLAYERS_UPDATE').subscribe(c => this.playerCount = c)
    );

    // Lista de inscritos (solo para el host), alimenta la animación del sorteo
    this.socketSubscriptions.push(
      this.socketService.fromEvent<any>('PLAYERS_LIST').subscribe(list => {
        this.playerCount = list.total;
        this.connectedCount = list.connected;
        // También durante la animación: quien se une tarde aparece en pantalla como los demás
        // (es solo visual; el ganador ya se eligió al iniciar el sorteo)
        if (this.lotteryState === 'WAITING' || this.lotteryState === 'RUNNING') {
          this.allPlayersForLottery = list.players || [];
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.fromEvent<any>('ADMIN_ERROR').subscribe(err => {
        // La pantalla del host se proyecta al público: sin advertencias, solo consola
        console.warn('[host]', err?.message);
        // Si el sorteo falló, volver a la pantalla de inicio del sorteo
        if (this.gameKind === 'lottery' && this.lotteryState === 'RUNNING') {
          this.lotteryState = 'WAITING';
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.fromEvent<any>('NEW_QUESTION').subscribe(q => {
        this.currentQuestion = q;
        this.gameState = 'QUESTION';
      })
    );

    this.socketSubscriptions.push(
      this.socketService.fromEvent<any>('ROUND_RESULTS').subscribe(res => {
        this.gameState = 'RESULT';
        this.correctAnswerIdx = res.correctIdx;
        this.roundWinners = res.roundWinners;
      })
    );

    this.socketSubscriptions.push(
      this.socketService.fromEvent<any>('LOTTERY_RESULTS').subscribe(res => {
        // La animación ya corre desde startLottery(); aquí solo guardamos el resultado
        this.lotteryWinners = res.lotteryWinners;
        if (res.playersPool) {
          this.allPlayersForLottery = res.playersPool;
        }
        if (res.durationSeconds) {
          this.lotteryDuration = res.durationSeconds;
        }
      })
    );

    this.socketSubscriptions.push(
      this.socketService.fromEvent<any[]>('LEADERBOARD_UPDATE').subscribe(l => {
        this.leaderboard = l;
      })
    );
  }

  // --- ACCIONES DEL ADMIN ---

  startNextQuestion() {
    if (this.currentQIndex >= this.questionsList.length) return;

    const token = adminSession.token();
    this.socketService.emit('ADMIN_START_QUESTION', {
      token,
      gameId: this.gameId,
      qIndex: this.currentQIndex
    });

    // Limpiezas locales
    this.correctAnswerIdx = -1;
    this.roundWinners = [];
  }

  closeQuestionManually() {
    const token = adminSession.token();
    this.socketService.emit('ADMIN_CLOSE_QUESTION', { token, gameId: this.gameId });
  }

  nextPhase() {
    this.currentQIndex++;
    this.gameState = 'WAITING';
    this.currentQuestion = null;
  }

  startLottery() {
    const token = adminSession.token();
    this.socketService.emit('ADMIN_START_LOTTERY', { token, gameId: this.gameId });
    this.lotteryState = 'RUNNING';
  }

  finishLottery() {
    this.lotteryState = 'RESULT';
    this.gameState = 'RESULT';
  }

  finishGame() {
    if (!confirm('¿Estás seguro de terminar el juego? Los jugadores verán sus resultados finales.')) return;

    const token = adminSession.token();
    this.socketService.emit('ADMIN_FINISH_GAME', { token, gameId: this.gameId });
    this.router.navigate(['/admin/games']);
  }

  exitGame() {
    this.router.navigate(['/admin/games']);
  }
}
