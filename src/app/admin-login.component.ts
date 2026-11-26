import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { environment } from '../environments/environment';
import { adminSession, staffSession } from './services/auth';
import { playerProfile, PlayerProfile } from './services/player-profile';

/**
 * Ingreso del organizador. Todos llegan aquí ya con su sesión de jugador:
 * - Staff: la primera vez escribe el código que le dio el administrador; después entra directo.
 * - Administrador: siempre escribe la clave (se olvida al cerrar la pestaña).
 */
@Component({
  selector: 'app-admin-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="app-bg grid-pattern min-h-screen min-h-dvh flex flex-col items-center justify-center p-4 safe-bottom">
      <div class="w-full max-w-sm">

        <button (click)="goBack()" class="mb-4 flex items-center gap-2 text-sm text-smoke/60 hover:text-smoke transition-colors">
          <span aria-hidden="true">←</span> Volver a los juegos
        </button>

        @if (player) {
          <div class="flex items-center gap-3 mb-5 motion-safe:animate-fade-up">
            <span class="w-12 h-12 flex items-center justify-center rounded-xl bg-gradient-to-br from-raspberry/30 to-amber/30 border border-amber/30 text-2xl">{{ player.avatar }}</span>
            <div>
              <div class="font-extrabold">{{ player.name }}</div>
              <div class="text-xs text-smoke/50 font-mono">{{ player.extra }}</div>
            </div>
          </div>
        }

        <!-- STAFF -->
        <div class="panel p-6 mb-4 motion-safe:animate-fade-up delay-1">
          <h2 class="text-lg font-bold mb-1">🎁 Entrega de premios</h2>
          @if (checkingStaff) {
            <p class="text-smoke/60 text-sm">Verificando acceso...</p>
          } @else if (staffReady) {
            <p class="text-smoke/60 text-sm mb-4">Tu acceso de staff está activo en este dispositivo.</p>
            <button (click)="goToStaffPanel()" class="btn-amber w-full py-3">Panel de premios →</button>
          } @else {
            <p class="text-smoke/60 text-sm mb-4">¿Eres staff? Escribe el código que te dio el administrador. Solo se pide una vez.</p>
            <input [(ngModel)]="code" (keyup.enter)="activateStaff()" maxlength="9" type="text"
                   autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="one-time-code"
                   placeholder="Código"
                   class="field mb-3 text-center uppercase tracking-[0.4em] font-mono text-xl placeholder:tracking-normal placeholder:text-sm">
            <button (click)="activateStaff()" [disabled]="activating || cleanCode().length !== 6" class="btn-amber w-full py-3">
              {{ activating ? 'Activando...' : 'Activar acceso' }}
            </button>
          }
          @if (staffError) {
            <p class="mt-3 text-raspberry-light text-sm motion-safe:animate-scale-in">{{ staffError }}</p>
          }
        </div>

        <!-- ADMINISTRADOR -->
        <div class="panel p-6 motion-safe:animate-fade-up delay-2">
          <h2 class="text-lg font-bold mb-1">🔐 Administrador</h2>
          <p class="text-smoke/60 text-sm mb-4">Ingresa la clave maestra.</p>
          <input type="password"
                 [(ngModel)]="password"
                 (keyup.enter)="login()"
                 autocomplete="current-password"
                 class="field mb-3 p-4 text-center tracking-[0.5em] text-xl placeholder:tracking-normal placeholder:text-sm"
                 placeholder="Contraseña">
          <button (click)="login()" [disabled]="!password || loggingIn" class="btn-primary shine w-full py-3">
            {{ loggingIn ? 'Ingresando...' : 'INGRESAR' }}
          </button>
          @if (error) {
            <div class="mt-3 p-3 bg-raspberry/10 border border-raspberry/30 rounded-lg motion-safe:animate-scale-in">
              <p class="text-raspberry-light text-sm font-medium">{{ error }}</p>
            </div>
          }
        </div>
      </div>
    </div>
  `
})
export class AdminLoginComponent implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);

  player: PlayerProfile | null = null;

  password = '';
  error = '';
  loggingIn = false;

  code = '';
  staffError = '';
  activating = false;
  checkingStaff = false;
  staffReady = false;

  ngOnInit() {
    // Todos pasan primero por el login de jugador
    this.player = playerProfile.current();
    if (!this.player) {
      this.router.navigate(['/']);
      return;
    }
    // La clave ya se ingresó en esta pestaña
    if (adminSession.token()) {
      this.router.navigate(['/admin/games']);
      return;
    }
    this.checkStaff();
  }

  /** Confirma con el servidor que el acceso de staff guardado sigue vigente */
  private checkStaff() {
    if (!staffSession.token()) return;
    this.checkingStaff = true;
    this.http.get<any>(`${environment.apiUrl}/api/staff-session/me`).subscribe({
      next: () => {
        this.checkingStaff = false;
        this.staffReady = true;
      },
      error: (err) => {
        this.checkingStaff = false;
        // Revocado o ya no es staff: olvidar el acceso
        if (err.status === 401) staffSession.clear();
      }
    });
  }

  cleanCode() {
    return this.code.replace(/[\s-]+/g, '').toUpperCase();
  }

  activateStaff() {
    if (!this.player || this.cleanCode().length !== 6 || this.activating) return;
    this.activating = true;
    this.staffError = '';
    this.http.post<{ token: string; playerId: string }>(`${environment.apiUrl}/api/staff-session/activate`, {
      playerId: this.player.extra,
      code: this.cleanCode(),
      name: this.player.name,
      avatar: this.player.avatar
    }).subscribe({
      next: (res) => {
        this.activating = false;
        staffSession.set(res.token, res.playerId);
        this.goToStaffPanel();
      },
      error: (err) => {
        this.activating = false;
        this.staffError = err.error?.error || 'No se pudo activar el acceso.';
      }
    });
  }

  goToStaffPanel() {
    this.router.navigate(['/staff/winners']);
  }

  login() {
    if (!this.password || !this.player || this.loggingIn) return;
    this.loggingIn = true;

    this.http.post<any>(`${environment.apiUrl}/api/admin-login`, {
      password: this.password,
      // La matrícula de quien ingresa la clave queda como la del administrador
      playerId: this.player.extra,
      name: this.player.name,
      avatar: this.player.avatar
    }).subscribe({
      next: (res) => {
        this.loggingIn = false;
        if (res.success) {
          adminSession.set(res.admin_token);
          this.router.navigate(['/admin/games']);
        }
      },
      error: () => {
        this.loggingIn = false;
        this.error = 'Contraseña incorrecta';
        setTimeout(() => this.error = '', 3000);
      }
    });
  }

  goBack() {
    this.router.navigate(['/games']);
  }
}
