import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { ModalComponent } from './components/modal.component';

interface Settings {
  question_duration_seconds: number;
  lottery_duration_seconds: number;
}

@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent],
  template: `
    <div class="min-h-screen bg-slate-900 p-6 font-sans text-white">
      <div class="max-w-2xl mx-auto">
        <div class="flex items-center gap-4 mb-6">
          <button (click)="goBack()" class="text-gray-400 hover:text-white text-2xl">←</button>
          <h1 class="text-3xl font-bold">Configuración</h1>
        </div>

        @if (loading) {
          <div class="text-center text-gray-400">Cargando configuración...</div>
        } @else {
          <div class="bg-slate-800 p-6 rounded-xl border border-slate-700">
            <p class="text-sm text-gray-400 mb-6">
              Aplica a todos los juegos. Los cambios se usan la próxima vez que se hostee un juego.
            </p>

            <div class="mb-5">
              <label class="block text-gray-300 text-sm font-bold mb-2">❓ Tiempo por pregunta (segundos)</label>
              <input [(ngModel)]="form.question_duration_seconds" type="number" min="5" max="300" step="1"
                     class="w-full bg-slate-700 text-white border border-slate-600 rounded-lg py-3 px-4 outline-none focus:border-indigo-500">
              <p class="text-xs text-gray-400 mt-1">Tiempo que tienen los jugadores para responder cada pregunta (5 a 300).</p>
            </div>

            <div class="mb-6">
              <label class="block text-gray-300 text-sm font-bold mb-2">🎲 Duración de la animación del sorteo (segundos)</label>
              <input [(ngModel)]="form.lottery_duration_seconds" type="number" min="5" max="120" step="1"
                     class="w-full bg-slate-700 text-white border border-slate-600 rounded-lg py-3 px-4 outline-none focus:border-indigo-500">
              <p class="text-xs text-gray-400 mt-1">Tiempo de la animación antes de mostrar los ganadores (5 a 120).</p>
            </div>

            @if (validationError()) {
              <p class="text-red-400 text-sm mb-4">{{ validationError() }}</p>
            }

            <button (click)="save()"
                    [disabled]="saving || !!validationError()"
                    class="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-lg transition disabled:opacity-50">
              {{ saving ? 'Guardando...' : 'Guardar' }}
            </button>
          </div>
        }
      </div>
    </div>

    <app-modal [(isOpen)]="showMessageModal"
               type="alert"
               [title]="messageTitle"
               [message]="messageText">
    </app-modal>
  `
})
export class AdminSettingsComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  loading = true;
  saving = false;
  form: Settings = { question_duration_seconds: 25, lottery_duration_seconds: 25 };

  showMessageModal = false;
  messageTitle = '';
  messageText = '';

  ngOnInit() {
    this.http.get<Settings>(`${environment.apiUrl}/api/settings`).subscribe({
      next: (data) => {
        this.form = { ...this.form, ...data };
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.showMessage('Error', 'No se pudo cargar la configuración: ' + (err.error?.error || err.message));
      }
    });
  }

  validationError(): string {
    const q = Number(this.form.question_duration_seconds);
    const l = Number(this.form.lottery_duration_seconds);
    if (!Number.isInteger(q) || q < 5 || q > 300) return 'El tiempo por pregunta debe ser un número entero entre 5 y 300.';
    if (!Number.isInteger(l) || l < 5 || l > 120) return 'La duración del sorteo debe ser un número entero entre 5 y 120.';
    return '';
  }

  save() {
    if (this.validationError()) return;
    this.saving = true;
    this.http.put<Settings>(`${environment.apiUrl}/api/settings`, {
      question_duration_seconds: Number(this.form.question_duration_seconds),
      lottery_duration_seconds: Number(this.form.lottery_duration_seconds)
    }).subscribe({
      next: (data) => {
        this.form = { ...this.form, ...data };
        this.saving = false;
        this.showMessage('Éxito', 'Configuración guardada');
      },
      error: (err) => {
        this.saving = false;
        this.showMessage('Error', 'No se pudo guardar: ' + (err.error?.error || err.message));
      }
    });
  }

  showMessage(title: string, text: string) {
    this.messageTitle = title;
    this.messageText = text;
    this.showMessageModal = true;
  }

  goBack() {
    this.router.navigate(['/admin/games']);
  }
}
