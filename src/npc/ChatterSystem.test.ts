import { describe, expect, it } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { Civilian } from './Civilian';
import { ChatterSystem } from './ChatterSystem';
import { ACT_1_CHATTER } from './chatterData';

describe('ChatterSystem & chatterData', () => {
  it('chatter data is politically neutral and has English and Pidgin for all entries', () => {
    expect(ACT_1_CHATTER.length).toBeGreaterThanOrEqual(10);
    const forbiddenKeywords = ['apc', 'pdp', 'lp', 'nnpc', 'tinubu', 'obi', 'atiku', 'buhari'];

    for (const item of ACT_1_CHATTER) {
      expect(item.id).toBeTruthy();
      expect(item.category).toBeTruthy();
      expect(item.text.en).toBeTruthy();
      expect(item.text.pcm).toBeTruthy();

      const combined = `${item.text.en} ${item.text.pcm}`.toLowerCase();
      for (const kw of forbiddenKeywords) {
        expect(combined).not.toContain(kw);
      }
    }
  });

  it('triggers chatter from eligible nearby civilians and avoids rapid repeats', () => {
    const i18n = new LocalizationService('en');
    const chatter = new ChatterSystem({
      i18n,
      minIntervalSeconds: 10,
      maxIntervalSeconds: 15,
      bubbleDurationSeconds: 4,
      playerProximityRadius: 10,
    });

    const civ1 = new Civilian('civ_01', { x: 2, z: 2, yaw: 0 }, { initialState: 'queued' });
    const civFar = new Civilian('civ_far', { x: 50, z: 50, yaw: 0 }, { initialState: 'queued' });
    const civilians = [civ1, civFar];

    // Player at (0, 0): civ1 is within 10m, civFar is out of range
    const spoken = chatter.triggerRandomChatter(0, 0, civilians);
    expect(spoken).not.toBeNull();
    expect(spoken?.speakerId).toBe('civ_01');
    expect(spoken?.timer).toBe(4);
    expect(chatter.currentChatter).toBe(spoken);

    // Coordinate updates with speaker
    civ1.walkTo({ x: 3, z: 3, yaw: 0 }, 'moving_forward');
    chatter.update(1.0, 0, 0, civilians);
    expect(chatter.currentChatter?.speakerX).toBe(civ1.x);

    // Bubble clears after duration
    chatter.update(3.5, 0, 0, civilians);
    expect(chatter.currentChatter).toBeNull();

    chatter.dispose();
  });

  it('respects language switching dynamically', () => {
    const i18n = new LocalizationService('en');
    const chatter = new ChatterSystem({ i18n });
    const civ = new Civilian('civ_test', { x: 1, z: 1, yaw: 0 });

    const spokenEn = chatter.triggerRandomChatter(0, 0, [civ], ACT_1_CHATTER[0]);
    expect(spokenEn?.text).toBe(ACT_1_CHATTER[0]?.text.en);

    chatter.clearCurrent();
    i18n.setLanguage('pcm');

    const spokenPcm = chatter.triggerRandomChatter(0, 0, [civ], ACT_1_CHATTER[0]);
    expect(spokenPcm?.text).toBe(ACT_1_CHATTER[0]?.text.pcm);

    chatter.dispose();
  });

  it('pauses and clears current chatter during modal/locked phases', () => {
    const i18n = new LocalizationService('en');
    const chatter = new ChatterSystem({ i18n });
    const civ = new Civilian('civ_test', { x: 1, z: 1, yaw: 0 });

    chatter.triggerRandomChatter(0, 0, [civ]);
    expect(chatter.currentChatter).not.toBeNull();

    chatter.pause();
    expect(chatter.isPaused).toBe(true);
    expect(chatter.currentChatter).toBeNull();

    chatter.resume();
    expect(chatter.isPaused).toBe(false);

    chatter.dispose();
  });
});
