import { Component, Input, OnChanges } from '@angular/core';

/**
 * Código QR generado en el navegador.
 * La librería `qrcode` se descarga solo cuando se muestra este componente
 * (import dinámico): los celulares de los jugadores no la cargan.
 */
@Component({
  selector: 'app-qr-code',
  standalone: true,
  template: `
    @if (dataUrl) {
      <img [src]="dataUrl" [alt]="'Código QR para entrar a ' + url"
           class="block w-full h-full object-contain rounded-2xl bg-smoke select-none" draggable="false">
    } @else if (failed) {
      <div class="w-full h-full rounded-2xl bg-smoke/5 border border-surface-border flex items-center justify-center text-center p-4 text-smoke/60 text-sm">
        No se pudo generar el QR.<br>Entra a {{ url }}
      </div>
    } @else {
      <div class="w-full h-full rounded-2xl bg-smoke/5 border border-surface-border animate-pulse"></div>
    }
  `
})
export class QrCodeComponent implements OnChanges {
  /** Dirección que abre el QR */
  @Input({ required: true }) url = '';

  dataUrl = '';
  failed = false;

  async ngOnChanges() {
    this.failed = false;
    if (!this.url) return;
    try {
      const mod: any = await import('qrcode');
      const qr = mod.default ?? mod;
      // Alta resolución para que se vea nítido proyectado; colores de la paleta
      this.dataUrl = await qr.toDataURL(this.url, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#0B132B', light: '#F5F3F4' }
      });
    } catch (err) {
      console.error('No se pudo generar el QR', err);
      this.failed = true;
    }
  }
}
