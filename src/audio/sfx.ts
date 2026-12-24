/**
 * Lightweight procedural sound effects using Web Audio API.
 * No external audio files required; cleanly toggleable.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click(): void {
    this.playTone(540, 620, 0.05, 'triangle', 0.05);
  }

  public step(): void {
    this.playTone(340, 520, 0.11, 'sine', 0.08);
  }

  public undo(): void {
    this.playTone(460, 310, 0.09, 'triangle', 0.06);
  }

  public fail(): void {
    this.playTone(220, 110, 0.22, 'sawtooth', 0.07);
    this.playTone(170, 95, 0.24, 'square', 0.04, 0.06);
  }

  public clear(): void {
    this.playTone(523.25, 523.25, 0.14, 'triangle', 0.09, 0);
    this.playTone(659.25, 659.25, 0.14, 'triangle', 0.09, 0.1);
    this.playTone(783.99, 783.99, 0.18, 'triangle', 0.09, 0.2);
    this.playTone(1046.5, 1046.5, 0.28, 'sine', 0.1, 0.32);
  }
}

export const sfx = new SoundEngine();
