import { TypedEmitter } from '../TypedEmitter';
import { DEFAULT_LANGUAGE, isValidLanguage, type LanguageId } from '../i18n/types';
import {
  DEFAULT_APPEARANCE,
  isValidAppearanceConfig,
  sanitizeAppearanceConfig,
  type PlayerAppearanceConfig,
} from '../../player/appearance';
import { DEFAULT_DIFFICULTY, isValidDifficulty, type DifficultyLevel } from '../difficulty/difficultyProfiles';

export interface GameSettings {
  readonly language: LanguageId;
  readonly appearance: PlayerAppearanceConfig;
  readonly difficulty: DifficultyLevel;
}

export interface SettingsEvents {
  languageChanged: {
    readonly language: LanguageId;
  };
  appearanceChanged: {
    readonly appearance: PlayerAppearanceConfig;
  };
  difficultyChanged: {
    readonly difficulty: DifficultyLevel;
  };
  reset: void;
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SETTINGS_STORAGE_KEY = 'election_day_settings_v1';

/**
 * In-memory storage adapter for environments without window.localStorage (node tests, private mode fallback).
 */
export class MemoryStorage implements StorageAdapter {
  private readonly data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }
}

/**
 * Safe wrapper around browser localStorage that catches SecurityError or QuotaExceeded errors.
 */
export class SafeLocalStorage implements StorageAdapter {
  getItem(key: string): string | null {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(key, value);
    } catch {
      // Ignored gracefully (e.g. storage disabled or quota full)
    }
  }

  removeItem(key: string): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.removeItem(key);
    } catch {
      // Ignored
    }
  }
}

export interface SettingsStoreOptions {
  storage?: StorageAdapter;
  storageKey?: string;
}

/**
 * Small settings service that persists player preferences (such as selected language).
 * Handles missing, invalid, or corrupted local storage values, defaulting safely to English.
 */
export class SettingsStore {
  readonly events = new TypedEmitter<SettingsEvents>();
  private readonly storage: StorageAdapter;
  private readonly storageKey: string;
  private current: GameSettings;

  constructor(options?: SettingsStoreOptions) {
    this.storage =
      options?.storage ??
      (typeof window !== 'undefined' && window.localStorage
        ? new SafeLocalStorage()
        : new MemoryStorage());
    this.storageKey = options?.storageKey ?? SETTINGS_STORAGE_KEY;
    this.current = this.load();
  }

  getLanguage(): LanguageId {
    return this.current.language;
  }

  /**
   * Updates the language preference, persists it, and notifies subscribers.
   * Returns true if changed, false if invalid or unchanged.
   */
  setLanguage(language: LanguageId): boolean {
    if (!isValidLanguage(language)) return false;
    if (this.current.language === language) return true;

    this.current = { ...this.current, language };
    this.save();
    this.events.emit('languageChanged', { language });
    return true;
  }

  getAppearance(): PlayerAppearanceConfig {
    return { ...this.current.appearance };
  }

  /**
   * Updates player appearance configuration, persists it, and notifies subscribers.
   */
  setAppearance(appearance: PlayerAppearanceConfig): boolean {
    if (!isValidAppearanceConfig(appearance)) return false;

    this.current = { ...this.current, appearance: { ...appearance } };
    this.save();
    this.events.emit('appearanceChanged', { appearance: this.current.appearance });
    return true;
  }

  getDifficulty(): DifficultyLevel {
    return this.current.difficulty;
  }

  /** Persists the chosen difficulty. Unknown values are refused (the stored choice stays as it was). */
  setDifficulty(difficulty: DifficultyLevel): boolean {
    if (!isValidDifficulty(difficulty)) return false;
    if (this.current.difficulty === difficulty) return true;
    this.current = { ...this.current, difficulty };
    this.save();
    this.events.emit('difficultyChanged', { difficulty });
    return true;
  }

  getSettings(): Readonly<GameSettings> {
    return this.current;
  }

  /**
   * Resets settings back to defaults and clears storage.
   */
  reset(): void {
    this.current = {
      language: DEFAULT_LANGUAGE,
      appearance: { ...DEFAULT_APPEARANCE },
      difficulty: DEFAULT_DIFFICULTY,
    };
    try {
      this.storage.removeItem(this.storageKey);
    } catch {
      // Ignored
    }
    this.events.emit('reset', undefined as void);
  }

  dispose(): void {
    this.events.clear();
  }

  private load(): GameSettings {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) {
      return {
        language: DEFAULT_LANGUAGE,
        appearance: { ...DEFAULT_APPEARANCE },
        difficulty: DEFAULT_DIFFICULTY,
      };
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const lang = isValidLanguage(parsed.language) ? parsed.language : DEFAULT_LANGUAGE;
        const appearance = sanitizeAppearanceConfig(parsed.appearance);
        // A missing or unknown difficulty (older saves, hand-edited storage) falls back to Medium.
        const difficulty = isValidDifficulty(parsed.difficulty) ? parsed.difficulty : DEFAULT_DIFFICULTY;
        return { language: lang, appearance, difficulty };
      }
    } catch {
      // JSON parse error or corrupt structure: fallback to safe defaults
    }

    return {
      language: DEFAULT_LANGUAGE,
      appearance: { ...DEFAULT_APPEARANCE },
      difficulty: DEFAULT_DIFFICULTY,
    };
  }

  private save(): void {
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.current));
    } catch {
      // Graceful fallback
    }
  }
}
