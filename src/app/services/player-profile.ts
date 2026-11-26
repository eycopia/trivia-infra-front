import { storage } from './storage';

export interface PlayerProfile {
  name: string;
  extra: string;
  avatar: string;
}

/** Último jugador que usó este dispositivo: sobrevive al "Salir" */
const LAST_KEY = 'last_player';

function isValid(p: Partial<PlayerProfile> | null | undefined): p is PlayerProfile {
  return !!p && !!p.name && !!p.avatar && String(p.extra || '').replace(/\s+/g, '').length >= 4;
}

/**
 * Datos del jugador en el dispositivo.
 * - Sesión activa: claves player_* (las usa el resto de la app).
 * - Perfil recordado: se conserva al salir para ofrecer "Continuar" en el login.
 */
export const playerProfile = {
  /** Sesión activa o null */
  current(): PlayerProfile | null {
    const p = {
      name: storage.get('player_name') || '',
      extra: (storage.get('player_extra') || '').replace(/\s+/g, ''),
      avatar: storage.get('player_avatar') || ''
    };
    return isValid(p) ? p : null;
  },

  /** Perfil recordado (último que salió) o null */
  last(): PlayerProfile | null {
    try {
      const raw = storage.get(LAST_KEY);
      const p = raw ? JSON.parse(raw) : null;
      return isValid(p) ? { name: p.name, extra: p.extra, avatar: p.avatar } : null;
    } catch {
      return null;
    }
  },

  /** Inicia sesión con estos datos y los recuerda */
  activate(p: PlayerProfile) {
    storage.set('player_name', p.name);
    storage.set('player_extra', p.extra);
    storage.set('player_avatar', p.avatar);
    storage.set('player_id', p.extra);
    storage.set(LAST_KEY, JSON.stringify(p));
  },

  /** Cierra la sesión pero recuerda los datos (con lo último confirmado por el servidor) */
  logout() {
    const active = this.current();
    if (active) storage.set(LAST_KEY, JSON.stringify(active));
    storage.remove('player_name');
    storage.remove('player_extra');
    storage.remove('player_avatar');
    storage.remove('player_id');
    storage.remove('game_id');
  }
};
