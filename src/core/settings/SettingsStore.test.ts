import { describe, expect, it } from 'vitest';
import { MemoryStorage, SafeLocalStorage, SettingsStore } from './SettingsStore';

describe('SettingsStore persistence and safety', () => {
  it('defaults safely to English on first launch with empty storage', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });

    expect(settings.getLanguage()).toBe('en');
    expect(settings.getSettings()).toEqual({ language: 'en' });
  });

  it('persists language selection across reloads', () => {
    const storage = new MemoryStorage();

    // First session
    const session1 = new SettingsStore({ storage });
    expect(session1.getLanguage()).toBe('en');
    session1.setLanguage('pcm');
    expect(session1.getLanguage()).toBe('pcm');

    // Simulated page reload / new session with same storage
    const session2 = new SettingsStore({ storage });
    expect(session2.getLanguage()).toBe('pcm');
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
