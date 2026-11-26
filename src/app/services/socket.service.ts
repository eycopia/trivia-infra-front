import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { storage } from './storage';

export interface JoinGamePayload {
  gameId: string;
  name: string;
  extra: string;
  avatar: string;
}

const DEVICE_TOKEN_KEY = 'trivia_dt';
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

@Injectable({ providedIn: 'root' })
export class SocketService {
  private socket: Socket;
  private lastJoin: JoinGamePayload | null = null;
  private connectHandlers: Array<() => void> = [];

  constructor() {
    this.socket = io(environment.socketUrl);

    // En cada (re)conexión —p. ej. tras bloquear la pantalla del celular— volver a unirse
    this.socket.on('connect', () => {
      if (this.lastJoin) this.emitJoin(this.lastJoin);
      this.connectHandlers.forEach(fn => fn());
    });

    // Al volver a la pestaña (p. ej. tras desbloquear el celular), reconectar de inmediato
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !this.socket.connected) {
          this.socket.connect();
        }
      });
    }
  }

  get socketId() {
    return this.socket.id;
  }

  get connected() {
    return this.socket.connected;
  }

  emit(event: string, data?: any) {
    this.socket.emit(event, data);
  }

  fromEvent<T>(event: string): Observable<T> {
    return new Observable<T>((observer) => {
      const handler = (data: T) => observer.next(data);
      this.socket.on(event, handler);
      // Quitar solo este handler (no los de otros componentes)
      return () => this.socket.off(event, handler);
    });
  }

  /**
   * Se ejecuta en cada reconexión del socket. Devuelve una función para dejar de escuchar.
   */
  onReconnect(fn: () => void): () => void {
    this.connectHandlers.push(fn);
    return () => {
      this.connectHandlers = this.connectHandlers.filter(h => h !== fn);
    };
  }

  /**
   * Une al jugador a un juego y recuerda los datos para reconectarse solo.
   */
  joinGame(payload: JoinGamePayload) {
    this.lastJoin = payload;
    if (this.socket.connected) this.emitJoin(payload);
    // Si no está conectado, el handler de 'connect' lo enviará
  }

  /**
   * Reintenta la unión (botón "Reintentar" del jugador): reconecta si hace falta.
   */
  retryJoin() {
    if (!this.socket.connected) {
      this.socket.connect(); // el handler de 'connect' reenvía la unión
    } else if (this.lastJoin) {
      this.emitJoin(this.lastJoin);
    }
  }

  leaveGame() {
    this.lastJoin = null;
  }

  private emitJoin(payload: JoinGamePayload) {
    this.socket.emit('JOIN_GAME', { ...payload, deviceToken: SocketService.getDeviceToken() });
  }

  disconnect() {
    if (this.socket) this.socket.disconnect();
  }

  /**
   * Identificador persistente del dispositivo (localStorage + cookie).
   * Limita a una inscripción por dispositivo en cada juego.
   */
  static getDeviceToken(): string {
    let token: string | null = storage.get(DEVICE_TOKEN_KEY);

    if (!token) {
      const match = document.cookie.match(new RegExp('(?:^|; )' + DEVICE_TOKEN_KEY + '=([^;]*)'));
      token = match ? decodeURIComponent(match[1]) : null;
    }

    if (!token) {
      token = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : Date.now().toString(36) + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    }

    storage.set(DEVICE_TOKEN_KEY, token);
    document.cookie = `${DEVICE_TOKEN_KEY}=${encodeURIComponent(token)}; max-age=${ONE_YEAR_SECONDS}; path=/; SameSite=Lax`;

    return token;
  }
}
