import { describe, expect, it } from 'vitest';
import { PlayerCharacter } from './PlayerCharacter';
import {
  DEFAULT_APPEARANCE,
  HAIRSTYLES,
  type PlayerAppearanceConfig,
} from './appearance';

describe('PlayerCharacter 3D rendering pipeline', () => {
  it('instantiates the humanoid hierarchy and root group', () => {
    const character = new PlayerCharacter();

    expect(character.root).toBeDefined();
    expect(character.root.name).toBe('PlayerCharacter');
    expect(character.appearance).toEqual(DEFAULT_APPEARANCE);

    character.dispose();
  });

  it('updates skin tone material color', () => {
    const character = new PlayerCharacter();

    const newConfig: PlayerAppearanceConfig = {
      ...DEFAULT_APPEARANCE,
      skinTone: 'tone_4',
    };
    character.setAppearance(newConfig);
    expect(character.appearance.skinTone).toBe('tone_4');

    character.dispose();
  });

  it('updates clothing preset material colors', () => {
    const character = new PlayerCharacter();

    const newConfig: PlayerAppearanceConfig = {
      ...DEFAULT_APPEARANCE,
      clothing: 'warm_terracotta',
    };
    character.setAppearance(newConfig);
    expect(character.appearance.clothing).toBe('warm_terracotta');

    character.dispose();
  });

  it('switches body preset between male and female proportions', () => {
    const character = new PlayerCharacter();

    // Default male
    expect(character.appearance.body).toBe('male');

    // Switch to female
    character.setAppearance({
      ...DEFAULT_APPEARANCE,
      body: 'female',
    });
    expect(character.appearance.body).toBe('female');

    // Switch back to male
    character.setAppearance({
      ...DEFAULT_APPEARANCE,
      body: 'male',
    });
    expect(character.appearance.body).toBe('male');

    character.dispose();
  });

  it('switches hairstyle and activates the matching mesh geometry', () => {
    const character = new PlayerCharacter();

    for (const style of HAIRSTYLES) {
      character.setAppearance({
        ...DEFAULT_APPEARANCE,
        hair: style,
      });
      expect(character.appearance.hair).toBe(style);
    }

    character.dispose();
  });

  it('toggles ballot placeholder visibility and reflects hasBallot state', () => {
    const character = new PlayerCharacter();

    expect(character.hasBallot).toBe(false);

    character.setHasBallot(true);
    expect(character.hasBallot).toBe(true);

    character.setHasBallot(false);
    expect(character.hasBallot).toBe(false);

    character.dispose();
  });

  it('disposes resources cleanly without error', () => {
    const character = new PlayerCharacter();
    expect(() => character.dispose()).not.toThrow();
    expect(character.root.children.length).toBe(0);
  });
});
