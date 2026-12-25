// Overdrive — Procedural Web Audio Synthesizer (RC Motor, Drift, Weapons, Chimes)

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.motorOsc = null;
    this.motorGain = null;
    this.driftGain = null;
    this.noiseBuf = null;
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.motorGain && this.ctx) {
      this.motorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.driftGain && this.ctx) {
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  ensure() {
    if (this.muted) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this._setupContinuous();
      } catch {
        return false;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _setupContinuous() {
    const ctx = this.ctx;
    // White noise buffer for drift screech & explosions
    const len = ctx.sampleRate * 1.2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Electric RC brushless motor whine
    this.motorOsc = ctx.createOscillator();
    this.motorOsc.type = "sawtooth";
    this.motorOsc.frequency.value = 110;
    const mFilter = ctx.createBiquadFilter();
    mFilter.type = "lowpass";
    mFilter.frequency.value = 620;
    this.motorGain = ctx.createGain();
    this.motorGain.gain.value = 0;
    this.motorOsc.connect(mFilter);
    mFilter.connect(this.motorGain);
    this.motorGain.connect(ctx.destination);
    this.motorOsc.start();

    // Tire drift screech
    const driftSrc = ctx.createBufferSource();
    driftSrc.buffer = this.noiseBuf;
    driftSrc.loop = true;
    const dFilter = ctx.createBiquadFilter();
    dFilter.type = "bandpass";
    dFilter.frequency.value = 1450;
    dFilter.Q.value = 3.2;
    this.driftGain = ctx.createGain();
    this.driftGain.gain.value = 0;
    driftSrc.connect(dFilter);
    dFilter.connect(this.driftGain);
    this.driftGain.connect(ctx.destination);
    driftSrc.start();
  }

  updateEngine(speedRatio, drifting, nitroActive, active) {
    if (!this.ctx || !this.motorGain) return;
    const t = this.ctx.currentTime;
    if (this.muted || !active) {
      this.motorGain.gain.setTargetAtTime(0, t, 0.06);
      this.driftGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }
    const clamped = Math.max(0, Math.min(1.4, speedRatio));
    const freq = 95 + clamped * 240 + (nitroActive ? 95 : 0);
    this.motorOsc.frequency.setTargetAtTime(freq, t, 0.04);
    this.motorGain.gain.setTargetAtTime(0.028 + clamped * 0.032, t, 0.05);
    this.driftGain.gain.setTargetAtTime(drifting && clamped > 0.25 ? 0.042 : 0, t, 0.04);
  }

  _tone(freq, dur, type = "triangle", vol = 0.12, endFreq = null) {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  _noise(dur, filterFreq = 600, vol = 0.16) {
    if (!this.ensure() || !this.noiseBuf) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(filterFreq, t);
    f.frequency.exponentialRampToValueAtTime(80, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur);
  }

  playClick() { this._tone(520, 0.06, "triangle", 0.08, 680); }
  playUpgrade() {
    this._tone(440, 0.09, "triangle", 0.11, 550);
    setTimeout(() => this._tone(660, 0.14, "triangle", 0.11, 880), 70);
  }
  playCountdown(go = false) {
    this._tone(go ? 880 : 440, go ? 0.34 : 0.16, go ? "sawtooth" : "triangle", go ? 0.14 : 0.12);
  }
  playCrate() {
    this._tone(520, 0.08, "sine", 0.11, 780);
    setTimeout(() => this._tone(780, 0.12, "sine", 0.11, 1040), 65);
  }
  playRocket() {
    this._tone(340, 0.22, "sawtooth", 0.1, 110);
    this._noise(0.18, 1800, 0.12);
  }
  playExplosion() {
    this._tone(120, 0.35, "sawtooth", 0.18, 32);
    this._noise(0.4, 900, 0.24);
  }
  playOil() { this._tone(210, 0.18, "sine", 0.12, 95); }
  playMineDrop() { this._tone(620, 0.08, "square", 0.08, 420); }
  playShockwave() {
    this._tone(260, 0.32, "sine", 0.18, 55);
    this._noise(0.25, 1400, 0.14);
  }
  playTurboRam() {
    this._tone(300, 0.26, "sawtooth", 0.12, 740);
  }
  playJump() { this._tone(240, 0.18, "sine", 0.1, 560); }
  playLand() { this._noise(0.1, 350, 0.12); }
  playLap(finalLap = false) {
    this._tone(587, 0.11, "triangle", 0.13);
    setTimeout(() => this._tone(finalLap ? 880 : 784, 0.22, "triangle", 0.13), 100);
  }
  playKO() {
    this._tone(523, 0.09, "square", 0.1);
    setTimeout(() => this._tone(784, 0.16, "square", 0.11), 80);
  }
  playVictory() {
    [523, 659, 784, 1046].forEach((n, i) => {
      setTimeout(() => this._tone(n, i === 3 ? 0.42 : 0.14, "triangle", 0.13), i * 110);
    });
  }
}

export const audio = new AudioEngine();
