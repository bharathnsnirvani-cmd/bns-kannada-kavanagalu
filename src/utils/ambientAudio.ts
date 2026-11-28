/**
 * Original Web Audio API meditative acoustic tanpura-inspired ambient engine.
 * Strictly off by default; never autoplays. Uses gentle harmonic sine/triangle
 * resonances tuned to a soothing classical Sa-Pa-Sa chord (D3, A3, D4, F#4).
 */
class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private lfos: OscillatorNode[] = [];
  private playing = false;

  public isPlaying(): boolean {
    return this.playing;
  }

  public start(): void {
    if (this.playing) return;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    const now = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.Q.setValueAtTime(0.8, now);

    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.065, now + 2.2);

    filter.connect(master);
    master.connect(this.ctx.destination);
    this.masterGain = master;

    // Gentle classical tanpura harmonic intervals (D3, A3, D4, A4)
    const tones: Array<{ freq: number; gain: number; type: OscillatorType; lfoRate: number }> = [
      { freq: 146.83, gain: 0.42, type: 'sine', lfoRate: 0.11 },
      { freq: 220.0, gain: 0.28, type: 'triangle', lfoRate: 0.17 },
      { freq: 293.66, gain: 0.22, type: 'sine', lfoRate: 0.09 },
      { freq: 440.0, gain: 0.08, type: 'sine', lfoRate: 0.14 },
    ];

    this.oscillators = [];
    this.lfos = [];

    for (const tone of tones) {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();

      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.freq, now);
      oscGain.gain.setValueAtTime(tone.gain, now);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(tone.lfoRate, now);
      lfoGain.gain.setValueAtTime(tone.gain * 0.25, now);

      lfo.connect(lfoGain);
      lfoGain.connect(oscGain.gain);

      osc.connect(oscGain);
      oscGain.connect(filter);

      osc.start(now);
      lfo.start(now);
      this.oscillators.push(osc);
      this.lfos.push(lfo);
    }

    this.playing = true;
  }

  public stop(): void {
    if (!this.playing || !this.ctx || !this.masterGain) {
      this.playing = false;
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
      this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    } catch {
      // Ignore gain ramp errors during teardown
    }

    const oscs = [...this.oscillators];
    const lfos = [...this.lfos];
    this.oscillators = [];
    this.lfos = [];
    this.ctx = null;
    this.masterGain = null;
    this.playing = false;

    window.setTimeout(() => {
      oscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // already stopped
        }
      });
      lfos.forEach((l) => {
        try {
          l.stop();
        } catch {
          // already stopped
        }
      });
      void ctx.close();
    }, 900);
  }

  public toggle(): boolean {
    if (this.playing) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }
}

export const ambientAudio = new AmbientAudioEngine();
