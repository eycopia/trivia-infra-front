import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { ModalComponent } from './components/modal.component';

interface StaffMember {
  player_id: string;
  name: string | null;
  avatar: string | null;
  code_pending: boolean;
  code_expires_at: string | null;
  sessions: number;
}

interface PlayerResult {
  player_id: string;
  name: string;
  avatar: string | null;
  is_staff: boolean;
}

@Component({
  selector: 'app-admin-staff',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="app-bg grid-pattern min-h-screen p-6 text-smoke">
      <div class="max-w-3xl mx-auto">
        <div class="flex items-center gap-4 mb-2">
          <button (click)="goBack()" class="text-smoke/60 hover:text-smoke text-2xl">←</button>
          <h1 class="text-3xl font-bold">👥 Staff</h1>
        </div>
        <p class="text-smoke/60 text-sm mb-6 ml-10">
          El staff puede ver la lista de ganadores y marcar premios entregados. El staff y el administrador
          participan automáticamente en todos los sorteos, aunque no estén conectados.
        </p>

        <!-- Administrador registrado -->
        <div class="panel p-4 mb-6 flex items-center gap-3 motion-safe:animate-fade-up">
          <span class="w-11 h-11 flex items-center justify-center rounded-xl bg-amber/15 border border-amber/40 text-2xl shrink-0">{{ admin?.avatar || '👑' }}</span>
          <div class="flex-1 min-w-0">
            <div class="text-xs uppercase tracking-wider text-amber/80 font-bold">Administrador</div>
            @if (admin?.player_id) {
              <div class="font-bold truncate">{{ admin?.name || 'Sin nombre' }} <span class="text-smoke/50 font-mono text-sm">{{ admin?.player_id }}</span></div>
            } @else {
              <div class="text-smoke/60 text-sm">Aún no registrado</div>
            }
            <div class="text-xs text-smoke/50">Es la matrícula de quien ingresó por última vez con la clave.</div>
          </div>
        </div>

        <!-- Agregar -->
        <div class="panel p-6 mb-8 motion-safe:animate-fade-up delay-1">
          <label class="label" for="staff-search">Agregar al staff</label>
          <div class="flex gap-2">
            <input id="staff-search" [(ngModel)]="search" (ngModelChange)="onSearch()" type="text"
                   placeholder="Buscar por matrícula o nombre..." autocapitalize="characters" autocorrect="off" spellcheck="false"
                   class="field">
          </div>

          @if (results.length > 0) {
            <div class="mt-3 divide-y divide-surface-border border border-surface-border rounded-xl overflow-hidden">
              @for (r of results; track r.player_id) {
                <div class="flex items-center gap-3 px-3 py-2 bg-navy/40">
                  <span class="text-xl">{{ r.avatar || '👤' }}</span>
                  <div class="flex-1 min-w-0">
                    <div class="font-semibold truncate">{{ r.name }}</div>
                    <div class="text-xs text-smoke/50 font-mono">{{ r.player_id }}</div>
                  </div>
                  @if (r.is_staff) {
                    <span class="chip bg-answer-green/15 border-answer-green/40 text-answer-green">Ya es staff</span>
                  } @else {
                    <button (click)="add(r.player_id)" [disabled]="busy" class="btn-primary text-sm px-3 py-1">+ Agregar</button>
                  }
                </div>
              }
            </div>
          } @else if (searchedFor && cleanSearch().length >= 4) {
            <div class="mt-3 text-sm text-smoke/60 flex flex-wrap items-center gap-2">
              No hay jugadores registrados con “{{ searchedFor }}”.
              <button (click)="add(cleanSearch())" [disabled]="busy" class="btn-ghost text-sm px-3 py-1">
                Agregar la matrícula {{ cleanSearch() }}
              </button>
            </div>
          }
          <p class="text-xs text-smoke/40 mt-3">
            Puedes agregar una matrícula aunque la persona aún no haya entrado; participará en los sorteos cuando active su código o entre a algún juego.
          </p>
        </div>

        <!-- Lista -->
        <h2 class="text-xl font-bold mb-3">Miembros <span class="text-smoke/40 font-normal">({{ staff.length }})</span></h2>
        @if (loading) {
          <div class="text-center text-smoke/60">Cargando...</div>
        } @else if (staff.length === 0) {
          <div class="panel p-8 text-center text-smoke/60">Aún no hay staff.</div>
        } @else {
          <div class="space-y-3">
            @for (s of staff; track s.player_id; let i = $index) {
              <div class="panel p-4 motion-safe:animate-fade-up" [style.animation-delay.ms]="i * 40">
                <div class="flex flex-wrap items-center gap-3">
                  <span class="w-11 h-11 flex items-center justify-center rounded-xl bg-smoke/5 border border-surface-border text-2xl shrink-0">{{ s.avatar || '👤' }}</span>
                  <div class="flex-1 min-w-[10rem]">
                    <div class="font-bold">{{ s.name || 'Aún no se registra' }}</div>
                    <div class="text-xs text-smoke/50 font-mono">{{ s.player_id }}</div>
                  </div>
                  @if (!s.name) {
                    <!-- Sin nombre registrado no puede entrar a los sorteos todavía -->
                    <span class="chip bg-raspberry/15 border-raspberry/40 text-raspberry-light"
                          title="Entrará a los sorteos cuando active su código o se una a algún juego">
                      Aún no entra a los sorteos
                    </span>
                  }
                  @if (s.sessions > 0) {
                    <span class="chip bg-answer-green/15 border-answer-green/40 text-answer-green">
                      Activo en {{ s.sessions }} {{ s.sessions === 1 ? 'dispositivo' : 'dispositivos' }}
                    </span>
                  } @else if (s.code_pending) {
                    <span class="chip bg-amber/15 border-amber/40 text-amber">Código pendiente</span>
                  } @else {
                    <span class="chip bg-smoke/5 border-smoke/15 text-smoke/60">Sin activar</span>
                  }
                </div>
                <div class="flex flex-wrap gap-2 mt-3">
                  <button (click)="generateCode(s)" [disabled]="busy" class="btn-amber text-sm px-3 py-1.5">
                    🔑 {{ s.code_pending ? 'Generar código nuevo' : 'Generar código' }}
                  </button>
                  @if (s.sessions > 0) {
                    <button (click)="confirmRevoke(s)" [disabled]="busy" class="btn-ghost text-sm px-3 py-1.5">Cerrar sesiones</button>
                  }
                  <button (click)="confirmRemove(s)" [disabled]="busy" class="btn-danger text-sm px-3 py-1.5">Quitar del staff</button>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>

    <!-- Código generado: se muestra una sola vez -->
    <app-modal [(isOpen)]="showCodeModal" type="custom" [title]="'Código de activación'" [closeOnBackdrop]="false">
      @if (generated) {
        <p class="text-smoke/70 text-sm mb-4">
          Entrégalo a <strong class="text-smoke">{{ generated.name }}</strong>. Debe abrir
          <em>Ingreso del organizador</em> con su sesión de jugador y escribirlo. Sirve una sola vez y vence en 24 horas.
        </p>
        <div class="text-center text-4xl font-black font-mono tracking-[0.35em] text-amber bg-navy/60 border border-amber/40 rounded-xl py-5 select-all">
          {{ generated.code }}
        </div>
        <p class="text-xs text-smoke/50 mt-3 text-center">Vence: {{ generated.expiresAt | date:'short' }} · No se volverá a mostrar.</p>
      }
      <div modal-footer>
        <button (click)="showCodeModal = false; generated = null" class="btn-primary">Listo</button>
      </div>
    </app-modal>

    <app-modal [(isOpen)]="showConfirmModal" type="confirm" [title]="confirmTitle" [message]="confirmText"
               [confirmLabel]="'Confirmar'" [cancelLabel]="'Cancelar'"
               (confirm)="runConfirmed()" (cancel)="pendingAction = null">
    </app-modal>

    <app-modal [(isOpen)]="showMessageModal" type="alert" [title]="messageTitle" [message]="messageText"></app-modal>
  `
})
export class AdminStaffComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly api = `${environment.apiUrl}/api/staff`;

  staff: StaffMember[] = [];
  admin: { player_id: string; name: string | null; avatar: string | null } | null = null;
  loading = true;
  busy = false;

  search = '';
  searchedFor = '';
  results: PlayerResult[] = [];
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  showCodeModal = false;
  generated: { name: string; code: string; expiresAt: string } | null = null;

  showConfirmModal = false;
  confirmTitle = '';
  confirmText = '';
  pendingAction: (() => void) | null = null;

  showMessageModal = false;
  messageTitle = '';
  messageText = '';

  ngOnInit() {
    this.load();
  }

  load() {
    this.http.get<{ staff: StaffMember[]; admin: any }>(this.api).subscribe({
      next: (data) => {
        this.staff = data.staff || [];
        this.admin = data.admin;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.showError('No se pudo cargar el staff', err);
      }
    });
  }

  cleanSearch() {
    return this.search.replace(/\s+/g, '').toUpperCase();
  }

  onSearch() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.runSearch(), 300);
  }

  private runSearch() {
    const term = this.search.trim();
    if (term.length < 2) {
      this.results = [];
      this.searchedFor = '';
      return;
    }
    this.http.get<PlayerResult[]>(`${this.api}/players`, { params: { search: term } }).subscribe({
      next: (rows) => {
        this.results = rows;
        this.searchedFor = term;
      },
      error: (err) => this.showError('No se pudo buscar', err)
    });
  }

  add(playerId: string) {
    this.busy = true;
    this.http.post(this.api, { playerId }).subscribe({
      next: () => {
        this.busy = false;
        this.search = '';
        this.results = [];
        this.searchedFor = '';
        this.load();
      },
      error: (err) => {
        this.busy = false;
        this.showError('No se pudo agregar', err);
      }
    });
  }

  generateCode(s: StaffMember) {
    this.busy = true;
    this.http.post<{ code: string; expiresAt: string }>(`${this.api}/${encodeURIComponent(s.player_id)}/code`, {}).subscribe({
      next: (res) => {
        this.busy = false;
        this.generated = { name: s.name || s.player_id, code: res.code, expiresAt: res.expiresAt };
        this.showCodeModal = true;
        this.load();
      },
      error: (err) => {
        this.busy = false;
        this.showError('No se pudo generar el código', err);
      }
    });
  }

  confirmRevoke(s: StaffMember) {
    this.askConfirm('Cerrar sesiones',
      `${s.name || s.player_id} tendrá que activar su acceso de nuevo con un código.`,
      () => this.post(`${this.api}/${encodeURIComponent(s.player_id)}/revoke`, 'No se pudieron cerrar las sesiones'));
  }

  confirmRemove(s: StaffMember) {
    this.askConfirm('Quitar del staff',
      `${s.name || s.player_id} ya no podrá ver ni entregar premios, y dejará de entrar automáticamente a los sorteos.`,
      () => {
        this.busy = true;
        this.http.delete(`${this.api}/${encodeURIComponent(s.player_id)}`).subscribe({
          next: () => { this.busy = false; this.load(); },
          error: (err) => { this.busy = false; this.showError('No se pudo quitar', err); }
        });
      });
  }

  private post(url: string, errorTitle: string) {
    this.busy = true;
    this.http.post(url, {}).subscribe({
      next: () => { this.busy = false; this.load(); },
      error: (err) => { this.busy = false; this.showError(errorTitle, err); }
    });
  }

  private askConfirm(title: string, text: string, action: () => void) {
    this.confirmTitle = title;
    this.confirmText = text;
    this.pendingAction = action;
    this.showConfirmModal = true;
  }

  runConfirmed() {
    const action = this.pendingAction;
    this.pendingAction = null;
    action?.();
  }

  private showError(title: string, err: any) {
    this.messageTitle = 'Error';
    this.messageText = `${title}: ${err?.error?.error || err?.message || 'error desconocido'}`;
    this.showMessageModal = true;
  }

  goBack() {
    this.router.navigate(['/admin/games']);
  }
}
