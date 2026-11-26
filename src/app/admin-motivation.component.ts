import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { ModalComponent } from './components/modal.component';

interface Phrase {
  id: number;
  text: string;
  created_at?: string;
}

const MAX_LENGTH = 200;

@Component({
  selector: 'app-admin-motivation',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="app-bg grid-pattern min-h-screen p-6 text-smoke">
      <div class="max-w-3xl mx-auto">
        <div class="flex items-center gap-4 mb-2">
          <button (click)="goBack()" class="text-smoke/60 hover:text-smoke text-2xl">←</button>
          <h1 class="text-3xl font-bold">💡 Motivación</h1>
        </div>
        <p class="text-smoke/60 text-sm mb-6 ml-10">
          Frases cortas que verán los jugadores en las pantallas de espera. Se muestra una al azar durante unos segundos.
          Los celulares las descargan al entrar a la lista de juegos.
        </p>

        <!-- Nueva frase -->
        <div class="panel p-6 mb-8 motion-safe:animate-fade-up">
          <label class="label" for="new-phrase">Nueva frase</label>
          <textarea id="new-phrase" [(ngModel)]="newText" [maxlength]="max" rows="3"
                    placeholder="Ej.: El talento gana partidos, el trabajo en equipo gana campeonatos."
                    class="field resize-none"></textarea>
          <div class="flex items-center justify-between mt-2 mb-4 text-xs">
            <span class="text-smoke/40">Máximo {{ max }} caracteres.</span>
            <span class="font-mono tabular-nums" [ngClass]="counterClass(newText)">{{ length(newText) }} / {{ max }}</span>
          </div>
          <button (click)="add()" [disabled]="saving || !isValid(newText)" class="btn-primary w-full py-3">
            {{ saving ? 'Guardando...' : '+ Agregar frase' }}
          </button>
        </div>

        <!-- Lista -->
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-xl font-bold">Frases actuales <span class="text-smoke/40 font-normal">({{ phrases.length }})</span></h2>
        </div>

        @if (loading) {
          <div class="text-center text-smoke/60">Cargando frases...</div>
        } @else if (phrases.length === 0) {
          <div class="panel p-8 text-center text-smoke/60">
            <div class="text-4xl mb-2">✍️</div>
            Aún no hay frases. Las pantallas de espera se verán sin frase hasta que agregues una.
          </div>
        } @else {
          <div class="space-y-3">
            @for (p of phrases; track p.id; let i = $index) {
              <div class="panel p-4 motion-safe:animate-fade-up" [style.animation-delay.ms]="i * 40">
                @if (editingId === p.id) {
                  <textarea [(ngModel)]="editText" [maxlength]="max" rows="3" class="field resize-none"></textarea>
                  <div class="flex items-center justify-between mt-2 gap-3">
                    <span class="text-xs font-mono tabular-nums" [ngClass]="counterClass(editText)">{{ length(editText) }} / {{ max }}</span>
                    <div class="flex gap-2">
                      <button (click)="cancelEdit()" class="btn-ghost text-sm">Cancelar</button>
                      <button (click)="saveEdit(p)" [disabled]="saving || !isValid(editText)" class="btn-primary text-sm">Guardar</button>
                    </div>
                  </div>
                } @else {
                  <div class="flex items-start gap-3">
                    <span class="text-3xl leading-none text-amber/60 font-black select-none" aria-hidden="true">“</span>
                    <p class="flex-1 text-smoke/90 leading-snug pt-1 break-words">{{ p.text }}</p>
                    <div class="flex gap-1 shrink-0">
                      <button (click)="startEdit(p)" class="btn-ghost text-sm px-3" title="Editar">✏️</button>
                      <button (click)="confirmDelete(p)" class="btn-danger text-sm px-3" title="Eliminar">🗑️</button>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>
    </div>

    <app-modal [(isOpen)]="showDeleteModal"
               type="confirm"
               [title]="'Eliminar frase'"
               [message]="deleteMessage"
               [confirmLabel]="'Eliminar'"
               [cancelLabel]="'Cancelar'"
               (confirm)="executeDelete()"
               (cancel)="deleteTarget = null">
    </app-modal>

    <app-modal [(isOpen)]="showMessageModal"
               type="alert"
               [title]="messageTitle"
               [message]="messageText">
    </app-modal>
  `
})
export class AdminMotivationComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  private readonly api = `${environment.apiUrl}/api/motivation`;

  readonly max = MAX_LENGTH;
  phrases: Phrase[] = [];
  loading = true;
  saving = false;

  newText = '';
  editingId: number | null = null;
  editText = '';

  showDeleteModal = false;
  deleteTarget: Phrase | null = null;
  deleteMessage = '';

  showMessageModal = false;
  messageTitle = '';
  messageText = '';

  ngOnInit() {
    this.load();
  }

  load() {
    this.http.get<Phrase[]>(this.api).subscribe({
      next: (data) => {
        this.phrases = data;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.showError('No se pudieron cargar las frases', err);
      }
    });
  }

  length(text: string) {
    return this.clean(text).length;
  }

  isValid(text: string) {
    const n = this.length(text);
    return n > 0 && n <= MAX_LENGTH;
  }

  counterClass(text: string) {
    const n = this.length(text);
    if (n > MAX_LENGTH) return 'text-raspberry';
    if (n >= MAX_LENGTH - 20) return 'text-amber';
    return 'text-smoke/40';
  }

  add() {
    if (!this.isValid(this.newText)) return;
    this.saving = true;
    this.http.post<Phrase>(this.api, { text: this.clean(this.newText) }).subscribe({
      next: (created) => {
        this.saving = false;
        this.phrases = [created, ...this.phrases];
        this.newText = '';
      },
      error: (err) => {
        this.saving = false;
        this.showError('No se pudo guardar la frase', err);
      }
    });
  }

  startEdit(p: Phrase) {
    this.editingId = p.id;
    this.editText = p.text;
  }

  cancelEdit() {
    this.editingId = null;
    this.editText = '';
  }

  saveEdit(p: Phrase) {
    if (!this.isValid(this.editText)) return;
    this.saving = true;
    this.http.put<Phrase>(`${this.api}/${p.id}`, { text: this.clean(this.editText) }).subscribe({
      next: (updated) => {
        this.saving = false;
        this.phrases = this.phrases.map(x => x.id === updated.id ? updated : x);
        this.cancelEdit();
      },
      error: (err) => {
        this.saving = false;
        this.showError('No se pudo actualizar la frase', err);
      }
    });
  }

  confirmDelete(p: Phrase) {
    this.deleteTarget = p;
    const preview = p.text.length > 80 ? p.text.substring(0, 80) + '…' : p.text;
    this.deleteMessage = `¿Eliminar esta frase?\n\n“${preview}”`;
    this.showDeleteModal = true;
  }

  executeDelete() {
    const target = this.deleteTarget;
    if (!target) return;
    this.http.delete(`${this.api}/${target.id}`).subscribe({
      next: () => {
        this.phrases = this.phrases.filter(x => x.id !== target.id);
        this.deleteTarget = null;
      },
      error: (err) => this.showError('No se pudo eliminar la frase', err)
    });
  }

  private clean(text: string) {
    return String(text || '').replace(/\s+/g, ' ').trim();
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
