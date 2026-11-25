import { describe, expect, it } from 'vitest';
import { SoundEffects } from './SoundEffects';

describe('SoundEffects', () => {
  it('instantiates and executes playDeposit cleanly without error in non-browser environments', () => {
    const sfx = new SoundEffects();
    expect(() => sfx.playDeposit()).not.toThrow();
    expect(() => sfx.dispose()).not.toThrow();
  });
});
