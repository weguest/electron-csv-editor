import { Injectable, effect, signal } from '@angular/core';
import { getCsvApi } from '../electron-api';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  THEME_STORAGE_KEY,
  ThemePreference,
  sanitizeSettings,
} from '../settings';

function readCachedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly api = getCsvApi();
  readonly settings = signal<AppSettings>(readCachedSettings());

  constructor() {
    effect((onCleanup) => {
      const preference = this.settings().theme;
      const media =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(prefers-color-scheme: dark)')
          : null;

      const apply = () => {
        const resolved = preference === 'system' ? (media?.matches ? 'dark' : 'light') : preference;
        document.documentElement.setAttribute('data-theme', resolved);
      };

      apply();

      if (preference === 'system' && media) {
        media.addEventListener('change', apply);
        onCleanup(() => media.removeEventListener('change', apply));
      }

      try {
        localStorage.setItem(THEME_STORAGE_KEY, preference);
      } catch {
        // localStorage pode estar indisponível; o tema continua funcionando em memória.
      }
    });
  }

  /** Carregado antes do bootstrap da aplicação. */
  async load(): Promise<void> {
    if (!this.api) {
      return;
    }

    try {
      const stored = await this.api.loadSettings();
      if (stored) {
        this.settings.set(sanitizeSettings(stored));
      }
    } catch (error) {
      console.error('Não foi possível carregar as configurações.', error);
    }
  }

  async update(next: AppSettings): Promise<void> {
    const clean = sanitizeSettings(next);
    this.settings.set(clean);

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignora armazenamento local indisponível.
    }

    if (this.api) {
      try {
        await this.api.saveSettings(clean);
      } catch (error) {
        console.error('Não foi possível salvar as configurações.', error);
      }
    }
  }

  async setTheme(theme: ThemePreference): Promise<void> {
    await this.update({ ...this.settings(), theme });
  }

  async cycleTheme(): Promise<void> {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const current = order.indexOf(this.settings().theme);
    const next = order[(current + 1) % order.length];
    await this.setTheme(next);
  }
}
