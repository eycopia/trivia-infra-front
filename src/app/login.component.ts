
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 font-sans relative">

      <!-- Logo TRIVIA -->
      <div class="text-center mb-8">
        <h1 class="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-500">TRIVIA</h1>
      </div>

      <!-- Tarjeta de Ingreso -->
      <div class="w-full max-w-md bg-white/10 backdrop-blur-lg border border-white/10 rounded-2xl p-6 shadow-2xl">
        <div class="mb-4">
          <label class="block text-gray-300 text-sm font-bold mb-2">Tu Nombre (Max 12) <span class="text-red-500">*</span></label>
          <input [(ngModel)]="name" (ngModelChange)="name = $event.toUpperCase()" maxlength="12" required type="text" autocapitalize="characters" class="uppercase w-full bg-slate-800 text-white border border-slate-600 rounded-lg py-3 px-4 outline-none focus:border-indigo-500 transition-colors">
        </div>

        <div class="mb-6">
          <label class="block text-gray-300 text-sm font-bold mb-2">Matrícula (Min 4) <span class="text-red-500">*</span></label>
          <input [(ngModel)]="extra" (ngModelChange)="extra = $event.toUpperCase()" maxlength="20" required type="text" autocapitalize="characters" autocomplete="off" class="uppercase w-full bg-slate-800 text-white border border-slate-600 rounded-lg py-3 px-4 outline-none focus:border-indigo-500 transition-colors">
        </div>

        <label class="block text-gray-300 text-sm font-bold mb-2">Elige Avatar</label>
        <div class="grid grid-cols-6 gap-2 mb-8">
          @for (av of avatars; track av) {
            <button (click)="selectedAvatar = av"
                    class="text-2xl p-2 rounded hover:bg-white/20 transition"
                    [class.bg-indigo-600]="selectedAvatar === av"
                    [class.ring-2]="selectedAvatar === av">
              {{ av }}
            </button>
          }
        </div>

        <button (click)="login()"
                [disabled]="!isValid()"
                class="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold py-4 rounded-xl shadow-lg disabled:opacity-50 hover:scale-[1.02] transition-transform">
          ¡CONTINUAR!
        </button>
      </div>
    </div>
  `
})
export class LoginComponent implements OnInit {
  private router = inject(Router);

  name = '';
  extra = '';
  selectedAvatar = '';
  avatars = ['🐶', '🐱', '🐰', '🦊', '🐻', '🐼',
    '🐯', '🦁', '🐔', '🐧', '🐦', '🐤', '🦆',
    '🐴', '🐝', '🐛', '🐞', '🐢', '🦖', '🦀', '🐠',
    '🐬', '🐳', '🐋', '🐊', '🦍', '🐘', '🐪',
    '🐎', '🐖', '🐏', '🐑', '🐕', '🐩', '🦅',
    '🐈', '🐓', '🦃', '🦜', '🦢', '🐨', '🦉'];

  cleanName() {
    return this.name.trim().replace(/\s+/g, ' ').toUpperCase();
  }

  cleanExtra() {
    return this.extra.replace(/\s+/g, '').toUpperCase();
  }

  isValid() {
    return !!this.cleanName() && !!this.selectedAvatar && this.cleanExtra().length >= 4;
  }

  ngOnInit() {
    // Check if already logged in
    const storedName = localStorage.getItem('player_name') || '';
    const storedExtra = (localStorage.getItem('player_extra') || '').replace(/\s+/g, '');
    const storedAvatar = localStorage.getItem('player_avatar') || '';

    if (storedName && storedAvatar && storedExtra.length >= 4) {
      // Auto-redirect to game selection
      this.router.navigate(['/games']);
      return;
    }

    // Datos incompletos (p. ej. sin matrícula de una versión anterior): pedirlos de nuevo
    this.name = storedName.toUpperCase();
    this.extra = storedExtra.toUpperCase();
    this.selectedAvatar = storedAvatar;
  }

  login() {
    if (!this.isValid()) return;

    // El servidor decide la identidad (la matrícula) y confirma los datos al unirse a un juego
    localStorage.setItem('player_name', this.cleanName());
    localStorage.setItem('player_extra', this.cleanExtra());
    localStorage.setItem('player_avatar', this.selectedAvatar);
    localStorage.setItem('player_id', this.cleanExtra());

    this.router.navigate(['/games']);
  }
}
