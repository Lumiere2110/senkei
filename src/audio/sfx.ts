/**
 * Procedural sci-fi sound effects via Web Audio API.
 * Zero external audio asset dependencies; cleanly toggleable.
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
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public click(): void {
    this.playTone(620, 740, 0.045, 'triangle', 0.045);
  }

  public jump(): void {
    this.playTone(260, 520, 0.13, 'sine', 0.065);
  }

  public vectorLaunch(): void {
    this.playTone(280, 780, 0.19, 'sine', 0.08);
    this.playTone(420, 960, 0.16, 'triangle', 0.04, 0.03);
  }

  public matrixTransform(): void {
    this.playTone(220, 440, 0.22, 'sawtooth', 0.045);
    this.playTone(330, 660, 0.25, 'triangle', 0.065, 0.05);
  }

  public switchUnlock(): void {
    this.playTone(587.33, 880, 0.14, 'triangle', 0.08);
    this.playTone(880, 1174.66, 0.2, 'sine', 0.08, 0.09);
  }

  public undo(): void {
    this.playTone(480, 300, 0.09, 'triangle', 0.055);
  }

  public fail(): void {
    this.playTone(210, 95, 0.24, 'sawtooth', 0.065);
    this.playTone(155, 80, 0.25, 'square', 0.035, 0.06);
  }

  public clear(): void {
    this.playTone(523.25, 523.25, 0.13, 'triangle', 0.08, 0);
    this.playTone(659.25, 659.25, 0.13, 'triangle', 0.08, 0.09);
    this.playTone(783.99, 783.99, 0.16, 'triangle', 0.08, 0.18);
    this.playTone(1046.5, 1046.5, 0.3, 'sine', 0.09, 0.28);
  }
}

export const sfx = new SoundEngine();
