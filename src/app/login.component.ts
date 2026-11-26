import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { playerProfile, PlayerProfile } from './services/player-profile';
import { AVATAR_SECTIONS } from './components/avatars';

/** Distancia mínima (px) para considerar un deslizamiento entre secciones */
const SWIPE_MIN_PX = 45;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="app-bg grid-pattern min-h-screen min-h-dvh flex flex-col items-center justify-center px-5 py-8 safe-bottom">

      <!-- Logo -->
      <div class="text-center mb-7 motion-safe:animate-fade-up">
        <div class="inline-flex items-center justify-center w-14 h-14 mb-3 rounded-2xl bg-gradient-to-br from-raspberry to-amber shadow-lg shadow-raspberry/30 text-3xl motion-safe:animate-float">
          🏆
        </div>
        <h1 class="text-5xl font-black tracking-tight text-gradient">TRIVIA</h1>
        <p class="text-smoke/60 mt-2 text-sm font-medium">Juega, compite y gana con tu equipo</p>
      </div>

      @if (mode === 'welcome' && remembered) {
        <!-- Jugador que ya se registró en este dispositivo -->
        <div class="w-full max-w-md panel p-6 text-center motion-safe:animate-fade-up delay-2">
          <div class="relative w-28 h-28 mx-auto mb-4">
            <span class="absolute inset-0 rounded-full border-2 border-amber/40 motion-safe:animate-ripple"></span>
            <span class="relative w-full h-full rounded-full bg-gradient-to-br from-raspberry/30 to-amber/30 border-2 border-amber/60 flex items-center justify-center text-6xl shadow-xl shadow-amber/10">
              <span class="motion-safe:animate-float">{{ remembered.avatar }}</span>
            </span>
          </div>
          <p class="text-xs font-bold uppercase tracking-[0.25em] text-amber/80 mb-1">¡Hola de nuevo!</p>
          <h2 class="text-3xl font-black text-smoke break-words">{{ remembered.name }}</h2>
          <span class="chip mt-2 bg-smoke/5 border-smoke/15 text-smoke/70 font-mono tracking-wider">
            Matrícula {{ remembered.extra }}
          </span>

          <button type="button" (click)="continueAsRemembered()"
                  class="btn-primary shine w-full py-4 text-lg tracking-wide mt-6 motion-safe:animate-glow-pulse">
            CONTINUAR <span aria-hidden="true">→</span>
          </button>

          <button type="button" (click)="editRemembered()" class="btn-ghost w-full text-sm py-2.5 mt-3">
            ✏️ Cambiar nombre o avatar
          </button>
        </div>
      } @else {
        <!-- Formulario de registro -->
        <form class="w-full max-w-md panel p-6 motion-safe:animate-fade-up delay-2" (ngSubmit)="login()" autocomplete="off" novalidate>
          @if (notice) {
            <div class="mb-5 p-3 rounded-xl bg-raspberry/15 border border-raspberry/40 text-sm text-smoke motion-safe:animate-scale-in" role="alert">
              ⚠️ {{ notice }}
            </div>
          }

          @if (remembered && !notice) {
            <button type="button" (click)="mode = 'welcome'"
                    class="mb-4 -mt-1 flex items-center gap-2 text-sm text-smoke/60 hover:text-smoke transition-colors">
              <span aria-hidden="true">←</span> Volver sin cambios
            </button>
          }

          <div class="mb-4">
            <label class="label" for="player-name">Tu nombre <span class="text-smoke/40 font-normal">(máx. 12)</span> <span class="text-raspberry">*</span></label>
            <input id="player-name" name="name" [(ngModel)]="name" maxlength="12" required type="text"
                   autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" enterkeyhint="next"
                   class="field uppercase">
          </div>

          <div class="mb-6">
            <label class="label" for="player-extra">Matrícula
              @if (!lockedExtra) {
                <span class="text-smoke/40 font-normal">(mín. 4)</span> <span class="text-raspberry">*</span>
              }
            </label>
            @if (lockedExtra) {
              <!-- El dispositivo quedó registrado con esta matrícula: no se puede cambiar -->
              <div id="player-extra" class="field flex items-center justify-between opacity-70 cursor-not-allowed">
                <span class="uppercase tracking-wider font-mono">{{ lockedExtra }}</span>
                <span aria-hidden="true">🔒</span>
              </div>
              <p class="text-xs text-smoke/40 mt-1.5">Este dispositivo está registrado con esta matrícula.</p>
            } @else {
              <input id="player-extra" name="extra" [(ngModel)]="extra" maxlength="20" required type="text"
                     autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" enterkeyhint="done"
                     class="field uppercase tracking-wider">
            }
          </div>

          <!-- Selector de avatar por secciones -->
          <div class="flex items-center justify-between mb-2">
            <span class="label mb-0">Elige tu avatar</span>
            @if (selectedAvatar) {
              @for (a of [selectedAvatar]; track a) {
                <span class="w-9 h-9 flex items-center justify-center rounded-xl bg-amber/20 border border-amber/50 text-2xl motion-safe:animate-pop-in"
                      [attr.aria-label]="'Avatar elegido ' + a">{{ a }}</span>
              }
            }
          </div>

          <div class="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1 mb-3" role="tablist">
            @for (sec of sections; track sec.id; let i = $index) {
              <button type="button" role="tab" (click)="sectionIdx = i"
                      [attr.aria-selected]="sectionIdx === i"
                      class="relative shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold border transition duration-200"
                      [ngClass]="sectionIdx === i
                        ? 'bg-amber text-navy border-amber shadow-md shadow-amber/30'
                        : 'bg-smoke/5 text-smoke/70 border-smoke/10 hover:bg-smoke/10'">
                <span class="text-base leading-none">{{ sec.icon }}</span>{{ sec.label }}
                @if (sectionIdx !== i && sec.avatars.includes(selectedAvatar)) {
                  <span class="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-raspberry border-2 border-surface"></span>
                }
              </button>
            }
          </div>

          <div class="relative mb-3" (touchstart)="onTouchStart($event)" (touchend)="onTouchEnd($event)">
            @for (sec of [sections[sectionIdx]]; track sec.id) {
              <div class="grid grid-cols-6 gap-1.5 motion-safe:animate-fade-in" role="tabpanel">
                @for (av of sec.avatars; track av) {
                  <button type="button" (click)="selectedAvatar = av"
                          class="aspect-square text-2xl rounded-xl transition duration-200 hover:bg-smoke/10 active:scale-90"
                          [ngClass]="selectedAvatar === av ? 'bg-amber scale-110 shadow-lg shadow-amber/40' : ''"
                          [attr.aria-pressed]="selectedAvatar === av">
                    {{ av }}
                  </button>
                }
              </div>
            }
          </div>

          <!-- Navegación entre secciones -->
          <div class="flex items-center justify-between mb-6">
            <button type="button" (click)="prevSection()" [disabled]="sectionIdx === 0"
                    class="w-9 h-9 rounded-full bg-smoke/5 border border-smoke/10 text-smoke/70 disabled:opacity-25 active:scale-90 transition"
                    aria-label="Sección anterior">‹</button>
            <div class="flex gap-1.5">
              @for (sec of sections; track sec.id; let i = $index) {
                <button type="button" (click)="sectionIdx = i" [attr.aria-label]="sec.label"
                        class="h-1.5 rounded-full transition-all duration-300"
                        [ngClass]="sectionIdx === i ? 'w-5 bg-amber' : 'w-1.5 bg-smoke/25'"></button>
              }
            </div>
            <button type="button" (click)="nextSection()" [disabled]="sectionIdx === sections.length - 1"
                    class="w-9 h-9 rounded-full bg-smoke/5 border border-smoke/10 text-smoke/70 disabled:opacity-25 active:scale-90 transition"
                    aria-label="Sección siguiente">›</button>
          </div>

          <button type="submit"
                  [disabled]="!isValid()"
                  class="btn-primary shine w-full py-4 text-lg tracking-wide"
                  [ngClass]="{ 'motion-safe:animate-glow-pulse': isValid() }">
            ¡CONTINUAR! <span aria-hidden="true">→</span>
          </button>
        </form>
      }
    </div>
  `
})
export class LoginComponent implements OnInit {
  private router = inject(Router);

  readonly sections = AVATAR_SECTIONS;
  sectionIdx = 0;

  mode: 'welcome' | 'form' = 'form';
  /** Datos del último jugador de este dispositivo */
  remembered: PlayerProfile | null = null;

  name = '';
  extra = '';
  selectedAvatar = '';
  /** Motivo por el que el servidor no aceptó los datos (viene del juego) */
  notice = '';

  private touchX = 0;
  private touchY = 0;

  cleanName() {
    return this.name.trim().replace(/\s+/g, ' ').toUpperCase();
  }

  cleanExtra() {
    return this.extra.replace(/\s+/g, '').toUpperCase();
  }

  isValid() {
    const extra = this.lockedExtra || this.cleanExtra();
    return !!this.cleanName() && !!this.selectedAvatar && extra.length >= 4;
  }

  ngOnInit() {
    this.notice = (history.state && typeof history.state.joinError === 'string') ? history.state.joinError : '';

    const active = playerProfile.current();
    if (!this.notice && active) {
      // Ya tiene sesión: ir directo a la lista de juegos
      this.router.navigate(['/games']);
      return;
    }

    // Datos ya registrados en este dispositivo (el último que salió, o la sesión actual)
    this.remembered = playerProfile.last() ?? active;

    if (this.notice) {
      // Datos rechazados por el servidor: dejarlos en el formulario para corregirlos
      this.fillForm({
        name: (active?.name ?? this.remembered?.name ?? ''),
        extra: (active?.extra ?? this.remembered?.extra ?? ''),
        avatar: (active?.avatar ?? this.remembered?.avatar ?? '')
      });
      this.mode = 'form';
    } else if (this.remembered) {
      this.mode = 'welcome';
    } else {
      this.mode = 'form';
    }
  }

  /** "Continuar" con los datos recordados */
  continueAsRemembered() {
    if (!this.remembered) return;
    playerProfile.activate(this.remembered);
    this.router.navigate(['/games']);
  }

  /** Abrir el formulario con los datos recordados para cambiarlos */
  editRemembered() {
    if (this.remembered) this.fillForm(this.remembered);
    this.mode = 'form';
  }

  /**
   * Matrícula fija del dispositivo: una vez registrado no se puede entrar con otra
   * (evita que una persona se inscriba varias veces con datos distintos).
   */
  get lockedExtra(): string {
    return this.remembered?.extra || '';
  }

  login() {
    if (!this.isValid()) return;
    // El servidor decide la identidad (la matrícula) y confirma los datos al unirse a un juego
    playerProfile.activate({
      name: this.cleanName(),
      extra: this.lockedExtra || this.cleanExtra(),
      avatar: this.selectedAvatar
    });
    this.router.navigate(['/games']);
  }

  prevSection() {
    if (this.sectionIdx > 0) this.sectionIdx--;
  }

  nextSection() {
    if (this.sectionIdx < this.sections.length - 1) this.sectionIdx++;
  }

  onTouchStart(e: TouchEvent) {
    const t = e.changedTouches[0];
    this.touchX = t.clientX;
    this.touchY = t.clientY;
  }

  /** Deslizar a la izquierda/derecha sobre los avatares cambia de sección */
  onTouchEnd(e: TouchEvent) {
    const t = e.changedTouches[0];
    const dx = t.clientX - this.touchX;
    const dy = t.clientY - this.touchY;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) this.nextSection();
    else this.prevSection();
  }

  private fillForm(p: { name: string; extra: string; avatar: string }) {
    this.name = p.name.toUpperCase();
    this.extra = p.extra.toUpperCase();
    this.selectedAvatar = p.avatar;
    // Abrir la sección donde está el avatar elegido
    const idx = this.sections.findIndex(s => s.avatars.includes(p.avatar));
    this.sectionIdx = idx >= 0 ? idx : 0;
  }
}
