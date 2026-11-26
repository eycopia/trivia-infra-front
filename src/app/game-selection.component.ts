import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { SocketService } from './services/socket.service';
import { environment } from '../environments/environment';
import { storage } from './services/storage';
import { playerProfile } from './services/player-profile';
import { adminSession, staffSession } from './services/auth';
import { AdminLobbyComponent } from './admin-lobby.component';
import { MotivationService } from './services/motivation.service';

@Component({
  selector: 'app-game-selection',
  standalone: true,
  imports: [CommonModule, AdminLobbyComponent],
  template: `
    @if (isAdmin) {
      <!-- Vista del administrador (juegos + QR + robot). @defer: se descarga aparte,
           los celulares de los jugadores nunca bajan este código -->
      @defer (on immediate) {
        <app-admin-lobby
            [games]="visibleGames()"
            [loading]="loading"
            [playerName]="playerName"
            [playerExtra]="playerExtra"
            [playerAvatar]="playerAvatar"
            (join)="selectGame($event)"
            (logout)="logout()">
        </app-admin-lobby>
      } @placeholder {
        <div class="app-bg min-h-screen min-h-dvh"></div>
      }
    } @else {
    <div class="app-bg grid-pattern min-h-screen min-h-dvh flex flex-col items-center px-4 py-5 safe-bottom">
      <!-- Header con info del jugador y logout -->
      <div class="w-full max-w-4xl mb-6 flex justify-between items-center panel px-3 py-3 motion-safe:animate-fade-in">
        <div class="flex items-center gap-3 min-w-0">
          <span class="text-3xl w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-gradient-to-br from-raspberry/30 to-amber/30 border border-amber/30">{{ playerAvatar }}</span>
          <div class="min-w-0">
            <div class="text-smoke font-extrabold truncate">{{ playerName }}</div>
            <div class="text-smoke/50 text-xs font-mono tracking-wider truncate">{{ playerExtra }}</div>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          @if (isStaff) {
            <button (click)="goToStaffPanel()" class="btn-amber text-sm" title="Ver ganadores y entregar premios">
              🎁 <span class="hidden sm:inline">Entregar premios</span><span class="sm:hidden">Premios</span>
            </button>
          }
          <button (click)="logout()" class="btn-danger text-sm">
            Salir
          </button>
        </div>
      </div>

      <div class="text-center mb-8 motion-safe:animate-fade-up">
        <h2 class="text-3xl sm:text-4xl font-black text-smoke">
          Feliz Navidad <span class="inline-block motion-safe:animate-float">🎄</span>
        </h2>
        <p class="text-smoke/60 mt-2 max-w-md mx-auto">Valoramos tu pasión y dedicación diaria a nuestra área.</p>
      </div>

      <div class="w-full max-w-4xl">
        <div class="flex items-center gap-2 mb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber/80">
          <span class="w-2 h-2 rounded-full bg-raspberry motion-safe:animate-pulse"></span> Juegos disponibles
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          @if (loading) {
            @for (s of [1, 2, 3]; track s) {
              <div class="panel p-6 h-32 animate-pulse">
                <div class="h-5 w-2/3 bg-smoke/10 rounded mb-3"></div>
                <div class="h-3 w-full bg-smoke/5 rounded mb-2"></div>
                <div class="h-3 w-1/2 bg-smoke/5 rounded"></div>
              </div>
            }
          } @else if (visibleGames().length === 0) {
            <div class="col-span-full panel p-8 text-center motion-safe:animate-fade-up">
              <div class="text-5xl mb-3 motion-safe:animate-float">⏳</div>
              <p class="text-smoke font-bold">Aún no hay juegos abiertos</p>
              <p class="text-smoke/50 text-sm mt-1">Esta lista se actualiza sola cuando el organizador abra uno.</p>
            </div>
          } @else {
            @for (game of visibleGames(); track game.id; let i = $index) {
              <button type="button" (click)="selectGame(game)"
                   class="game-card group panel text-left p-5 relative overflow-hidden transition duration-300
                          hover:-translate-y-1 hover:border-amber/60 hover:shadow-amber/10 active:scale-[0.98]
                          motion-safe:animate-fade-up"
                   [style.animation-delay.ms]="i * 80">
                <div class="absolute inset-x-0 top-0 h-1"
                     [ngClass]="game.game_kind === 'lottery' ? 'bg-gradient-to-r from-amber to-amber-light' : 'bg-gradient-to-r from-raspberry to-amber'"></div>
                <div class="flex items-start justify-between gap-3">
                  <h2 class="text-xl font-extrabold text-smoke mb-1 group-hover:text-amber transition-colors">{{ game.title }}</h2>
                  <span class="text-3xl shrink-0 transition-transform duration-300 group-hover:scale-125 group-hover:rotate-6">
                    {{ game.game_kind === 'lottery' ? '🎲' : '🧠' }}
                  </span>
                </div>
                @if (game.description) {
                  <p class="text-smoke/60 text-sm line-clamp-3">{{ game.description }}</p>
                }
                <div class="mt-4 flex items-center justify-between">
                  <span class="chip"
                        [ngClass]="game.game_kind === 'lottery' ? 'bg-amber/15 border-amber/40 text-amber-light' : 'bg-raspberry/15 border-raspberry/40 text-raspberry-light'">
                    {{ game.game_kind === 'lottery' ? 'Sorteo' : 'Preguntas' }}
                  </span>
                  <span class="text-sm font-bold text-smoke/70 group-hover:text-amber transition-colors">
                    Unirme <span class="inline-block transition-transform group-hover:translate-x-1">→</span>
                  </span>
                </div>
              </button>
            }
          }
        </div>
      </div>
      <div class="mt-10">
        <button (click)="goToAdmin()" class="text-sm text-smoke/20 hover:text-smoke/60 transition-colors cursor-pointer outline-none">
          Ingreso del organizador ›
        </button>
      </div>
    </div>
    }
  `
})
export class GameSelectionComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private http = inject(HttpClient);
  private socketService = inject(SocketService);
  private motivation = inject(MotivationService);

  games: any[] = [];
  loading = true;
  playerName = '';
  playerExtra = '';
  playerAvatar = '';
  /** Tiene acceso de staff activado en este dispositivo */
  isStaff = !!staffSession.token();
  /** Ingresó la clave de administrador en esta pestaña: ve "Hostear" y el QR (AdminLobbyComponent) */
  isAdmin = !!adminSession.token();

  private gamesChangedSub?: Subscription;
  private offReconnect?: () => void;
  private refreshTimer?: ReturnType<typeof setTimeout>;
  private onVisible = () => {
    if (document.visibilityState === 'visible') this.loadGames();
  };

  ngOnInit() {
    // Verificar que el jugador esté logueado
    this.playerName = storage.get('player_name') || '';
    this.playerExtra = storage.get('player_extra') || '';
    this.playerAvatar = storage.get('player_avatar') || '';

    if (!this.playerName || !this.playerAvatar || this.playerExtra.replace(/\s+/g, '').length < 4) {
      this.router.navigate(['/']);
      return;
    }

    this.loadGames();
    // Frases para las pantallas de espera: se guardan en el dispositivo al entrar
    this.motivation.refresh();

    // El organizador crea/termina juegos durante el evento: actualizar la lista sin recargar
    // (con un pequeño retraso aleatorio para que cientos de celulares no consulten a la vez)
    this.gamesChangedSub = this.socketService.fromEvent('GAMES_CHANGED').subscribe(() => {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => this.loadGames(), Math.random() * 1500);
    });
    // Si se perdió la conexión (pantalla bloqueada) pudo perderse el aviso: recargar al volver
    this.offReconnect = this.socketService.onReconnect(() => this.loadGames());
    document.addEventListener('visibilitychange', this.onVisible);
  }

  ngOnDestroy() {
    this.gamesChangedSub?.unsubscribe();
    clearTimeout(this.refreshTimer);
    this.offReconnect?.();
    document.removeEventListener('visibilitychange', this.onVisible);
  }

  visibleGames() {
    return this.games.filter(g => g.status !== 'FINISHED');
  }

  loadGames() {
    this.http.get<any[]>(`${environment.apiUrl}/api/list-games?exclude_status=FINISHED`).subscribe({
      next: (data) => {
        this.games = data;
        this.loading = false;
      },
      error: (err) => {
        console.error('Error loading games', err);
        this.loading = false;
      }
    });
  }

  selectGame(game: any) {
    // El componente del juego se encarga de unirse (y de reconectarse si se cae la conexión)
    storage.set('game_id', String(game.id));
    storage.set('game_title', game.title || '');
    this.router.navigate(['/game', game.id]);
  }

  logout() {
    // Cierra la sesión pero recuerda los datos para ofrecer "Continuar" en el login
    playerProfile.logout();
    this.socketService.leaveGame();
    this.router.navigate(['/']);
  }

  goToStaffPanel() {
    this.router.navigate(['/staff/winners']);
  }

  goToAdmin() {
    this.router.navigate(['/admin/login']);
  }
}
