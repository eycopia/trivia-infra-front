import { storage } from './storage';

/**
 * Sesiones de administración.
 *
 * - Administrador: la clave da un token que se guarda en sessionStorage, por lo que
 *   se olvida al cerrar la pestaña o el navegador (recargar no la pide de nuevo).
 * - Staff: el token se obtiene una sola vez con un código de activación y se guarda
 *   en el dispositivo (localStorage) junto con la matrícula a la que pertenece.
 */
const ADMIN_KEY = 'admin_token';
const STAFF_TOKEN_KEY = 'staff_token';
const STAFF_PLAYER_KEY = 'staff_player';

const memory = new Map<string, string>();

function session(): Storage | null {
  try {
    const ss = window.sessionStorage;
    ss.setItem('__trivia_probe__', '1');
    ss.removeItem('__trivia_probe__');
    return ss;
  } catch {
    return null;
  }
}

// Las versiones anteriores guardaban la clave del admin para siempre: borrarla
storage.remove(ADMIN_KEY);

export const adminSession = {
  token(): string | null {
    const ss = session();
    try {
      if (ss) return ss.getItem(ADMIN_KEY);
    } catch { /* memoria */ }
    return memory.get(ADMIN_KEY) ?? null;
  },

  set(token: string) {
    memory.set(ADMIN_KEY, token);
    try {
      session()?.setItem(ADMIN_KEY, token);
    } catch { /* queda en memoria */ }
  },

  clear() {
    memory.delete(ADMIN_KEY);
    try {
      session()?.removeItem(ADMIN_KEY);
    } catch { /* ignorar */ }
  }
};

export const staffSession = {
  /** Token del staff, solo si pertenece a la matrícula con sesión activa */
  token(): string | null {
    const token = storage.get(STAFF_TOKEN_KEY);
    const owner = storage.get(STAFF_PLAYER_KEY);
    const current = (storage.get('player_extra') || '').replace(/\s+/g, '').toUpperCase();
    return token && owner && owner === current ? token : null;
  },

  set(token: string, playerId: string) {
    storage.set(STAFF_TOKEN_KEY, token);
    storage.set(STAFF_PLAYER_KEY, playerId);
  },

  clear() {
    storage.remove(STAFF_TOKEN_KEY);
    storage.remove(STAFF_PLAYER_KEY);
  }
};
