import { computed, Injectable, signal } from '@angular/core';
import { DARK_SWATCH } from './data/defaults';

export type ThemePref = 'auto' | 'light' | 'dark';
const KEY = 'manteiga.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly pref = signal<ThemePref>(this.load());
  private systemDark = signal(false);
  readonly isDark = computed(() => (this.pref() === 'auto' ? this.systemDark() : this.pref() === 'dark'));

  constructor() {
    if (typeof matchMedia !== 'undefined') {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      this.systemDark.set(mq.matches);
      mq.addEventListener?.('change', (e) => this.systemDark.set(e.matches));
    }
  }

  private load(): ThemePref {
    try {
      const v = localStorage.getItem(KEY);
      return v === 'light' || v === 'dark' ? v : 'auto';
    } catch {
      return 'auto';
    }
  }

  set(pref: ThemePref) {
    this.pref.set(pref);
    try {
      if (pref === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, pref);
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
    const root = document.documentElement;
    if (pref === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', pref);
  }

  /** Cor de categoria/cartão ajustada para o tema atual. */
  paint(hex: string): string {
    return this.isDark() ? (DARK_SWATCH[hex.toLowerCase()] ?? hex) : hex;
  }
}
