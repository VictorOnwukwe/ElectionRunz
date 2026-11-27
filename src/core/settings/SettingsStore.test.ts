import { describe, expect, it } from 'vitest';
import { MemoryStorage, SafeLocalStorage, SettingsStore } from './SettingsStore';
import { DEFAULT_APPEARANCE } from '../../player/appearance';

describe('SettingsStore persistence and safety', () => {
  it('defaults safely to English and default appearance on first launch with empty storage', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });

    expect(settings.getLanguage()).toBe('en');
    expect(settings.getAppearance()).toEqual(DEFAULT_APPEARANCE);
    expect(settings.getSettings()).toEqual({
      language: 'en',
      appearance: DEFAULT_APPEARANCE,
      difficulty: 'medium',
    });
  });

  it('persists language and character appearance across reloads', () => {
    const storage = new MemoryStorage();

    // First session
    const session1 = new SettingsStore({ storage });
    session1.setLanguage('pcm');
    session1.setAppearance({
      body: 'female',
      skinTone: 'tone_4',
      hair: 'afro',
      clothing: 'warm_terracotta',
    });

    // Simulated page reload / new session with same storage
    const session2 = new SettingsStore({ storage });
    expect(session2.getLanguage()).toBe('pcm');
    expect(session2.getAppearance()).toEqual({
      body: 'female',
      skinTone: 'tone_4',
      hair: 'afro',
      clothing: 'warm_terracotta',
    });
  });

  it('emits appearanceChanged event on valid appearance update', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });
    const events: unknown[] = [];
    settings.events.on('appearanceChanged', (e) => events.push(e.appearance));

    const updated = {
      body: 'female' as const,
      skinTone: 'tone_1' as const,
      hair: 'braids' as const,
      clothing: 'indigo_casual' as const,
    };
    settings.setAppearance(updated);
    expect(events).toEqual([updated]);
  });

  it('handles corrupted appearance in storage safely by sanitizing to safe defaults', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'election_day_settings_v1',
      JSON.stringify({
        language: 'en',
        appearance: { body: 'alien', skinTone: 'neon_green' },
      }),
    );

    const settings = new SettingsStore({ storage });
    expect(settings.getAppearance().body).toBe(DEFAULT_APPEARANCE.body);
    expect(settings.getAppearance().skinTone).toBe(DEFAULT_APPEARANCE.skinTone);
    expect(settings.getAppearance().hair).toBe(DEFAULT_APPEARANCE.hair);
    expect(settings.getAppearance().clothing).toBe(DEFAULT_APPEARANCE.clothing);
  });

  it('emits languageChanged event on valid update', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });
    const events: string[] = [];
    settings.events.on('languageChanged', (e) => events.push(e.language));

    settings.setLanguage('pcm');
    expect(events).toEqual(['pcm']);

    // Setting same language again emits nothing
    settings.setLanguage('pcm');
    expect(events).toEqual(['pcm']);
  });

  it('handles invalid language codes in storage safely by defaulting to English', () => {
    const storage = new MemoryStorage();
    storage.setItem('election_day_settings_v1', JSON.stringify({ language: 'french' }));

    const settings = new SettingsStore({ storage });
    expect(settings.getLanguage()).toBe('en');
  });

  it('handles corrupted JSON in storage safely', () => {
    const storage = new MemoryStorage();
    storage.setItem('election_day_settings_v1', '{corrupt json!!!}');

    const settings = new SettingsStore({ storage });
    expect(settings.getLanguage()).toBe('en');
  });

  it('handles empty string or non-object in storage safely', () => {
    const storage = new MemoryStorage();
    storage.setItem('election_day_settings_v1', '12345');

    const settings = new SettingsStore({ storage });
    expect(settings.getLanguage()).toBe('en');
  });

  it('rejects invalid language when calling setLanguage()', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });

    const ok = settings.setLanguage('invalid_lang' as never);
    expect(ok).toBe(false);
    expect(settings.getLanguage()).toBe('en');
  });

  it('resets settings and storage back to default', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });
    settings.setLanguage('pcm');
    expect(settings.getLanguage()).toBe('pcm');

    settings.reset();
    expect(settings.getLanguage()).toBe('en');
    expect(storage.getItem('election_day_settings_v1')).toBeNull();
  });

  it('SafeLocalStorage handles environments without window/localStorage without throwing', () => {
    const safe = new SafeLocalStorage();
    expect(() => safe.getItem('key')).not.toThrow();
    expect(() => safe.setItem('key', 'val')).not.toThrow();
    expect(() => safe.removeItem('key')).not.toThrow();
  });
});
