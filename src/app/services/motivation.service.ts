import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { storage } from './storage';

const STORAGE_KEY = 'motivation_phrases';

/**
 * Frases de motivación para las pantallas de espera.
 * Se descargan una vez al entrar (lista de juegos / host) y se guardan en el
 * almacenamiento del navegador: no hay socket ni peticiones durante el juego.
 */
@Injectable({ providedIn: 'root' })
export class MotivationService {
  private http = inject(HttpClient);
  private loading = false;
  /** Quienes esperan la descarga en curso (p. ej. la frase del lobby) */
  private pending: Array<(phrases: string[]) => void> = [];

  /** Frases guardadas en el dispositivo */
  phrases(): string[] {
    try {
      const raw = storage.get(STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter((t: unknown) => typeof t === 'string' && t.trim()) : [];
    } catch {
      return [];
    }
  }

  /** Descarga las frases y las guarda. Si falla se conservan las anteriores. */
  refresh(onDone?: (phrases: string[]) => void) {
    if (onDone) this.pending.push(onDone);
    if (this.loading) return; // ya hay una descarga en curso: avisará al terminar
    this.loading = true;
    const finish = () => {
      this.loading = false;
      const callbacks = this.pending;
      this.pending = [];
      const list = this.phrases();
      callbacks.forEach(cb => cb(list));
    };
    this.http.get<string[]>(`${environment.apiUrl}/api/list-motivation`).subscribe({
      next: (list) => {
        if (Array.isArray(list)) {
          storage.set(STORAGE_KEY, JSON.stringify(list));
        }
        finish();
      },
      error: () => finish()
    });
  }

  /** Usa lo guardado; solo descarga si aún no hay nada (p. ej. entró directo con un link) */
  ensureLoaded(onDone?: (phrases: string[]) => void) {
    const current = this.phrases();
    if (current.length) {
      onDone?.(current);
    } else {
      this.refresh(onDone);
    }
  }
}
