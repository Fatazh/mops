/**
 * Sintesis suara gending pentatonis lembut (laras slendro/pelog ringan)
 * memakai Web Audio API murni — tanpa file MP3 eksternal.
 */
const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
const PATTERN = [0, 2, 4, 3, 5, 4, 2, 1, 3, 4, 6, 4];

export class PentatonicChime {
  private ctx: AudioContext | null = null;
  private timerId: number | null = null;
  private step = 0;
  private isPlaying = false;

  public get playing(): boolean {
    return this.isPlaying;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    return this.ctx;
  }

  private strikeNote(freq: number, intensity = 0.055): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;

    // Nada utama (menyerupai bilah saron / bonang halus)
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Harmonik atas hangat
    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2.003, now);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.exponentialRampToValueAtTime(intensity, now + 0.045);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.0001, now);
    harmGain.gain.exponentialRampToValueAtTime(intensity * 0.2, now + 0.03);
    harmGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, now);

    osc.connect(oscGain);
    harmonic.connect(harmGain);
    oscGain.connect(filter);
    harmGain.connect(filter);
    filter.connect(ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 3.5);
    harmonic.stop(now + 1.7);
  }

  public start(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (this.isPlaying) return true;
    this.isPlaying = true;

    const playNext = () => {
      if (!this.isPlaying) return;
      const idx = PATTERN[this.step % PATTERN.length];
      const freq = PENTATONIC_HZ[idx];
      this.strikeNote(freq, 0.05);

      // Tambah denting gong lembut tiap akhir frasa
      if (this.step % 6 === 0) {
        this.strikeNote(130.81, 0.032);
      }

      this.step += 1;
    };

    playNext();
    this.timerId = window.setInterval(playNext, 2200);
    return true;
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    return this.start();
  }
}
