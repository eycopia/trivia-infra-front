import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { ModalComponent } from './components/modal.component';

@Component({
  selector: 'app-admin-create-game',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="app-bg grid-pattern min-h-screen p-6 text-smoke">
      <div class="max-w-2xl mx-auto">
        <div class="flex justify-between items-center mb-6">
            <div class="flex items-center gap-4">
                <button (click)="goBack()" class="text-smoke/60 hover:text-smoke text-2xl">←</button>
                <h1 class="text-3xl font-bold">Crear Nuevo Juego</h1>
            </div>
        </div>
        
        <div class="panel p-6 motion-safe:animate-fade-up">
          <div class="mb-4">
            <label class="block text-smoke/80 text-sm font-bold mb-2">Título del Juego</label>
            <input [(ngModel)]="title" type="text" class="field">
          </div>

          <div class="mb-4">
            <label class="block text-smoke/80 text-sm font-bold mb-2">Descripción</label>
            <textarea [(ngModel)]="description" rows="3" class="field"></textarea>
          </div>

          <div class="mb-4">
            <label class="block text-smoke/80 text-sm font-bold mb-2">Tipo de Juego</label>
            <div class="flex gap-4">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" [(ngModel)]="gameKind" value="lottery" class="w-4 h-4">
                <span>🎲 Sorteo/Lotería</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" [(ngModel)]="gameKind" value="questions" class="w-4 h-4">
                <span>❓ Preguntas y Respuestas</span>
              </label>
            </div>
          </div>

          <div class="mb-4">
            <label class="block text-smoke/80 text-sm font-bold mb-2">
                {{ gameKind === 'questions' ? 'Ganadores por Pregunta' : 'Total de Ganadores' }}
            </label>
            <input [(ngModel)]="winners" type="number" min="1" class="field">
            <p class="text-xs text-smoke/60 mt-1">
                {{ gameKind === 'questions' ? 'Cuántos jugadores ganan por cada pregunta' : 'Cuántos jugadores ganarán en el sorteo' }}
            </p>
          </div>

          <div class="mb-6">
            @if (gameKind === 'lottery') {
            <p class="text-xs text-smoke/60 ">
              🎲 En los sorteos siempre gana alguien del grupo con menos premios: quienes nunca han ganado tienen prioridad.
              Si todos ya ganaron, se sortea entre los que tienen menos premios.
            </p>
            } @else {
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" [(ngModel)]="avoidWinners" class="w-4 h-4">
              <span class="text-smoke/80 text-sm">Evitar que ganadores previos vuelvan a ganar</span>
            </label>
            <p class="text-xs text-smoke/60 mt-1 ml-6">
              Si está activado, jugadores que ya ganaron en otros juegos no podrán ganar de nuevo
            </p>
            @if (avoidWinners && eligibility && eligibility.previousWinners > 0) {
              @if (noEligible) {
                <div class="mt-3 ml-6 p-3 rounded-lg bg-raspberry/15 border border-raspberry/40 text-smoke text-sm">
                  ⛔ Las {{ eligibility.registered }} personas registradas ya ganaron antes.
                  Con "Sin repetir" nadie podría ganar: desactívalo para crear este juego.
                </div>
              } @else {
                <div class="mt-3 ml-6 p-3 rounded-lg bg-amber/15 border border-amber/40 text-smoke text-sm">
                  ⚠️ {{ eligibility.previousWinners }} de {{ eligibility.registered }} personas registradas ya ganaron
                  y no podrán ganar en este juego. {{ eligibility.eligible === 1 ? 'Queda 1 que sí puede.' : 'Quedan ' + eligibility.eligible + ' que sí pueden.' }}
                </div>
              }
            }
            }
          </div>

          <button (click)="createGame()" 
                  [disabled]="!title || blockedByAvoidWinners"
                  class="btn-primary w-full py-3">
            Crear Juego
          </button>
        </div>
      </div>
    </div>

    <!-- Success/Error Modal -->
    <app-modal [(isOpen)]="showMessageModal" 
               type="alert" 
               [title]="messageTitle"
               [message]="messageText"
               (close)="onModalClose()">
    </app-modal>
  `
})
export class AdminCreateGameComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  title = '';
  description = '';
  gameKind: 'questions' | 'lottery' = 'lottery';
  winners = 1;
  avoidWinners = true;
  eligibility: { registered: number; previousWinners: number; eligible: number } | null = null;

  /** Con "Sin repetir" ya no queda nadie que pueda ganar */
  /** Solo los juegos de preguntas se bloquean: el sorteo elige entre quienes tengan menos premios */
  get blockedByAvoidWinners(): boolean {
    return this.avoidWinners && this.noEligible && this.gameKind === 'questions';
  }

  get noEligible(): boolean {
    return !!this.eligibility && this.eligibility.registered > 0 && this.eligibility.eligible === 0;
  }

  // Modal state
  showMessageModal = false;
  messageTitle = '';
  messageText = '';
  navigateOnClose = false;

  ngOnInit() {
    this.http.get<any>(`${environment.apiUrl}/api/games/eligibility`).subscribe({
      next: (data) => this.eligibility = data,
      error: () => this.eligibility = null // el servidor valida igual al crear
    });
  }

  createGame() {
    if (!this.title || this.blockedByAvoidWinners) return;

    this.http.post(`${environment.apiUrl}/api/games`, {
      title: this.title,
      description: this.description,
      game_kind: this.gameKind,
      winners: this.winners,
      avoid_winners: this.avoidWinners
    }).subscribe({
      next: () => {
        this.messageTitle = 'Éxito';
        this.messageText = 'Juego creado exitosamente';
        this.navigateOnClose = true;
        this.showMessageModal = true;
      },
      error: (err) => {
        this.messageTitle = 'Error';
        this.messageText = err.error?.error || ('Error al crear juego: ' + err.message);
        this.showMessageModal = true;
      }
    });
  }

  onModalClose() {
    if (this.navigateOnClose) {
      this.router.navigate(['/admin/games']);
    }
  }

  goBack() {
    this.router.navigate(['/admin/games']);
  }
}
