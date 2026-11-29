// Synthesised sound for Jembatan Nusantara: every effect is made with the
// WebAudio API at run time — creaks, snaps, splashes, rocket roar and a
// success chime. No audio files, no network. Muted until the player
// interacts, per browser autoplay rules.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Create the audio context on first user gesture. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** Short filtered-noise burst (wood snap, splash, whoosh base). */
  noiseBurst(duration, filterFreq, gainValue, type = 'lowpass') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
  }

  /** A short pitched blip (UI click, place, coin). */
  blip(freq, duration, gainValue = 0.2, wave = 'sine') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  /** Wood creak: a low sawtooth that bends down. */
  creak() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  }

  snap() { this.noiseBurst(0.12, 900, 0.5, 'bandpass'); this.blip(90, 0.15, 0.3, 'triangle'); }
  splash() { this.noiseBurst(0.35, 700, 0.35); }
  place() { this.blip(520, 0.07, 0.18, 'triangle'); this.blip(780, 0.06, 0.12, 'triangle'); }
  coin() { this.blip(880, 0.09, 0.2); setTimeout(() => this.blip(1320, 0.12, 0.2), 70); }
  rocket() { this.noiseBurst(0.9, 500, 0.4); }
  fail() { this.blip(220, 0.25, 0.25, 'sawtooth'); this.blip(160, 0.35, 0.25, 'sawtooth'); }

  /** Contract-complete chime: a small pentatonic climb. */
  fanfare() {
    if (!this.ctx || this.muted) return;
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => this.blip(f, 0.22, 0.22), i * 110));
  }
}
