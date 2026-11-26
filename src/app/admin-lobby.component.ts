import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { QrCodeComponent } from './components/qr-code.component';
import { QrStageComponent } from './components/qr-stage.component';

/**
 * Vista de /games para el administrador: juegos (columna angosta) con "Hostear" y
 * un QR grande para proyectar, con el robotsito recorriendo el borde de su sección.
 * Se carga aparte (@defer en GameSelectionComponent): los celulares de los jugadores
 * no descargan este código, ni la librería del QR, ni el robot.
 * Pensada para una laptop de 1024 px: todo cabe sin scroll.
 */
@Component({
  selector: 'app-admin-lobby',
  standalone: true,
  imports: [CommonModule, QrCodeComponent, QrStageComponent],
  template: `
    <div class="app-bg grid-pattern min-h-screen min-h-dvh md:h-dvh md:min-h-0 flex flex-col gap-4 p-4 md:overflow-hidden">
      <!-- Header compacto -->
      <div class="flex justify-between items-center panel px-3 py-2 shrink-0 motion-safe:animate-fade-in">
        <div class="flex items-center gap-3 min-w-0">
          <span class="text-2xl w-10 h-10 shrink-0 flex items-center justify-center rounded-xl bg-gradient-to-br from-raspberry/30 to-amber/30 border border-amber/30">{{ playerAvatar }}</span>
          <div class="min-w-0">
            <div class="text-smoke font-extrabold truncate leading-tight">{{ playerName }}</div>
            <div class="text-smoke/50 text-xs font-mono tracking-wider truncate">{{ playerExtra }} · Administrador</div>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button (click)="go('/admin/games')" class="btn-ghost text-sm">⚙️ Panel</button>
          <button (click)="go('/admin/winners')" class="btn-ghost text-sm">🎁 Ganadores</button>
          <button (click)="logout.emit()" class="btn-danger text-sm">Salir</button>
        </div>
      </div>

      <div class="flex-1 min-h-0 flex flex-col md:flex-row gap-4">
        <!-- Columna angosta: juegos -->
        <section class="panel md:w-[19rem] lg:w-[21rem] shrink-0 flex flex-col min-h-0 motion-safe:animate-fade-up">
          <div class="flex items-center gap-2 px-4 pt-4 pb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber/80 shrink-0">
            <span class="w-2 h-2 rounded-full bg-raspberry motion-safe:animate-pulse"></span>
            Juegos disponibles
            <span class="ml-auto text-smoke/40 tracking-normal normal-case font-mono">{{ games.length }}</span>
          </div>
          <div class="flex-1 min-h-0 overflow-y-auto px-3 pb-3 space-y-2.5">
            @if (loading) {
              @for (s of [1, 2, 3]; track s) {
                <div class="rounded-xl bg-smoke/5 h-24 animate-pulse"></div>
              }
            } @else if (games.length === 0) {
              <div class="text-center text-smoke/60 text-sm py-8 px-2">
                No hay juegos abiertos.<br>
                <button (click)="go('/admin/create-game')" class="btn-primary text-sm mt-3">+ Crear juego</button>
              </div>
            } @else {
              @for (game of games; track game.id; let i = $index) {
                <div class="relative rounded-xl bg-navy/50 border border-surface-border p-3 overflow-hidden motion-safe:animate-fade-up"
                     [style.animation-delay.ms]="i * 60">
                  <div class="absolute inset-y-0 left-0 w-1"
                       [ngClass]="game.game_kind === 'lottery' ? 'bg-amber' : 'bg-raspberry'"></div>
                  <div class="flex items-start gap-2 pl-1.5">
                    <span class="text-xl leading-none shrink-0 mt-0.5">{{ game.game_kind === 'lottery' ? '🎲' : '🧠' }}</span>
                    <div class="min-w-0 flex-1">
                      <div class="font-bold text-smoke leading-snug line-clamp-2 break-words">{{ game.title }}</div>
                      <div class="text-[11px] text-smoke/50">{{ game.game_kind === 'lottery' ? 'Sorteo' : 'Preguntas' }}</div>
                    </div>
                  </div>
                  <div class="flex gap-2 mt-2.5 pl-1.5">
                    <button (click)="host(game)" class="btn-primary text-sm flex-1 py-1.5">🎮 Hostear</button>
                    <button (click)="join.emit(game)" class="btn-ghost text-sm py-1.5" title="Entrar como jugador">Unirme</button>
                  </div>
                </div>
              }
            }
          </div>
        </section>

        <!-- Columna grande: QR para proyectar; el robot recorre todo el borde de la sección -->
        <section class="panel flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col text-center motion-safe:animate-fade-up delay-2">
          <app-qr-stage class="flex-1 min-h-0 w-full">
            <h2 stageTitle class="text-3xl lg:text-4xl font-black text-gradient leading-tight">¡Escanea y juega!</h2>
            <app-qr-code [url]="joinUrl"></app-qr-code>
          </app-qr-stage>
        </section>
      </div>
    </div>
  `
})
export class AdminLobbyComponent {
  private router = inject(Router);

  @Input() games: any[] = [];
  @Input() loading = false;
  @Input() playerName = '';
  @Input() playerExtra = '';
  @Input() playerAvatar = '';

  /** Entrar al juego como jugador */
  @Output() join = new EventEmitter<any>();
  @Output() logout = new EventEmitter<void>();

  /** Enlace que abre el QR: la misma dirección desde la que se sirve la app */
  readonly joinUrl = `${window.location.origin}/`;

  host(game: any) {
    this.router.navigate(['/admin/host', game.id]);
  }

  go(path: string) {
    this.router.navigate([path]);
  }
}
