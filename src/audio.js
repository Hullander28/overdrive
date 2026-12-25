// Overdrive — Procedural Web Audio Synthesizer (RC Motor, Drift, Weapons, Chimes)


// ---------- Music data (16th-note steps) ----------
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// Chord roots are MIDI notes in the bass register; tones are semitone offsets.
const CHORDS = {
  C:  { root: 36, tones: [0, 4, 7, 11] },  // Cmaj7
  F:  { root: 41, tones: [0, 4, 7, 9] },  // Fmaj7
  G:  { root: 43, tones: [0, 4, 7, 10] }, // G7
  Am: { root: 45, tones: [0, 3, 7, 10] }, // Am7
  Dm: { root: 38, tones: [0, 3, 7, 10] }, // Dm7
  Em: { root: 40, tones: [0, 3, 7, 10] }, // Em7
};

// Bass tokens: "r" root, "8" octave, "5" fifth, "3" chord third, number = semitone offset, 0 = rest.
const MENU_SONG = {
  chords: ["C", "Am", "Dm", "G", "C", "Am", "F", "G"],
  // Light funk groove: kick on 1 & the "and" of 2, soft snare on 2 & 4, tick hats.
  drums: "K.h.h.h.S.h.h.hK".replace(/\s/g, "") + "K.h.h.h.S.h.h.hh",
  stab:  [0, 0, 0, 1.5, 0, 0, 1.2, 0, 0, 0, 0, 1.5, 0, 0, 0, 1.2],
  bass: [
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "r",0,"3",0,
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "3",0,"5",0,
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "r",0,"3",0,
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "5",0,"3","8",
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "r",0,"3",0,
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "3",0,"5",0,
    "r",0,"r","8", 0,"5",0,"r",  "8",0,"5",0, "r",0,"3",0,
    "r",0,"5",0, "8",0,"5",0, "r",0,"3",0, "5",0,"8",0,
  ],
  lead: new Array(128).fill(0),
};

const E5=76,G5=79,A5=81,B5=83,C5=72,D5=74,F5=77,C6=84,D6=86,E6=88,B4=71,A4=69,G4=67;
const RACE_SONG = {
  chords: ["C","C","F","G", "C","Am","F","G", "Am","F","C","G", "F","G","C","G"],
  drums: "K.h.h.h.S.hKh.h." + "K.h.h.KhS.h.h.hh",
  stab:  [0, 0, 1.2, 0, 0, 0, 0, 1.0, 0, 0, 1.2, 0, 0, 1.0, 0, 0],
  bass: (() => {
    const out = [];
    for (let bar = 0; bar < 16; bar++) {
      const fill = bar % 4 === 3;
      const pat = fill
        ? ["r",0,"8","r", "5",0,"8",0, "r","8",0,"5", "8","5","3",0]
        : ["r",0,"8",0, "r",0,"8",0, "r",0,"8",0, "5",0,"8","5"];
      out.push(...pat);
    }
    return out;
  })(),
  // 16-bar sunny hook
  lead: [
    E5,0,G5,0, C6,0,G5,0,  A5,0,G5,0, E5,0,D5,0,
    E5,0,0,G5, C6,0,D6,0,  C6,0,G5,0, E5,0,0,0,
    F5,0,A5,0, C6,0,A5,0,  G5,0,F5,0, E5,0,D5,0,
    D5,0,G5,0, B5,0,D6,0,  B5,0,G5,0, D5,0,0,0,

    E5,0,G5,0, C6,0,E6,0,  D6,0,C6,0, A5,0,G5,0,
    A5,0,C6,0, E6,0,C6,0,  B5,0,A5,0, G5,0,E5,0,
    F5,0,A5,0, C6,0,D6,0,  C6,0,A5,0, F5,0,G5,0,
    G5,0,B5,0, D6,0,B5,0,  A5,0,G5,0, B4,0,D5,0,

    A5,0,0,C6, E6,0,C6,0,  A5,0,C6,0, E6,0,0,0,
    C6,0,A5,0, F5,0,A5,0,  C6,0,D6,0, C6,0,A5,0,
    G5,0,E5,0, C6,0,G5,0,  E5,0,G5,0, C6,0,D6,0,
    D6,0,B5,0, G5,0,B5,0,  D6,0,E6,0, D6,0,B5,0,

    C6,0,A5,0, F5,0,A5,0,  C6,0,A5,0, G5,0,A5,0,
    B5,0,D6,0, G5,0,D6,0,  B5,0,A5,0, G5,0,F5,0,
    E5,0,G5,0, C6,0,G5,0,  E6,0,D6,0, C6,0,G5,0,
    D6,0,B5,0, G5,0,B5,0,  D5,0,G5,0, B5,0,D6,0,
  ],
};

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.motorOsc = null;
    this.motorGain = null;
    this.driftGain = null;
    this.noiseBuf = null;
    this._initMusicState();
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

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this._setupContinuous();
        this._setupMusicBus();
      } catch {
        this.ctx = null;
        return false;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  ensure() {
    if (this.muted) return false;
    return this.ensureContext();
  }

  // ---------- Music ----------
  _initMusicState() {
    this.musicEnabled = true;
    try {
      const saved = localStorage.getItem("overdrive_music");
      if (saved === "off" || saved === "0" || saved === "false") this.musicEnabled = false;
    } catch {}
    this.musicTheme = "menu";     // desired theme: 'menu' | 'race'
    this.musicCurrent = null;     // theme currently being sequenced
    this.musicPaused = false;
    this.musicFinalLap = false;
    this.musicUnlocked = false;
    this.musicGain = null;
    this._seqTimer = null;
    this._step = 0;
    this._nextNoteTime = 0;
    this._switchAt = 0;
    this._pendingTheme = null;
    this._musicNodes = 0;
  }

  setMusicEnabled(on) {
    this.musicEnabled = !!on;
    try { localStorage.setItem("overdrive_music", this.musicEnabled ? "on" : "off"); } catch {}
    if (this.musicEnabled && this.musicUnlocked) this.ensureContext();
    this._syncMusic();
  }

  // Called on the first user gesture so mobile browsers allow audio.
  unlockMusic() {
    this.musicUnlocked = true;
    if (this.musicEnabled || !this.muted) this.ensureContext();
    this._syncMusic();
  }

  // theme: 'menu' | 'race'; opts: { paused, finalLap }
  setMusicScene(theme, opts = {}) {
    const t = theme === "race" ? "race" : "menu";
    const paused = !!opts.paused;
    const finalLap = !!opts.finalLap;
    if (t === this.musicTheme && paused === this.musicPaused && finalLap === this.musicFinalLap) return;
    this.musicTheme = t;
    this.musicPaused = paused;
    this.musicFinalLap = finalLap;
    this._syncMusic();
  }

  _musicTargetGain() {
    if (!this.musicEnabled || !this.musicUnlocked || !this.musicCurrent) return 0;
    const base = this.musicCurrent === "menu" ? 0.18 : 0.21;
    return this.musicPaused ? base * 0.35 : base;
  }

  _applyMusicGain(tc = 0.18) {
    if (!this.musicGain || !this.ctx) return;
    this.musicGain.gain.setTargetAtTime(this._musicTargetGain(), this.ctx.currentTime, tc);
  }

  _setupMusicBus() {
    const ctx = this.ctx;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    // Gentle glue: keep peaks tidy without squashing the SFX that share the destination.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    this.musicGain.connect(comp);
    comp.connect(ctx.destination);
    // Shared vibrato LFO for the race lead
    this._vibLfo = ctx.createOscillator();
    this._vibLfo.frequency.value = 5.6;
    this._vibDepth = ctx.createGain();
    this._vibDepth.gain.value = 9; // cents
    this._vibLfo.connect(this._vibDepth);
    this._vibLfo.start();
  }

  _syncMusic() {
    if (!this.ctx || !this.musicGain) return;
    const want = this.musicEnabled && this.musicUnlocked;
    if (!want) {
      this._applyMusicGain(0.08);
      if (this._seqTimer) {
        const timer = this._seqTimer;
        this._seqTimer = null;
        // Let the fade finish, then stop scheduling entirely.
        setTimeout(() => {
          if (!this._seqTimer && !(this.musicEnabled && this.musicUnlocked)) {
            clearInterval(timer);
            this.musicCurrent = null;
          }
        }, 350);
      }
      return;
    }
    if (!this._seqTimer) {
      this.musicCurrent = this.musicTheme;
      this._pendingTheme = null;
      this._step = 0;
      this._nextNoteTime = this.ctx.currentTime + 0.06;
      this._seqTimer = setInterval(() => this._scheduler(), 25);
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this._applyMusicGain(0.35);
      return;
    }
    if (this.musicCurrent !== this.musicTheme && this._pendingTheme !== this.musicTheme) {
      // Crossfade: dip out, swap theme at the dip, fade back in.
      this._pendingTheme = this.musicTheme;
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0, now, 0.07);
      this._switchAt = now + 0.24;
    } else if (!this._pendingTheme) {
      this._applyMusicGain(this.musicPaused ? 0.12 : 0.2);
    }
  }

  _bpm() {
    if (this.musicCurrent === "menu") return 114;
    return this.musicFinalLap ? 146 : 138;
  }

  _scheduler() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (ctx.state !== "running") return;
    if (this._pendingTheme && ctx.currentTime >= this._switchAt) {
      this.musicCurrent = this._pendingTheme;
      this._pendingTheme = null;
      this._step = 0;
      this._nextNoteTime = Math.max(this._nextNoteTime, ctx.currentTime + 0.02);
      this._applyMusicGain(0.3);
    }
    // If the tab was backgrounded, don't try to catch up a huge backlog.
    if (this._nextNoteTime < ctx.currentTime - 0.2) this._nextNoteTime = ctx.currentTime + 0.02;
    while (this._nextNoteTime < ctx.currentTime + 0.12) {
      this._scheduleStep(this._step, this._nextNoteTime);
      const stepDur = 60 / this._bpm() / 4; // 16th notes
      this._nextNoteTime += stepDur;
      const len = this.musicCurrent === "menu" ? MENU_SONG.lead.length : RACE_SONG.lead.length;
      this._step = (this._step + 1) % len;
    }
  }

  _scheduleStep(step, t) {
    const song = this.musicCurrent === "menu" ? MENU_SONG : RACE_SONG;
    const stepDur = 60 / this._bpm() / 4;
    const bar = Math.floor(step / 16) % song.chords.length;
    const chord = CHORDS[song.chords[bar]];
    const s16 = step % 16;
    const menu = this.musicCurrent === "menu";

    // Drums
    const d = song.drums[(step % song.drums.length)];
    if (d.includes("K")) this._kick(t, menu ? 0.55 : 0.8);
    if (d.includes("S")) this._snare(t, menu ? 0.22 : 0.42);
    if (d.includes("h")) this._hat(t, menu ? 0.07 : 0.11, false);
    if (d.includes("H")) this._hat(t, menu ? 0.06 : 0.1, true);

    // Bass
    const b = song.bass[step];
    if (b) {
      const midi = b === "r" ? chord.root : b === "5" ? chord.root + 7 : b === "8" ? chord.root + 12 : b === "3" ? chord.root + chord.tones[1] : chord.root + b;
      this._bass(t, mtof(midi), stepDur * (menu ? 1.6 : 0.9), menu ? 0.34 : 0.42);
    }

    // Chords
    const c = song.stab[s16];
    if (c) {
      const dur = stepDur * c;
      chord.tones.forEach((iv, i) => {
        this._chordTone(t, mtof(chord.root + 24 + iv), dur, menu ? 0.075 : 0.06, menu, i);
      });
    }

    // Lead melody
    const n = song.lead[step];
    if (n) {
      let len = 1;
      while (len < 8 && song.lead[(step + len) % song.lead.length] === 0 && !song.cut?.[step + len]) len++;
      this._lead(t, mtof(n), stepDur * Math.min(len, 4) * 0.95, menu ? 0.0 : 0.16);
    }
  }

  _env(g, t, peak, attack, dur, release = 0.04) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.setValueAtTime(Math.max(0.0002, peak), t + Math.max(attack, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
  }

  _lead(t, freq, dur, vol) {
    if (vol <= 0) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    const osc2 = ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq, t);
    if (this._vibDepth) {
      this._vibDepth.connect(osc.detune);
      this._vibDepth.connect(osc2.detune);
    }
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 2.2;
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(4200, t + 0.035);
    f.frequency.exponentialRampToValueAtTime(1700, t + dur + 0.05);
    const g2 = ctx.createGain();
    g2.gain.value = 0.55;
    const g = ctx.createGain();
    this._env(g, t, vol, 0.008, dur, 0.06);
    osc.connect(f);
    osc2.connect(g2);
    g2.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    const end = t + dur + 0.08;
    osc.start(t); osc2.start(t);
    osc.stop(end); osc2.stop(end);
    osc.onended = () => {
      try {
        if (this._vibDepth) { this._vibDepth.disconnect(osc.detune); this._vibDepth.disconnect(osc2.detune); }
        osc.disconnect(); osc2.disconnect(); g2.disconnect(); f.disconnect(); g.disconnect();
      } catch {}
    };
  }

  _bass(t, freq, dur, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, t);
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(freq, t);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(320, t + dur);
    const gs = ctx.createGain();
    gs.gain.value = 0.9;
    const g = ctx.createGain();
    this._env(g, t, vol, 0.006, dur, 0.03);
    osc.connect(f);
    sub.connect(gs);
    gs.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    const end = t + dur + 0.05;
    osc.start(t); sub.start(t);
    osc.stop(end); sub.stop(end);
    osc.onended = () => { try { osc.disconnect(); sub.disconnect(); gs.disconnect(); f.disconnect(); g.disconnect(); } catch {} };
  }

  _chordTone(t, freq, dur, vol, menu, idx) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    // Warm electric-piano-ish: triangle + a soft square, slightly detuned per voice
    osc.type = menu ? "triangle" : "square";
    osc.frequency.setValueAtTime(freq, t);
    osc.detune.setValueAtTime((idx - 1) * 4, t);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(menu ? 2400 : 1800, t);
    f.frequency.exponentialRampToValueAtTime(menu ? 900 : 700, t + dur);
    const g = ctx.createGain();
    this._env(g, t, vol, menu ? 0.012 : 0.005, dur, 0.08);
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    const end = t + dur + 0.1;
    osc.start(t);
    osc.stop(end);
    osc.onended = () => { try { osc.disconnect(); f.disconnect(); g.disconnect(); } catch {} };
  }

  _noiseHit(t, dur, type, freq, vol, q = 1) {
    const ctx = this.ctx;
    if (!this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
    src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch {} };
  }

  _kick(t, vol) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.22);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} };
  }

  _snare(t, vol) {
    this._noiseHit(t, 0.14, "bandpass", 1900, vol, 0.8);
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.1);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} };
  }

  _hat(t, vol, open) {
    this._noiseHit(t, open ? 0.16 : 0.035, "highpass", 7500, vol, 0.7);
  }

  getMusicDebug() {
    return {
      enabled: this.musicEnabled,
      unlocked: this.musicUnlocked,
      theme: this.musicTheme,
      current: this.musicCurrent,
      paused: this.musicPaused,
      finalLap: this.musicFinalLap,
      bpm: this._bpm(),
      running: !!this._seqTimer,
      step: this._step,
      ctxState: this.ctx ? this.ctx.state : "none",
      gain: this.musicGain ? Number(this.musicGain.gain.value.toFixed(4)) : 0,
      targetGain: Number(this._musicTargetGain().toFixed(4)),
    };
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
