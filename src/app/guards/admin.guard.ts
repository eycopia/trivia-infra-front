import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { adminSession, staffSession } from '../services/auth';
import { playerProfile } from '../services/player-profile';

/** Panel de administración: requiere sesión de jugador y la clave en esta pestaña */
@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(): boolean {
    if (!playerProfile.current()) {
      this.router.navigate(['/']);
      return false;
    }
    if (adminSession.token()) return true;
    this.router.navigate(['/admin/login']);
    return false;
  }
}

/** Panel de premios: administrador o staff activado en este dispositivo */
@Injectable({ providedIn: 'root' })
export class StaffGuard implements CanActivate {
  constructor(private router: Router) {}

  canActivate(): boolean {
    if (!playerProfile.current()) {
      this.router.navigate(['/']);
      return false;
    }
    if (adminSession.token() || staffSession.token()) return true;
    this.router.navigate(['/admin/login']);
    return false;
  }
}
