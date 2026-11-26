/**
 * Acceso seguro a localStorage.
 *
 * En iPhone, Safari con "Bloquear todas las cookies", algunos navegadores internos
 * (apps de mensajería) o el modo restringido hacen que `localStorage` lance una
 * excepción al leer o escribir. Sin este envoltorio, el botón "¡CONTINUAR!" no hacía
 * nada y el jugador no podía unirse. Si el almacenamiento falla se usa memoria:
 * funciona mientras la pestaña siga abierta.
 */
const memory = new Map<string, string>();

function native(): Storage | null {
  try {
    const ls = window.localStorage;
    const probe = '__trivia_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

let cached: Storage | null | undefined;
function store(): Storage | null {
  if (cached === undefined) cached = native();
  return cached;
}

export const storage = {
  get(key: string): string | null {
    const ls = store();
    if (ls) {
      try {
        return ls.getItem(key);
      } catch { /* cae a memoria */ }
    }
    return memory.has(key) ? memory.get(key)! : null;
  },

  set(key: string, value: string): void {
    memory.set(key, value);
    const ls = store();
    if (ls) {
      try {
        ls.setItem(key, value);
      } catch { /* cuota llena o bloqueado: queda en memoria */ }
    }
  },

  remove(key: string): void {
    memory.delete(key);
    const ls = store();
    if (ls) {
      try {
        ls.removeItem(key);
      } catch { /* ignorar */ }
    }
  },

  /** true si los datos sobreviven a recargar la página */
  get persistent(): boolean {
    return !!store();
  }
};
