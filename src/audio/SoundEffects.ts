/**
 * Lightweight, procedural audio using the standard Web Audio API.
 * Provides subtle, restrained auditory feedback for civic actions (e.g. paper ballot deposit)
 * without requiring external audio asset files or network downloads.
 */
export class SoundEffects {
  private ctx: AudioContext | null = null;

  /**
   * Plays a subtle, gentle sound of paper slipping into the ballot box slot.
   * Safe to call anywhere: fails gracefully if Web Audio is unsupported or restricted.
   */
  playDeposit(): void {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;

      // Soft, restrained paper slide and slot settlement
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);

      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // Audio is non-blocking feedback enhancement
    }
  }

  dispose(): void {
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
