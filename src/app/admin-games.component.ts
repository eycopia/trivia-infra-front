import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { ModalComponent } from './components/modal.component';

@Component({
  selector: 'app-admin-games',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="app-bg grid-pattern min-h-screen p-6 text-smoke">
      <div class="max-w-6xl mx-auto">
        <div class="flex flex-wrap gap-4 justify-between items-center mb-6">
          <div class="flex items-center gap-4">
            <button (click)="goHome()" class="text-smoke/60 hover:text-smoke text-2xl">←</button>
            <h1 class="text-3xl font-bold">Gestión de Juegos</h1>
          </div>
          <div class="flex flex-wrap gap-2">
            <button (click)="createGame()" class="btn-primary">
              + Crear Juego
            </button>
            <button (click)="goToWinners()" class="btn-ghost text-sm">
              Ver Ganadores
            </button>
            <button (click)="goToStaff()" class="btn-ghost text-sm">
              👥 Staff
            </button>
            <button (click)="goToMotivation()" class="btn-ghost text-sm">
              💡 Motivación
            </button>
            <button (click)="goToSettings()" class="btn-ghost text-sm">
              ⚙️ Configuración
            </button>
          </div>
        </div>

        @if (loading) {
          <div class="text-center text-smoke/60">Cargando juegos...</div>
        } @else if (games.length === 0) {
          <div class="text-center text-smoke/60">
            <p class="mb-4">No hay juegos creados</p>
            <button (click)="createGame()" class="btn-primary px-6 py-3">
              Crear Primer Juego
            </button>
          </div>
        } @else {
          <div class="grid grid-cols-1 gap-4">
            @for (game of games; track game.id) {
              <div class="panel p-5 hover:border-amber/50 transition duration-300 motion-safe:animate-fade-up">
                <div class="flex justify-between items-start">
                  <div class="flex-1">
                    <div class="flex items-center gap-3 mb-2">
                      <h3 class="text-xl font-bold">{{ game.title }}</h3>
                      <span class="chip bg-raspberry/15 border-raspberry/40 text-raspberry-light">
                        {{ game.game_kind === 'lottery' ? '🎲 Sorteo' : '❓ Preguntas' }}
                      </span>
                      @if (game.avoid_winners && game.game_kind !== 'lottery') {
                        <span class="chip bg-amber/15 border-amber/40 text-amber-light" title="Evita ganadores repetidos">
                          🚫 Sin repetir
                        </span>
                      }
                    </div>
                    <p class="text-sm text-smoke/60 mb-3">{{ game.description }}</p>
                    <div class="flex gap-4 text-xs text-smoke/40">
                      @if (game.game_kind === 'questions') {
                        <span>Ganadores por pregunta: {{ game.winners }}</span>
                      } @else {
                        <span>Total ganadores: {{ game.winners }}</span>
                      }
                      <span>Creado: {{ formatDate(game.created_at) }}</span>
                    </div>
                  </div>
                  
                  <div class="flex gap-2 ml-4">
                    <button (click)="hostGame(game.id)" 
                            [disabled]="game.status === 'FINISHED'"
                            [class.opacity-50]="game.status === 'FINISHED'"
                            [class.cursor-not-allowed]="game.status === 'FINISHED'"
                            class="btn-amber text-sm"
                            [title]="game.status === 'FINISHED' ? 'Juego finalizado' : 'Hostear juego'">
                      {{ game.status === 'FINISHED' ? '🏁 Finalizado' : '🎮 Hostear' }}
                    </button>
                    @if (game.game_kind === 'questions') {
                      <button (click)="manageQuestions(game.id)" 
                              class="btn text-sm text-smoke bg-answer-green hover:brightness-110"
                              title="Gestionar preguntas">
                        📝 Preguntas
                      </button>
                    }
                    <button (click)="openEditModal(game)" 
                            class="btn-ghost text-sm"
                            title="Editar juego">
                      ✏️ Editar
                    </button>
                    <button (click)="confirmDelete(game.id, game.title)" 
                            class="btn-danger text-sm"
                            title="Eliminar juego">
                      🗑️
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>

    <!-- Edit Modal -->
    <app-modal [(isOpen)]="showEditModal" 
               type="custom" 
               [title]="'Editar Juego'"
               [closeOnBackdrop]="false">
      <div class="space-y-4">
        <div>
          <label class="block text-smoke/80 text-sm font-bold mb-2">Título del Juego</label>
          <input [(ngModel)]="editForm.title" type="text" 
                 class="field">
        </div>

        <div>
          <label class="block text-smoke/80 text-sm font-bold mb-2">Descripción</label>
          <textarea [(ngModel)]="editForm.description" rows="3" 
                    class="field"></textarea>
        </div>

        <div>
          <label class="block text-smoke/80 text-sm font-bold mb-2">Tipo de Juego</label>
          <div class="flex gap-4">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="radio" [(ngModel)]="editForm.game_kind" value="questions" class="w-4 h-4">
              <span>❓ Preguntas y Respuestas</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="radio" [(ngModel)]="editForm.game_kind" value="lottery" class="w-4 h-4">
              <span>🎲 Sorteo/Lotería</span>
            </label>
          </div>
        </div>

        <div>
          <label class="block text-smoke/80 text-sm font-bold mb-2">
            {{ editForm.game_kind === 'questions' ? 'Ganadores por Pregunta' : 'Total de Ganadores' }}
          </label>
          <input [(ngModel)]="editForm.winners" type="number" min="1" 
                 class="field">
        </div>

        <div>
          @if (editForm.game_kind === 'lottery') {
            <p class="text-xs text-smoke/60 ">
              🎲 En los sorteos siempre gana alguien del grupo con menos premios: quienes nunca han ganado tienen prioridad.
              Si todos ya ganaron, se sortea entre los que tienen menos premios.
            </p>
          } @else {
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" [(ngModel)]="editForm.avoid_winners" class="w-4 h-4">
              <span class="text-smoke/80 text-sm">Evitar que ganadores previos vuelvan a ganar</span>
            </label>
          }
        </div>
      </div>

      <div modal-footer class="flex gap-3">
        <button (click)="showEditModal = false" 
                class="btn-ghost">
          Cancelar
        </button>
        <button (click)="saveEdit()" 
                [disabled]="!editForm.title"
                class="btn-primary">
          Guardar Cambios
        </button>
      </div>
    </app-modal>

    <!-- Delete Confirmation Modal -->
    <app-modal [(isOpen)]="showDeleteModal" 
               type="confirm" 
               [title]="'Confirmar Eliminación'"
               [message]="deleteMessage"
               [confirmLabel]="'Eliminar'"
               [cancelLabel]="'Cancelar'"
               (confirm)="executeDelete()"
               (cancel)="cancelDelete()">
    </app-modal>

    <!-- Success/Error Modal -->
    <app-modal [(isOpen)]="showMessageModal" 
               type="alert" 
               [title]="messageTitle"
               [message]="messageText">
    </app-modal>
  `
})
export class AdminGamesComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  games: any[] = [];
  loading = true;

  // Modal states
  showEditModal = false;
  showDeleteModal = false;
  showMessageModal = false;
  messageTitle = '';
  messageText = '';
  deleteMessage = '';

  // Edit form
  editForm: any = {
    id: null,
    title: '',
    description: '',
    game_kind: 'questions',
    winners: 1,
    avoid_winners: true
  };

  // Delete tracking
  deleteGameId: number | null = null;

  ngOnInit() {
    this.loadGames();
  }

  loadGames() {
    this.loading = true;
    this.http.get<any[]>(`${environment.apiUrl}/api/games`).subscribe({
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

  createGame() {
    this.router.navigate(['/admin/create-game']);
  }

  openEditModal(game: any) {
    this.editForm = {
      id: game.id,
      title: game.title,
      description: game.description,
      game_kind: game.game_kind,
      winners: game.winners || 1,
      avoid_winners: game.avoid_winners
    };
    this.showEditModal = true;
  }

  saveEdit() {
    if (!this.editForm.title || !this.editForm.id) return;

    this.http.put(`${environment.apiUrl}/api/games/${this.editForm.id}`, {
      title: this.editForm.title,
      description: this.editForm.description,
      game_kind: this.editForm.game_kind,
      winners: this.editForm.winners,
      avoid_winners: this.editForm.avoid_winners
    }).subscribe({
      next: () => {
        this.showEditModal = false;
        this.showMessage('Éxito', 'Juego actualizado exitosamente');
        this.loadGames();
      },
      error: (err) => {
        this.showMessage('Error', err.error?.error || ('Error al actualizar juego: ' + err.message));
      }
    });
  }

  confirmDelete(gameId: number, title: string) {
    this.deleteGameId = gameId;
    this.deleteMessage = `¿Estás seguro de eliminar el juego "${title}"?\nEsta acción no se puede deshacer.`;
    this.showDeleteModal = true;
  }

  executeDelete() {
    if (!this.deleteGameId) return;

    this.http.delete(`${environment.apiUrl}/api/games/${this.deleteGameId}`).subscribe({
      next: () => {
        this.showMessage('Éxito', 'Juego eliminado exitosamente');
        this.loadGames();
      },
      error: (err) => {
        this.showMessage('Error', 'Error al eliminar juego: ' + err.message);
      }
    });
  }

  cancelDelete() {
    this.deleteGameId = null;
  }

  showMessage(title: string, text: string) {
    this.messageTitle = title;
    this.messageText = text;
    this.showMessageModal = true;
  }

  hostGame(gameId: number) {
    this.router.navigate(['/admin/host', gameId]);
  }

  manageQuestions(gameId: number) {
    this.router.navigate(['/admin/game', gameId, 'questions']);
  }

  goToWinners() {
    this.router.navigate(['/admin/winners']);
  }

  goToStaff() {
    this.router.navigate(['/admin/staff']);
  }

  goToMotivation() {
    this.router.navigate(['/admin/motivation']);
  }

  goToSettings() {
    this.router.navigate(['/admin/settings']);
  }

  goHome() {
    this.router.navigate(['/']);
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', { year: 'numeric', month: 'short', day: 'numeric' });
  }
}
