// Original WebAudio tide sounds: bubbles, pearl chimes and a soft marimba loop.
export class TideAudio {
  constructor() { this.ctx = null; this.muted = false; this.beat = 0; }
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  step() { this.tone(210 + Math.random() * 60, 0.09, 'sine', 0.018, 330); }
  bump() { this.tone(92, 0.14, 'triangle', 0.05, 64); }
  pearl() { [880, 1174, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.32, 'sine', 0.045), i * 70)); }
  gate() { this.tone(146, 0.35, 'sawtooth', 0.02, 220); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.05), i * 110)); }
  flood() { this.tone(392, 0.7, 'sine', 0.05, 98); }
  musicTick(now) {
    if (!this.ctx || this.muted || now - this.beat < 620) return;
    this.beat = now;
    const notes = [262, 330, 392, 330, 294, 392, 440, 392];
    const n = notes[Math.floor(now / 620) % notes.length];
    this.tone(n, 0.55, 'triangle', 0.012);
    if (Math.floor(now / 620) % 4 === 0) this.tone(n / 2, 1.1, 'sine', 0.016);
  }
}
