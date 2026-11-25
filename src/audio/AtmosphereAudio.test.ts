import { describe, expect, it } from 'vitest';
import { AtmosphereAudio } from './AtmosphereAudio';

describe('AtmosphereAudio', () => {
  it('instantiates cleanly without throwing in non-browser or test environments', () => {
    const audio = new AtmosphereAudio();
    expect(audio.isAudioUnlocked).toBe(false);
    expect(audio.muted).toBe(false);
    expect(audio.masterVolume).toBe(0.5);

    // Mute control
    audio.setMuted(true);
    expect(audio.muted).toBe(true);
    audio.setMuted(false);
    expect(audio.muted).toBe(false);

    // Volume control clamping
    audio.setMasterVolume(0.8);
    expect(audio.masterVolume).toBe(0.8);
    audio.setMasterVolume(1.5);
    expect(audio.masterVolume).toBe(1.0);
    audio.setMasterVolume(-0.2);
    expect(audio.masterVolume).toBe(0);

    // Safe calling of update and unlock without web audio
    expect(() => audio.update(0.1)).not.toThrow();
    expect(() => audio.playOccasionalFootstep()).not.toThrow();
    expect(() => audio.playOfficialActivity()).not.toThrow();
    expect(() => audio.unlock()).not.toThrow();

    // Clean disposal
    expect(() => audio.dispose()).not.toThrow();
    expect(audio.isAudioUnlocked).toBe(false);
  });
});
