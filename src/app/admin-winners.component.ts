import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { ModalComponent } from './components/modal.component';
import { adminSession, staffSession } from './services/auth';

interface WinEntry {
  id: number;
  game_id: number;
  game_title: string | null;
  game_kind: 'questions' | 'lottery' | null;
  question_idx: number | null;
  question_text: string | null;
  claimed: boolean;
}

/** Una persona con todos sus premios */
interface WinnerGroup {
  player_id: string;
  player_name: string;
  player_extra: string;
  player_avatar: string | null;
  total: number;
  claimed: number;
  pending: number;
  wins: WinEntry[];
}

@Component({
  selector: 'app-admin-winners',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="app-bg grid-pattern min-h-screen p-6 text-smoke">
      <div class="max-w-4xl mx-auto">
        <div class="flex justify-between items-center mb-2">
            <div class="flex items-center gap-4">
              <button (click)="goBack()" class="text-smoke/60 hover:text-smoke text-2xl">←</button>
              <h1 class="text-3xl font-bold">Ganadores</h1>
            </div>
        </div>
        <p class="text-smoke/60 text-sm mb-6 ml-10">
          Agrupados por persona, de quien más premios tiene a quien menos. Toca una fila para ver y entregar sus premios.
        </p>

        <!-- Búsqueda y paginación -->
        <div class="flex flex-col md:flex-row justify-between items-center gap-4 mb-4">
            <div class="w-full md:w-1/2 flex gap-2">
                <input type="text"
                       [(ngModel)]="searchTerm"
                       (keyup.enter)="search()"
                       placeholder="Buscar por matrícula o nombre..."
                       class="field py-2">
                <button (click)="search()" class="btn-ghost shrink-0">Buscar</button>
            </div>
            <div class="flex items-center gap-2">
                <button (click)="changePage(currentPage - 1)" [disabled]="currentPage === 1" class="btn-ghost px-3 py-1">
                    Anterior
                </button>
                <span class="text-smoke/60 text-sm">Página {{ currentPage }} de {{ totalPages }}</span>
                <button (click)="changePage(currentPage + 1)" [disabled]="currentPage === totalPages" class="btn-ghost px-3 py-1">
                    Siguiente
                </button>
            </div>
        </div>

        <div class="text-xs font-bold uppercase tracking-[0.2em] text-amber/80 mb-3">
          {{ totalPeople }} {{ totalPeople === 1 ? 'persona con premio' : 'personas con premio' }}
        </div>

        @if (loading) {
          <div class="text-center text-smoke/60 py-8">Cargando ganadores...</div>
        } @else if (groups.length === 0) {
          <div class="panel p-8 text-center text-smoke/60">No hay ganadores registrados.</div>
        } @else {
          <div class="space-y-3">
            @for (g of groups; track g.player_id; let i = $index) {
              <div class="panel overflow-hidden motion-safe:animate-fade-up" [style.animation-delay.ms]="i * 30">
                <!-- Resumen de la persona -->
                <button type="button" (click)="toggle(g.player_id)"
                        class="w-full flex items-center gap-4 p-4 text-left hover:bg-surface-light/50 transition-colors"
                        [attr.aria-expanded]="isOpen(g.player_id)">
                  <span class="w-8 text-center text-smoke/40 font-mono text-sm shrink-0">#{{ (currentPage - 1) * pageSize + i + 1 }}</span>
                  <span class="w-12 h-12 shrink-0 flex items-center justify-center rounded-xl bg-smoke/5 border border-surface-border text-2xl">
                    {{ g.player_avatar || '👤' }}
                  </span>
                  <div class="flex-1 min-w-0">
                    <div class="font-bold truncate">{{ g.player_name }}</div>
                    <div class="text-xs text-smoke/60 font-mono">{{ g.player_extra }}</div>
                  </div>
                  <div class="hidden sm:flex flex-col items-end gap-1 shrink-0">
                    @if (g.pending > 0) {
                      <span class="chip bg-amber/15 border-amber/40 text-amber">{{ g.pending }} pendiente{{ g.pending === 1 ? '' : 's' }}</span>
                    } @else {
                      <span class="chip bg-answer-green/15 border-answer-green/40 text-answer-green">Todo entregado</span>
                    }
                  </div>
                  <div class="shrink-0 text-center min-w-[4.5rem]">
                    <div class="text-3xl font-black tabular-nums leading-none"
                         [ngClass]="g.total > 1 ? 'text-raspberry' : 'text-smoke'">{{ g.total }}</div>
                    <div class="text-[11px] uppercase tracking-wider text-smoke/50 mt-1">{{ g.total === 1 ? 'premio' : 'premios' }}</div>
                  </div>
                  <span class="text-smoke/40 transition-transform duration-200 shrink-0" [class.rotate-90]="isOpen(g.player_id)">›</span>
                </button>

                <!-- Detalle de premios -->
                @if (isOpen(g.player_id)) {
                  <div class="border-t border-surface-border bg-navy/40 motion-safe:animate-fade-in">
                    @for (w of g.wins; track w.id) {
                      <div class="flex items-center gap-3 px-4 py-3 border-b border-surface-border/50 last:border-b-0">
                        <span class="text-xl shrink-0">{{ w.game_kind === 'lottery' ? '🎲' : '❓' }}</span>
                        <div class="flex-1 min-w-0">
                          <div class="font-semibold truncate">{{ w.game_title || 'Juego #' + w.game_id }}</div>
                          @if (w.question_idx !== null) {
                            <div class="text-xs text-smoke/60 truncate" [title]="w.question_text || ''">
                              {{ w.question_text || 'Pregunta #' + (w.question_idx + 1) }}
                            </div>
                          } @else {
                            <div class="text-xs text-smoke/60">Sorteo</div>
                          }
                        </div>
                        @if (w.claimed) {
                          <span class="chip bg-answer-green/15 border-answer-green/40 text-answer-green shrink-0">Entregado</span>
                        } @else {
                          <button (click)="markClaimed(w.id)" class="btn-amber text-sm px-3 py-1 shrink-0">
                            Marcar entregado
                          </button>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
    </div>

    <!-- Error Modal -->
    <app-modal [(isOpen)]="showMessageModal"
               type="alert"
               [title]="messageTitle"
               [message]="messageText">
    </app-modal>
  `
})
export class AdminWinnersComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  /** Administrador (clave) o staff (código de activación) */
  readonly isAdmin = !!adminSession.token();

  groups: WinnerGroup[] = [];
  loading = true;
  /** Personas desplegadas (se conservan al recargar tras marcar una entrega) */
  private expanded = new Set<string>();

  // Paginación y búsqueda (por persona)
  searchTerm = '';
  currentPage = 1;
  pageSize = 50;
  totalPeople = 0;
  totalPages = 1;

  // Modal state
  showMessageModal = false;
  messageTitle = '';
  messageText = '';

  ngOnInit() {
    this.loadWinners();
  }

  loadWinners() {
    const params: any = {
      page: this.currentPage,
      limit: this.pageSize
    };
    if (this.searchTerm.trim()) {
      params.search = this.searchTerm.trim();
    }

    this.http.get<any>(`${environment.apiUrl}/api/winners/grouped`, { params }).subscribe({
      next: (response) => {
        this.groups = response.items || [];
        this.totalPeople = response.total;
        this.totalPages = response.totalPages;
        this.currentPage = response.page;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        if (this.handleUnauthorized(err)) return;
        this.showError('No se pudieron cargar los ganadores: ' + (err.error?.error || err.message));
      }
    });
  }

  /** Acceso revocado (staff) o clave vencida: volver al ingreso */
  private handleUnauthorized(err: any): boolean {
    if (err?.status !== 401) return false;
    if (!this.isAdmin) staffSession.clear();
    this.router.navigate(['/admin/login']);
    return true;
  }

  isOpen(playerId: string) {
    return this.expanded.has(playerId);
  }

  toggle(playerId: string) {
    if (this.expanded.has(playerId)) this.expanded.delete(playerId);
    else this.expanded.add(playerId);
  }

  search() {
    this.currentPage = 1;
    this.loadWinners();
  }

  changePage(page: number) {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.loadWinners();
  }

  markClaimed(id: number) {
    this.http.post(`${environment.apiUrl}/api/winners/${id}/claim`, {}).subscribe({
      next: () => this.loadWinners(),
      error: (err) => {
        if (this.handleUnauthorized(err)) return;
        this.showError('Error: ' + err.message);
      }
    });
  }

  private showError(text: string) {
    this.messageTitle = 'Error';
    this.messageText = text;
    this.showMessageModal = true;
  }

  /** El staff vuelve a su lista de juegos; el administrador, a su panel */
  goBack() {
    this.router.navigate([this.isAdmin ? '/admin/games' : '/games']);
  }
}
