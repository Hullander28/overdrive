// Overdrive — Web Audio engine: mastered MP3 soundtrack + race announcer, procedural SFX
// (RC motor, drift, weapons, chimes). The synth music sequencer remains only as a fallback.

const AUDIO_BASE = new URL("../assets/audio/", import.meta.url);
const MUSIC_FILES = {
  menu_sunlit_garage: new URL("music/menu_sunlit_garage.mp3", AUDIO_BASE).href,
  race_backyard_blitz: new URL("music/race_backyard_blitz.mp3", AUDIO_BASE).href,
  race_pro_circuit: new URL("music/race_pro_circuit.mp3", AUDIO_BASE).href,
};
const ANNOUNCER_FILES = Object.fromEntries([
  "welcome", "count_3", "count_2", "count_1", "count_go", "final_lap", "lead_taken",
  "first_place", "direct_hit", "wipeout", "nitro", "win", "podium", "finish",
].map((k) => [k, new URL(`announcer/${k}.mp3`, AUDIO_BASE).href]));
const ANNOUNCER_HIGH = new Set(["count_3", "count_2", "count_1", "count_go", "final_lap", "win", "podium", "finish"]);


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
    if (this.ctx && this.masterGain && !this._suspendedByLifecycle) {
      const t = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.03);
      } catch {}
    }
    if (this.motorGain && this.ctx) {
      this.motorGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.driftGain && this.ctx) {
      this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.muted) {
      try { this._stopAnnouncer(); } catch {}
    }
    this._applyMusicGain(0.06);
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this._suspendedByLifecycle ? 0 : 1;
        this.masterGain.connect(this.ctx.destination);
        this._setupContinuous();
        this._setupMusicBus();
        this._bindContextState();
      } catch {
        this.ctx = null;
        return false;
      }
    }
    // Never wake audio back up while the app is backgrounded / exited.
    if (this.ctx.state !== "running" && !this._suspendedByLifecycle && !this._isBackgrounded()) {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  // iOS sets state "interrupted" after calls, Siri, alarms or app switches.
  // When the context leaves "interrupted" while we're in the foreground, bring it back.
  _bindContextState() {
    const ctx = this.ctx;
    if (!ctx || typeof ctx.addEventListener !== "function" || this._stateBound) return;
    this._stateBound = true;
    ctx.addEventListener("statechange", () => {
      if (!this.ctx || this._suspendedByLifecycle || this._isBackgrounded()) return;
      if (this.ctx.state === "interrupted" || this.ctx.state === "suspended") {
        try {
          const pr = this.ctx.resume();
          if (pr && typeof pr.then === "function") {
            pr.then(() => { this._restoreLifecycleGains(); this._syncMusic(); }).catch(() => {});
          }
        } catch {}
        this._armGestureResume();
      } else if (this.ctx.state === "running") {
        this._restoreLifecycleGains();
      }
    });
  }

  ensure() {
    if (this.muted) return false;
    return this.ensureContext();
  }

  // ---------- Music (mastered MP3 loops via Web Audio) + Announcer ----------
  _initMusicState() {
    this.musicEnabled = true;
    try {
      const saved = localStorage.getItem("overdrive_music");
      if (saved === "off" || saved === "0" || saved === "false") this.musicEnabled = false;
    } catch {}
    this.announcerEnabled = true;
    try {
      const savedA = localStorage.getItem("overdrive_announcer");
      if (savedA === "off" || savedA === "0" || savedA === "false") this.announcerEnabled = false;
    } catch {}
    this.musicTheme = "menu";      // desired scene: 'menu' | 'race'
    this.musicTrack = "menu_sunlit_garage"; // desired mastered track key
    this.musicCurrent = null;      // track key (or synth theme) currently audible
    this.musicPaused = false;
    this.musicFinalLap = false;
    this.musicUnlocked = false;
    this.musicGain = null;
    this.announcerGain = null;
    this.musicEngine = "none";     // 'buffer' | 'synth' | 'none'
    this.musicDucked = false;
    this._voices = [];             // active buffer voices [{track, src, gain}]
    this._buffers = new Map();     // key -> AudioBuffer
    this._raw = new Map();         // key -> Promise<ArrayBuffer>
    this._decoding = new Map();    // key -> Promise<AudioBuffer>
    this._failed = new Set();      // keys whose MP3 failed to fetch/decode
    this._loadErrors = [];
    this._switchToken = 0;
    // Synth fallback sequencer state (only used if a mastered MP3 fails)
    this._seqTimer = null;
    this._step = 0;
    this._nextNoteTime = 0;
    this._switchAt = 0;
    this._pendingTheme = null;
    this._musicNodes = 0;
    // Announcer state
    this._annSrc = null;
    this._annKey = null;
    this._annPriority = 0;
    this._annEndsAt = 0;
    this._annToken = 0;
    this._annLastLow = -1e9;
    this._annLastKey = {};
    this._annLog = [];
    this._welcomeDone = false;
    this._welcomeTimer = null;
    // App lifecycle (background / exit / lock screen)
    this.masterGain = null;
    this._suspendedByLifecycle = false;
    this._gestureResumeArmed = false;
    this._lifecycleBound = false;
    this._bindLifecycle();
    this._prefetchAll();
  }

  // Everything audible passes through masterGain so one node can silence the whole mix.
  _out() {
    return this.masterGain || this.ctx.destination;
  }

  _isBackgrounded() {
    return typeof document !== "undefined" && (document.hidden || document.visibilityState === "hidden");
  }

  _isTouchDevice() {
    try {
      return ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
    } catch {
      return false;
    }
  }

  // Phone browsers / home-screen web apps often keep Web Audio running after the user
  // switches apps, locks the phone, or backgrounds the tab. Silence + suspend explicitly.
  _bindLifecycle() {
    if (this._lifecycleBound || typeof window === "undefined" || typeof document === "undefined") return;
    this._lifecycleBound = true;
    const hide = () => this._suspendForLifecycle();
    document.addEventListener("visibilitychange", () => {
      if (this._isBackgrounded()) hide();
      else this._resumeFromLifecycle();
    });
    window.addEventListener("pagehide", hide);
    window.addEventListener("beforeunload", hide);
    window.addEventListener("freeze", hide);
    // Android app-switcher / home transitions sometimes fire blur before visibilitychange.
    window.addEventListener("blur", () => {
      if (this._isBackgrounded() || this._isTouchDevice()) hide();
    });
    window.addEventListener("pageshow", () => {
      if (!this._isBackgrounded()) this._resumeFromLifecycle();
    });
    window.addEventListener("focus", () => {
      if (!this._isBackgrounded()) this._resumeFromLifecycle();
    });
  }

  _zeroGain(param) {
    if (!param || !this.ctx) return;
    try {
      param.cancelScheduledValues(this.ctx.currentTime);
      param.setValueAtTime(0, this.ctx.currentTime);
    } catch {}
  }

  _suspendForLifecycle() {
    this._suspendedByLifecycle = true;
    const ctx = this.ctx;
    if (!ctx) return;
    // 1. Hard-zero every bus immediately (no fade tail).
    if (this.masterGain) this._zeroGain(this.masterGain.gain);
    if (this.musicGain) this._zeroGain(this.musicGain.gain);
    if (this.announcerGain) this._zeroGain(this.announcerGain.gain);
    if (this.motorGain) this._zeroGain(this.motorGain.gain);
    if (this.driftGain) this._zeroGain(this.driftGain.gain);
    // 2. Stop any announcer clip and mute the engine hum.
    try { this._stopAnnouncer(); } catch {}
    if (this._welcomeTimer) {
      clearTimeout(this._welcomeTimer);
      this._welcomeTimer = null;
    }
    // 3. Suspend the context (ignore promise rejections).
    try {
      if (ctx.state === "running" || ctx.state === "interrupted") {
        const pr = ctx.suspend();
        if (pr && typeof pr.catch === "function") pr.catch(() => {});
      }
    } catch {}
  }

  _restoreLifecycleGains() {
    if (!this.ctx || this._suspendedByLifecycle) return;
    const t = this.ctx.currentTime;
    if (this.masterGain) {
      try {
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.03);
      } catch {}
    }
    if (this.announcerGain) {
      try {
        this.announcerGain.gain.cancelScheduledValues(t);
        this.announcerGain.gain.setValueAtTime(0.92, t);
      } catch {}
    }
    // Music respects musicEnabled / paused ducking / announcer ducking.
    this._applyMusicGain(0.15);
    // Engine hum is re-driven by the game loop via updateEngine().
  }

  _armGestureResume() {
    if (this._gestureResumeArmed || typeof window === "undefined") return;
    this._gestureResumeArmed = true;
    const onGesture = () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("touchstart", onGesture, true);
      window.removeEventListener("touchend", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
      this._gestureResumeArmed = false;
      if (this._suspendedByLifecycle || this._isBackgrounded() || !this.ctx) return;
      if (this.ctx.state !== "running") {
        try {
          this.ctx.resume().then(() => this._restoreLifecycleGains()).catch(() => {});
        } catch {}
      } else {
        this._restoreLifecycleGains();
      }
    };
    window.addEventListener("pointerdown", onGesture, true);
    window.addEventListener("touchstart", onGesture, true);
    window.addEventListener("touchend", onGesture, true);
    window.addEventListener("keydown", onGesture, true);
  }

  _resumeFromLifecycle() {
    if (!this._suspendedByLifecycle) return;
    if (this._isBackgrounded()) return;
    this._suspendedByLifecycle = false;
    const ctx = this.ctx;
    if (!ctx) return;
    this._restoreLifecycleGains();
    try {
      if (ctx.state !== "running") {
        const pr = ctx.resume();
        if (pr && typeof pr.then === "function") {
          pr.then(() => this._restoreLifecycleGains()).catch(() => {});
        }
      }
    } catch {}
    // iOS Safari may require a fresh user gesture after an app switch.
    this._armGestureResume();
  }

  getLifecycleDebug() {
    return {
      suspendedByLifecycle: this._suspendedByLifecycle,
      ctxState: this.ctx ? this.ctx.state : "none",
      masterGain: this.masterGain ? Number(this.masterGain.gain.value.toFixed(4)) : null,
      musicGain: this.musicGain ? Number(this.musicGain.gain.value.toFixed(4)) : null,
      announcerGain: this.announcerGain ? Number(this.announcerGain.gain.value.toFixed(4)) : null,
      motorGain: this.motorGain ? Number(this.motorGain.gain.value.toFixed(4)) : null,
      hidden: this._isBackgrounded(),
    };
  }

  _prefetchAll() {
    if (typeof fetch !== "function") return;
    for (const key of Object.keys(MUSIC_FILES)) this._fetchRaw("music/" + key, MUSIC_FILES[key]);
    for (const key of Object.keys(ANNOUNCER_FILES)) this._fetchRaw("ann/" + key, ANNOUNCER_FILES[key]);
  }

  _fetchRaw(id, url) {
    if (this._raw.has(id)) return this._raw.get(id);
    const p = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res.arrayBuffer();
    });
    p.catch((err) => {
      this._raw.delete(id);
      this._loadErrors.push(String(err && err.message || err));
    });
    this._raw.set(id, p);
    return p;
  }

  _decode(id, url) {
    if (this._buffers.has(id)) return Promise.resolve(this._buffers.get(id));
    if (this._decoding.has(id)) return this._decoding.get(id);
    if (!this.ctx) return Promise.reject(new Error("no audio context"));
    const ctx = this.ctx;
    const p = this._fetchRaw(id, url).then((ab) => new Promise((resolve, reject) => {
      // Copy because decodeAudioData detaches the buffer (and we may retry).
      const copy = ab.slice(0);
      const ret = ctx.decodeAudioData(copy, resolve, reject);
      if (ret && typeof ret.then === "function") ret.then(resolve, reject);
    })).then((buf) => {
      this._buffers.set(id, buf);
      this._decoding.delete(id);
      return buf;
    }).catch((err) => {
      this._decoding.delete(id);
      this._loadErrors.push(`${id}: ${String(err && err.message || err)}`);
      throw err;
    });
    this._decoding.set(id, p);
    return p;
  }

  _decodeMusic(track) { return this._decode("music/" + track, MUSIC_FILES[track]); }
  _decodeAnnouncer(key) { return this._decode("ann/" + key, ANNOUNCER_FILES[key]); }

  _decodeAnnouncerAll() {
    if (!this.ctx) return;
    for (const key of Object.keys(ANNOUNCER_FILES)) this._decodeAnnouncer(key).catch(() => {});
  }

  setMusicEnabled(on) {
    this.musicEnabled = !!on;
    try { localStorage.setItem("overdrive_music", this.musicEnabled ? "on" : "off"); } catch {}
    if (this.musicEnabled && this.musicUnlocked) this.ensureContext();
    this._syncMusic();
  }

  setAnnouncerEnabled(on) {
    this.announcerEnabled = !!on;
    try { localStorage.setItem("overdrive_announcer", this.announcerEnabled ? "on" : "off"); } catch {}
    if (!this.announcerEnabled) this._stopAnnouncer();
  }

  // Called on the first user gesture so mobile browsers allow audio.
  unlockMusic() {
    const first = !this.musicUnlocked;
    this.musicUnlocked = true;
    this.ensureContext();
    if (this.ctx && this.ctx.state !== "running" && !this._suspendedByLifecycle && !this._isBackgrounded()) {
      try { this.ctx.resume().then(() => this._syncMusic()).catch(() => {}); } catch {}
    }
    this._decodeAnnouncerAll();
    this._syncMusic();
    if (first) this._scheduleWelcome();
  }

  // "Welcome to Overdrive!" once, shortly after the first tap, only if still in the menus.
  _scheduleWelcome() {
    if (this._welcomeDone || this._welcomeTimer) return;
    this._welcomeTimer = setTimeout(() => {
      this._welcomeTimer = null;
      if (this._welcomeDone) return;
      this._welcomeDone = true;
      if (this.musicTheme !== "menu") return; // jumped straight into a race
      this.playAnnouncer("welcome", { priority: 2 });
    }, 320);
  }

  // theme: 'menu' | 'race' | a mastered track key; opts: { paused, finalLap, trackIndex }
  setMusicScene(theme, opts = {}) {
    let t = "menu";
    let track = "menu_sunlit_garage";
    if (theme === "race" || theme === "race_backyard_blitz" || theme === "race_pro_circuit") {
      t = "race";
      if (theme === "race_pro_circuit") track = "race_pro_circuit";
      else if (theme === "race_backyard_blitz") track = "race_backyard_blitz";
      else track = (opts.trackIndex | 0) >= 5 ? "race_pro_circuit" : "race_backyard_blitz";
    }
    const paused = !!opts.paused;
    const finalLap = !!opts.finalLap && t === "race";
    if (t === this.musicTheme && track === this.musicTrack && paused === this.musicPaused && finalLap === this.musicFinalLap) return;
    this.musicTheme = t;
    this.musicTrack = track;
    this.musicPaused = paused;
    this.musicFinalLap = finalLap;
    if (t === "race") this._welcomeDone = true; // never welcome mid-race
    // Recover music if iOS left the context interrupted/suspended while foregrounded.
    if (this.musicUnlocked && !this._suspendedByLifecycle && !this._isBackgrounded()) this.ensureContext();
    this._syncMusic();
  }

  _musicRate() {
    return this.musicTheme === "race" && this.musicFinalLap ? 1.05 : 1.0;
  }

  _musicTargetGain() {
    if (this.muted || !this.musicEnabled || !this.musicUnlocked || !this.musicCurrent) return 0;
    const menu = this.musicCurrent === "menu_sunlit_garage" || this.musicCurrent === "menu";
    // Mastered tracks sit around -13.5 LUFS; keep them under the SFX and announcer.
    let base = this.musicEngine === "synth" ? (menu ? 0.18 : 0.21) : (menu ? 0.5 : 0.56);
    if (this.musicPaused) base *= 0.35;
    if (this.musicDucked) base *= 0.55;
    return base;
  }

  _applyMusicGain(tc = 0.18) {
    if (!this.musicGain || !this.ctx) return;
    if (this._suspendedByLifecycle) {
      this._zeroGain(this.musicGain.gain);
      return;
    }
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
    comp.connect(this._out());
    // Announcer bus: crisp and clear over the mix.
    this.announcerGain = ctx.createGain();
    this.announcerGain.gain.value = 0.92;
    this.announcerGain.connect(this._out());
    // Shared vibrato LFO for the fallback synth race lead
    this._vibLfo = ctx.createOscillator();
    this._vibLfo.frequency.value = 5.6;
    this._vibDepth = ctx.createGain();
    this._vibDepth.gain.value = 9; // cents
    this._vibLfo.connect(this._vibDepth);
    this._vibLfo.start();
  }

  _stopVoices(fade = 0.25) {
    if (!this.ctx) { this._voices = []; return; }
    const now = this.ctx.currentTime;
    for (const v of this._voices) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setTargetAtTime(0, now, Math.max(0.01, fade / 3));
        v.src.stop(now + fade + 0.05);
      } catch {}
    }
    const old = this._voices;
    this._voices = [];
    setTimeout(() => {
      for (const v of old) { try { v.src.disconnect(); v.gain.disconnect(); } catch {} }
    }, (fade + 0.2) * 1000);
  }

  _stopSynth() {
    if (this._seqTimer) {
      clearInterval(this._seqTimer);
      this._seqTimer = null;
    }
    this._pendingTheme = null;
  }

  _startVoice(track, fade = 0.3) {
    const buf = this._buffers.get("music/" + track);
    if (!buf || !this.ctx) return false;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = buf.duration;
    src.playbackRate.value = this._musicRate();
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.setTargetAtTime(1, now, Math.max(0.01, fade / 3));
    src.connect(g);
    g.connect(this.musicGain);
    src.start(now);
    this._voices.push({ track, src, gain: g });
    return true;
  }

  _startSynthFallback(theme) {
    this.musicEngine = "synth";
    this.musicCurrent = theme;
    this._pendingTheme = null;
    this._step = 0;
    this._nextNoteTime = this.ctx.currentTime + 0.06;
    if (!this._seqTimer) this._seqTimer = setInterval(() => this._scheduler(), 25);
  }

  _syncMusic() {
    if (!this.ctx || !this.musicGain) return;
    const want = this.musicEnabled && this.musicUnlocked;
    if (!want) {
      this._applyMusicGain(0.08);
      if (this._voices.length || this._seqTimer || this.musicCurrent) {
        const token = ++this._switchToken;
        setTimeout(() => {
          if (token !== this._switchToken) return;
          if (this.musicEnabled && this.musicUnlocked) return;
          this._stopVoices(0.05);
          this._stopSynth();
          this.musicCurrent = null;
          this.musicEngine = "none";
        }, 320);
      }
      return;
    }
    this._switchToken++;

    // Keep playback rate in sync (final-lap hype bump).
    const rate = this._musicRate();
    for (const v of this._voices) {
      if (Math.abs(v.src.playbackRate.value - rate) > 0.001) {
        v.src.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.2);
      }
    }

    const track = this.musicTrack;

    // Synth fallback active for this scene?
    if (this._failed.has(track)) {
      if (this._voices.length) this._stopVoices(0.2);
      const synthTheme = this.musicTheme;
      if (!this._seqTimer) {
        this._startSynthFallback(synthTheme);
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setValueAtTime(0, this.ctx.currentTime);
      } else if (this.musicCurrent !== synthTheme) {
        this.musicCurrent = synthTheme;
        this._step = 0;
      }
      this._applyMusicGain(0.3);
      return;
    }
    if (this._seqTimer) this._stopSynth();

    if (!this._buffers.has("music/" + track)) {
      // Load on demand (files are prefetched, so usually already in memory).
      this._decodeMusic(track).then(() => {
        this._syncMusic();
      }).catch(() => {
        this._failed.add(track);
        this._syncMusic();
      });
      // While loading, keep whatever is playing (crossfade happens once decoded).
      this._applyMusicGain(0.2);
      return;
    }

    const playing = this._voices.length ? this._voices[this._voices.length - 1].track : null;
    if (playing !== track) {
      const hadSomething = this._voices.length > 0 || !!this.musicCurrent;
      this._stopVoices(hadSomething ? 0.3 : 0.05);
      this._startVoice(track, hadSomething ? 0.35 : 0.6);
      this.musicEngine = "buffer";
      this.musicCurrent = track;
      if (!hadSomething) {
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setValueAtTime(0, this.ctx.currentTime);
        this._applyMusicGain(0.35);
        return;
      }
    } else {
      this.musicEngine = "buffer";
      this.musicCurrent = track;
    }
    this._applyMusicGain(this.musicDucked ? 0.07 : (this.musicPaused ? 0.12 : 0.2));
  }

  // ---------- Announcer ----------
  _announcerBusy() {
    return !!this._annSrc && this.ctx && this.ctx.currentTime < this._annEndsAt;
  }

  _stopAnnouncer() {
    this._annToken++;
    this._annPendingHigh = null;
    if (this._annSrc) {
      try { this._annSrc.stop(); } catch {}
      try { this._annSrc.disconnect(); } catch {}
    }
    this._annSrc = null;
    this._annKey = null;
    this._annPriority = 0;
    this._annEndsAt = 0;
    this._setDuck(false);
  }

  _setDuck(on) {
    if (this.musicDucked === !!on) return;
    this.musicDucked = !!on;
    this._applyMusicGain(on ? 0.06 : 0.25);
  }

  /**
   * Play an announcer clip.
   * priority: 3 = high (countdown, final lap, finish), 2 = welcome, 1 = gameplay.
   * High priority interrupts lower-priority callouts; gameplay callouts never overlap
   * and respect cooldowns so the announcer stays punchy.
   */
  playAnnouncer(key, opts = {}) {
    if (!ANNOUNCER_FILES[key]) return false;
    if (this.muted || !this.announcerEnabled || !this.musicUnlocked) return false;
    if (this._suspendedByLifecycle || this._isBackgrounded()) return false;
    if (!this.ensureContext()) return false;
    const high = ANNOUNCER_HIGH.has(key);
    const priority = opts.priority ?? (high ? 3 : 1);
    const nowMs = performance.now();
    const cooldown = opts.cooldownMs ?? (key === "nitro" ? 9000 : 4000);

    if (priority < 3) {
      if (this._announcerBusy()) return false;
      if (nowMs - this._annLastLow < Math.min(cooldown, 3500)) return false;
      const last = this._annLastKey[key];
      if (last !== undefined && nowMs - last < cooldown) return false;
    } else if (this._announcerBusy() && this._annPriority >= 3 && key !== this._annKey) {
      // Two high-priority lines: let the current one finish unless it is nearly done.
      if (this.ctx.currentTime < this._annEndsAt - 0.25) {
        // Countdown steps are spaced ~0.6-1s apart; a stale high line gets cut.
        if (!key.startsWith("count_")) {
          // Don't lose a finish / final-lap line: play it as soon as the current line ends.
          this._annPendingHigh = { key, opts };
          return false;
        }
      }
    }

    const token = ++this._annToken;
    const requestedAt = nowMs;
    const start = (buf) => {
      if (token !== this._annToken) return false;
      if (!this.announcerEnabled || !this.ctx) return false;
      // Drop stale delayed starts (e.g. a clip that decoded too late for its cue).
      const maxLate = key.startsWith("count_") ? 450 : 1500;
      if (performance.now() - requestedAt > maxLate) return false;
      if (this._annSrc) {
        try { this._annSrc.stop(); } catch {}
        try { this._annSrc.disconnect(); } catch {}
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.announcerGain);
      const t = this.ctx.currentTime + 0.01;
      src.start(t);
      this._annSrc = src;
      this._annKey = key;
      this._annPriority = priority;
      this._annEndsAt = t + buf.duration;
      this._setDuck(true);
      if (priority === 1) this._annLastLow = performance.now(); // welcome doesn't eat the gameplay cooldown
      this._annLastKey[key] = performance.now();
      this._annLog.push({ key, at: Math.round(performance.now()) });
      if (this._annLog.length > 40) this._annLog.shift();
      src.onended = () => {
        if (this._annSrc === src) {
          this._annSrc = null;
          this._annKey = null;
          this._annPriority = 0;
          this._annEndsAt = 0;
          this._setDuck(false);
          const pending = this._annPendingHigh;
          this._annPendingHigh = null;
          if (pending) setTimeout(() => this.playAnnouncer(pending.key, pending.opts), 60);
        }
        try { src.disconnect(); } catch {}
      };
      return true;
    };

    const cached = this._buffers.get("ann/" + key);
    if (cached) return start(cached);
    this._decodeAnnouncer(key).then(start).catch(() => {});
    return true;
  }

  getAnnouncerDebug() {
    const decoded = Object.keys(ANNOUNCER_FILES).filter((k) => this._buffers.has("ann/" + k));
    return {
      enabled: this.announcerEnabled,
      playing: this._announcerBusy() ? this._annKey : null,
      priority: this._announcerBusy() ? this._annPriority : 0,
      ducked: this.musicDucked,
      decoded,
      decodedCount: decoded.length,
      gain: this.announcerGain ? this.announcerGain.gain.value : null,
      welcomeDone: this._welcomeDone,
      log: this._annLog.map((e) => e.key),
    };
  }

  getMusicDebug() {
    const decoded = Object.keys(MUSIC_FILES).filter((k) => this._buffers.has("music/" + k));
    const v = this._voices.length ? this._voices[this._voices.length - 1] : null;
    return {
      enabled: this.musicEnabled,
      unlocked: this.musicUnlocked,
      theme: this.musicTheme,
      track: this.musicTrack,
      current: this.musicCurrent,
      engine: this.musicEngine,
      paused: this.musicPaused,
      finalLap: this.musicFinalLap,
      ducked: this.musicDucked,
      playbackRate: v ? Number(v.src.playbackRate.value.toFixed(3)) : (this.musicEngine === "synth" ? this._bpm() : null),
      looping: v ? !!v.src.loop : false,
      voices: this._voices.length,
      decoded,
      failed: [...this._failed],
      loadErrors: this._loadErrors.slice(-6),
      bpm: this._bpm(),
      running: this._voices.length > 0 || !!this._seqTimer,
      step: this._step,
      ctxState: this.ctx ? this.ctx.state : "none",
      gain: this.musicGain ? Number(this.musicGain.gain.value.toFixed(4)) : 0,
      targetGain: Number(this._musicTargetGain().toFixed(4)),
    };
  }


  _bpm() {
    if (this.musicCurrent === "menu" || this.musicCurrent === "menu_sunlit_garage") return 114;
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
      const len = (this.musicCurrent === "menu" || this.musicCurrent === "menu_sunlit_garage") ? MENU_SONG.lead.length : RACE_SONG.lead.length;
      this._step = (this._step + 1) % len;
    }
  }

  _scheduleStep(step, t) {
    const song = (this.musicCurrent === "menu" || this.musicCurrent === "menu_sunlit_garage") ? MENU_SONG : RACE_SONG;
    const stepDur = 60 / this._bpm() / 4;
    const bar = Math.floor(step / 16) % song.chords.length;
    const chord = CHORDS[song.chords[bar]];
    const s16 = step % 16;
    const menu = this.musicCurrent === "menu" || this.musicCurrent === "menu_sunlit_garage";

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
    this.motorGain.connect(this._out());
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
    this.driftGain.connect(this._out());
    driftSrc.start();
  }

  updateEngine(speedRatio, drifting, nitroActive, active) {
    if (!this.ctx || !this.motorGain) return;
    const t = this.ctx.currentTime;
    if (this._suspendedByLifecycle) {
      this._zeroGain(this.motorGain.gain);
      this._zeroGain(this.driftGain.gain);
      return;
    }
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
    g.connect(this._out());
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
    g.connect(this._out());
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
