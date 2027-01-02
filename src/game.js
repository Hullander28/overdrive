// Overdrive — 60fps Fixed-Timestep RC Combat Racer Engine

import { CARS, TRACKS, WEAPONS, WORLD_W, WORLD_H, AI_DIFFICULTY, getCarById, getTrackById, getUpgradedCarStats, rollRandomWeapon } from "./data.js?v=20270101a";
import { Renderer3D } from "./renderer3d.js?v=20270101a";
import { audio } from "./audio.js?v=20270101a";

const SPLINE_SAMPLES = 560;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function buildTrackGeometry(trackDef) {
  const pts = trackDef.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < SPLINE_SAMPLES; i++) {
    const u = (i / SPLINE_SAMPLES) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);
    const p0 = pts[(seg - 1 + n) % n];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % n];
    const p3 = pts[(seg + 2) % n];
    samples.push(catmullRom(p0, p1, p2, p3, localT));
  }

  for (let i = 0; i < SPLINE_SAMPLES; i++) {
    const prev = samples[(i - 1 + SPLINE_SAMPLES) % SPLINE_SAMPLES];
    const next = samples[(i + 1) % SPLINE_SAMPLES];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / len;
    samples[i].ty = dy / len;
    samples[i].nx = -dy / len;
    samples[i].ny = dx / len;
    samples[i].angle = Math.atan2(dy, dx);
  }

  const sampleAtT = (t) => {
    const idx = ((Math.floor(t * SPLINE_SAMPLES) % SPLINE_SAMPLES) + SPLINE_SAMPLES) % SPLINE_SAMPLES;
    return samples[idx];
  };

  const ramps = (trackDef.ramps || []).map((r, i) => {
    const s = sampleAtT(r.t);
    return {
      id: i,
      x: s.x,
      y: s.y,
      angle: s.angle,
      length: r.length || 95,
      width: trackDef.roadWidth * 0.66,
      power: r.power || 230,
      style: r.style || "wood",
    };
  });

  const staticHazards = (trackDef.hazards || []).map((h, i) => {
    const s = sampleAtT(h.t);
    return {
      id: i,
      type: h.type,
      x: s.x + s.nx * (h.offset || 0),
      y: s.y + s.ny * (h.offset || 0),
      radius: h.radius || 40,
    };
  });

  return { samples, ramps, staticHazards, sampleAtT };
}

export class OverdriveGame {
  constructor(canvas, minimapCanvas, callbacks) {
    this.canvas = canvas;
    this.renderer3d = new Renderer3D(canvas);
    window.__overdriveGame = this;
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext("2d");
    this.cb = callbacks;

    this.mode = "attract"; // attract | countdown | racing | paused | finished
    this._goHideTimer = null;
    this.pausedFromCountdown = false;
    this.trackDef = TRACKS[0];
    this.geo = null;
    this.bgCanvas = null;

    this.cars = [];
    this.player = null;
    this.crates = [];
    this.projectiles = [];
    this.oils = [];
    this.mines = [];
    this.shockwaves = [];
    this.skids = [];
    this.particles = [];
    this.callouts = [];

    this.time = 0;
    this.raceTime = 0;
    this.countdownTimer = 0;
    this.lastCountdownNum = 4;
    this.bannerTimer = 0;
    this.shake = 0;

    this.cam = { x: WORLD_W / 2, y: WORLD_H / 2, zoom: 1.0 };

    // Inputs
    this.keys = new Set();
    this.touchInput = { left: false, right: false, drift: false, nitro: false, fire: false };
    // Virtual thumbstick: normalized (-1..1) screen-space vector, y positive = down
    this.touchStick = { active: false, x: 0, y: 0 };
    this.autoGas = false;
    // Steering mode for the virtual thumbstick: 'rc' (Classic RC, default) or '360' (screen-direction).
    this.steerMode = "rc";
    try {
      const savedMode = localStorage.getItem("overdrive_steer_mode");
      if (savedMode === "360" || savedMode === "rc") this.steerMode = savedMode;
    } catch {}
    this._stickSteerSmooth = 0;
    this.prevPadFire = false;
    this.prevPadPause = false;

    this._lastTs = 0;
    this._acc = 0;
    this._raf = null;

    this._bindKeyboard();
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.viewW = w;
    this.viewH = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    if (this.renderer3d) this.renderer3d.resize();
  }

  _bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
      if ((code === "KeyE" || code === "KeyF" || code === "Enter") && this.mode === "racing") {
        this.firePlayerWeapon();
      }
      if ((code === "Escape" || code === "KeyP") && (this.mode === "racing" || this.mode === "countdown" || this.mode === "paused")) {
        this.cb.onTogglePause();
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
  }

  setTouchAction(action, pressed) {
    if (action === "fire" && pressed && !this.touchInput.fire && this.mode === "racing") {
      this.firePlayerWeapon();
    }
    this.touchInput[action] = pressed;
  }

  setTouchStick(x, y, active) {
    this.touchStick.active = !!active;
    this.touchStick.x = active ? Math.max(-1, Math.min(1, x || 0)) : 0;
    this.touchStick.y = active ? Math.max(-1, Math.min(1, y || 0)) : 0;
  }

  setSteerMode(mode) {
    this.steerMode = mode === "360" ? "360" : "rc";
    this._stickSteerSmooth = 0;
    try { localStorage.setItem("overdrive_steer_mode", this.steerMode); } catch {}
  }

  setAutoGas(v) {
    this.autoGas = !!v;
  }

  startLoop() {
    if (this._raf) return;
    this._lastTs = performance.now();
    const tick = (ts) => {
      const rawDt = Math.min(0.05, Math.max(0, (ts - this._lastTs) / 1000));
      this._lastTs = ts;
      if (this.mode !== "paused") {
        this._acc += rawDt;
        const step = 1 / 60;
        while (this._acc >= step) {
          this.update(step);
          this._acc -= step;
        }
      }
      this._syncMusic();
      this.render();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  // Drive the soundtrack from the game state: menus -> 'menu', racing -> 'race',
  // paused -> ducked race music, final lap -> slight tempo lift.
  _syncMusic() {
    const m = this.mode;
    if (m === "countdown" || m === "racing" || m === "paused") {
      const laps = this.trackDef?.laps || 3;
      const finalLap = !!(this.player && !this.player.finished && this.player.lap >= laps);
      const idx = this.trackDef && typeof this.trackDef.index === "number" ? this.trackDef.index : 0;
      // Tracks 1-5 (Amateur/Club) -> Backyard Blitz; Tracks 6-10 (Championship/Pro/Master) -> Pro Circuit.
      audio.setMusicScene(idx >= 5 ? "race_pro_circuit" : "race_backyard_blitz", { paused: m === "paused", finalLap });
    } else {
      audio.setMusicScene("menu");
    }
  }

  startAttract() {
    this.mode = "attract";
    this._setupRace(TRACKS[0], CARS[0], {}, true);
  }

  startRace(trackId, carId, upgrades, custom = null) {
    const trackDef = getTrackById(trackId);
    const carDef = getCarById(carId);
    this.playerCustom = custom || null; // { paintId, liveryId } for the player's 3D car
    this._setupRace(trackDef, carDef, upgrades, false);
    this.mode = "countdown";
    this.countdownTimer = 2.6;
    this.lastCountdownNum = 3; // "3" is announced here; don't repeat it on the first update tick
    this.cb.onCountdown("3");
    audio.playCountdown(false);
    audio.playAnnouncer("count_3", { priority: 3 });
    this._prevRank = null;
    this._leadAlt = false;
    this._emitHudUpdate();
  }

  pause() {
    if (this.mode === "racing" || this.mode === "countdown") {
      this.pausedFromCountdown = this.mode === "countdown";
      this.mode = "paused";
      audio.updateEngine(0, false, false, false);
    }
  }

  resume() {
    if (this.mode === "paused") {
      // Backgrounded during the countdown: continue the countdown instead of skipping it.
      this.mode = this.pausedFromCountdown ? "countdown" : "racing";
      this.pausedFromCountdown = false;
      this._lastTs = performance.now();
    }
  }

  _clearGoHideTimer() {
    if (this._goHideTimer) {
      clearTimeout(this._goHideTimer);
      this._goHideTimer = null;
    }
  }

  _setupRace(trackDef, playerCarDef, allUpgrades, isAttract) {
    this._clearGoHideTimer();
    this.pausedFromCountdown = false;
    this.trackDef = trackDef;
    this.geo = buildTrackGeometry(trackDef);
    // 3D track built after crates are spawned below

    this.raceTime = 0;
    this.bannerTimer = 0;
    this.shake = 0;
    this.projectiles = [];
    this.oils = [];
    this.mines = [];
    this.shockwaves = [];
    this.skids = [];
    this.particles = [];
    this.callouts = [];

    // Spawn glowing weapon crates along spline
    this.crates = [];
    let cid = 0;
    for (const t of trackDef.crateTs) {
      const s = this.geo.sampleAtT(t);
      const laneOffsets = [-34, 34];
      for (const off of laneOffsets) {
        this.crates.push({
          id: cid++,
          x: s.x + s.nx * off,
          y: s.y + s.ny * off,
          active: true,
          respawn: 0,
          colorIdx: cid,
        });
      }
    }

    // Build grid: full 10-car field (player + 9 AI) so every RC rig in the roster races.
    // 2-wide x 5 staggered rows placed by arc length behind the start/finish line.
    const totalCars = CARS.length;
    const rivalPool = CARS.filter((c) => c.id !== playerCarDef.id);
    const samples = this.geo.samples;
    const cum = [0];
    for (let i = 1; i <= SPLINE_SAMPLES; i++) {
      const a = samples[i - 1];
      const b = samples[i % SPLINE_SAMPLES];
      cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    const lapLen = cum[SPLINE_SAMPLES];
    const idxAtDistBehind = (dist) => {
      const target = ((lapLen - dist) % lapLen + lapLen) % lapLen;
      let lo = 0, hi = SPLINE_SAMPLES;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] < target) lo = mid + 1; else hi = mid;
      }
      return lo % SPLINE_SAMPLES;
    };
    const halfRoad = trackDef.roadWidth * 0.5;
    const laneOff = Math.min(36, halfRoad - 30);
    const rowGap = 84;
    const firstRowBack = 78;
    const laneSpread = [-0.62, -0.31, 0, 0.31, 0.62, -0.46, 0.46, -0.16, 0.16];
    this.cars = [];
    for (let i = 0; i < totalCars; i++) {
      const isPlayer = !isAttract && i === 0;
      const def = i === 0 ? playerCarDef : rivalPool[(i - 1) % rivalPool.length];
      const upg = isPlayer ? (allUpgrades[def.id] || {}) : {};
      const phys = getUpgradedCarStats(def, upg);

      const row = Math.floor(i / 2);
      const stagger = (i % 2 === 1) ? 26 : 0;
      const gridIdx = idxAtDistBehind(firstRowBack + row * rowGap + stagger);
      const s = samples[gridIdx];
      const lane = (i % 2 === 0 ? -1 : 1) * laneOff;

      const car = {
        id: i,
        name: isPlayer ? `YOU (${def.name})` : def.name,
        isPlayer,
        def,
        phys,
        custom: isPlayer ? (this.playerCustom || null) : null,
        x: s.x + s.nx * lane,
        y: s.y + s.ny * lane,
        vx: 0,
        vy: 0,
        z: 0,
        vz: 0,
        angle: s.angle,
        angVel: 0,
        steerVisual: 0,
        smoothSteer: 0,
        hp: phys.maxHp,
        nitro: 35,
        nitroActive: false,
        drifting: false,
        driftTime: 0,
        driftBonusCount: 0,
        braking: false,
        weapon: null,
        weaponCharges: 0,
        ramTimer: 0,
        stunTimer: 0,
        oilImmuneTimer: 0, // brief immunity after a static oil-slick spin-out so cars can drive out
        spinDir: 1,
        rampCooldown: 0,
        aiLane: laneSpread[(i - 1 + laneSpread.length) % laneSpread.length] * Math.max(20, halfRoad - 34),
        aiLaneBase: laneSpread[(i - 1 + laneSpread.length) % laneSpread.length] * Math.max(20, halfRoad - 34),
        aiStuckTime: 0,
        aiRecover: 0,
        aiFireCooldown: 1.5 + Math.random() * 2.5,
        // Lap / checkpoint tracking
        lap: 1,
        nearestIdx: gridIdx,
        checkpointStage: 0, // 0..7 sequential checkpoints
        progress: 0,
        finished: false,
        finishTime: 0,
        kos: 0,
        lastHitBy: null,
      };
      this.cars.push(car);
    }

    this.player = this.cars[0];
    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
    this.renderer3d.buildTrack(this.trackDef, this.geo, this.crates);
  }

  _bakeTrackCanvas() {
    if (!this.bgCanvas) {
      this.bgCanvas = document.createElement("canvas");
      this.bgCanvas.width = WORLD_W;
      this.bgCanvas.height = WORLD_H;
    }
    const ctx = this.bgCanvas.getContext("2d");
    const theme = this.trackDef.theme;
    const samples = this.geo.samples;
    const rw = this.trackDef.roadWidth;

    // 1. Base outer ground surface
    const outerKind = theme === "garage" ? "garage" : theme === "patio" ? "grass" : "grass";
    ctx.fillStyle = getSurfacePattern(ctx, outerKind);
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle sunlit warm wash from top-left
    const sunGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    sunGrad.addColorStop(0, "rgba(255, 245, 200, 0.14)");
    sunGrad.addColorStop(0.55, "rgba(255, 255, 255, 0)");
    sunGrad.addColorStop(1, "rgba(10, 18, 12, 0.22)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const traceSpline = () => {
      ctx.beginPath();
      ctx.moveTo(samples[0].x, samples[0].y);
      for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
      ctx.closePath();
    };

    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // 2. Road shoulder / curb / hose outer border
    traceSpline();
    if (theme === "patio") {
      ctx.strokeStyle = "#166534"; // Coiled green garden hose border!
      ctx.lineWidth = rw + 36;
      ctx.stroke();
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = rw + 28;
      ctx.stroke();
    } else if (theme === "sandbox") {
      ctx.strokeStyle = "#8a6236";
      ctx.lineWidth = rw + 32;
      ctx.stroke();
    } else if (theme === "driveway" || theme === "culdesac") {
      ctx.strokeStyle = "#cbd5e1"; // Concrete curb
      ctx.lineWidth = rw + 30;
      ctx.stroke();
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = rw + 22;
      ctx.stroke();
    } else if (theme === "garage") {
      ctx.strokeStyle = "#b91c1c"; // Red toolbox rail border
      ctx.lineWidth = rw + 28;
      ctx.stroke();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = rw + 14;
      ctx.stroke();
    } else if (theme === "deck") {
      ctx.strokeStyle = "#451a03"; // Dark cedar rail border
      ctx.lineWidth = rw + 28;
      ctx.stroke();
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = rw + 18;
      ctx.stroke();
    }

    // 3. Main drivable road surface pattern
    const roadKind =
      theme === "patio" ? "patio" :
      theme === "sandbox" ? "sandbox" :
      theme === "garage" ? "garage" :
      theme === "deck" ? "cedar" : "asphalt";
    traceSpline();
    ctx.strokeStyle = getSurfacePattern(ctx, roadKind);
    ctx.lineWidth = rw;
    ctx.stroke();

    // 4. Crisp white chalk boundary lines (signature miniature RC look!)
    const drawOffsetLine = (offset, color, width, dash = []) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const px = s.x + s.nx * offset;
        const py = s.y + s.ny * offset;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };

    const chalkColor = theme === "deck" ? "rgba(255,244,214,0.55)" : "rgba(255,252,240,0.82)";
    drawOffsetLine(rw * 0.46, chalkColor, 4.5);
    drawOffsetLine(-rw * 0.46, chalkColor, 4.5);
    // Subtle center dashed racing line
    drawOffsetLine(0, "rgba(255,255,255,0.20)", 3, [18, 22]);

    // 5. Checkered Start / Finish Line at sample 0
    const startS = samples[0];
    ctx.save();
    ctx.translate(startS.x, startS.y);
    ctx.rotate(startS.angle);
    const cols = 2;
    const rows = 10;
    const cellW = 13;
    const cellH = (rw * 0.9) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "rgba(255,255,255,0.92)" : "rgba(20,24,28,0.85)";
        ctx.fillRect(-cellW + c * cellW, -rw * 0.45 + r * cellH, cellW, cellH);
      }
    }
    ctx.restore();

    // 6. Static surface hazards (puddles on Sandbox, rainbow oil sheen on Garage)
    for (const h of this.geo.staticHazards) {
      if (h.type === "puddle") drawPuddle(ctx, h.x, h.y, h.radius);
      else if (h.type === "oil") drawOilSlick(ctx, h.x, h.y, h.radius, theme === "garage");
    }

    // 7. Wooden ramps / speed bumps / bridges
    for (const ramp of this.geo.ramps) {
      drawRamp(ctx, ramp);
    }

    // 8. Orange safety cones placed cleanly along road outer/inner edges
    for (let i = 6; i < samples.length; i += 16) {
      const s = samples[i];
      const side = (i / 16) % 2 === 0 ? 1 : -1;
      const cx = s.x + s.nx * (rw * 0.56 * side);
      const cy = s.y + s.ny * (rw * 0.56 * side);
      drawCone(ctx, cx, cy, 1.0);
    }

    // 9. Backyard diorama props (checked to stay outside road corridor)
    for (const prop of this.trackDef.props || []) {
      drawProp(ctx, prop);
    }

    // 10. Wooden backyard fence border around world edge
    ctx.strokeStyle = "#5c3a1e";
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, WORLD_W - 18, WORLD_H - 18);
  }

  _readPlayerControls() {
    let gas = 0;
    let brake = 0;
    let steer = 0;
    let drift = false;
    let nitro = false;
    let fire = false;

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) gas = 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) brake = 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) steer -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) steer += 1;
    if (this.keys.has("Space")) drift = true;
    if (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight")) nitro = true;

    // Touch controls (legacy arrow buttons, if present)
    if (this.touchInput.left) steer -= 1;
    if (this.touchInput.right) steer += 1;

    // Virtual thumbstick.
    //  'rc'  (Classic RC, default): stick X steers LEFT/RIGHT relative to the car,
    //        pulling DOWN brakes / reverses, pushing UP is throttle (when Auto-Gas is off).
    //  '360' (optional): steer toward the screen direction the stick points.
    const stick = this.touchStick;
    this.stickSteerActive = false;
    if (stick.active && this.player) {
      if (this.steerMode === "360") {
        const mag = Math.hypot(stick.x, stick.y);
        const dead = 0.14;
        if (mag > dead) {
          const intensity = Math.min(1, (mag - dead) / (1 - dead));
          const targetHeading = Math.atan2(stick.y, stick.x);
          const diff = wrapAngle(targetHeading - this.player.angle);
          const ad = Math.abs(diff);
          let joySteer;
          if (ad > 2.75) {
            // Stick pulled behind the car: brake / reverse instead of spinning around,
            // and hold the previous steer sign so crossing +/-180 deg never snaps left<->right.
            brake = 1;
            joySteer = (this._stickSteerSmooth || 0) * 0.6;
          } else {
            joySteer = Math.max(-1, Math.min(1, diff * 2.4)) * Math.min(1, 0.35 + intensity * 0.65);
          }
          // Smooth the steering output so direction changes are continuous.
          const prev = this._stickSteerSmooth || 0;
          const maxStep = 0.22;
          this._stickSteerSmooth = prev + Math.max(-maxStep, Math.min(maxStep, joySteer - prev));
          steer = this._stickSteerSmooth;
          this.stickSteerActive = true;
        } else {
          this._stickSteerSmooth = 0;
        }
      } else {
        // Classic RC steering
        const sx = stick.x;
        const sy = stick.y;
        const dz = 0.09;
        if (Math.abs(sx) > dz) {
          const norm = Math.min(1, (Math.abs(sx) - dz) / (1 - dz));
          // Softer progressive curve: small thumb nudges stay steady and predictable,
          // full lock toward the edge.
          // sx < 0 (left) => steer < 0 => car.angle decreases => turns to the car's LEFT.
          const steerVal = Math.sign(sx) * (0.16 * norm + 0.84 * Math.pow(norm, 1.65));
          steer = steerVal;
          this.stickSteerActive = true;
        }
        // Pull clearly down to brake / reverse (ignore slight downward tilt while steering sideways)
        if (sy > 0.52 && sy > Math.abs(sx) * 0.65) {
          brake = 1;
          this.stickSteerActive = true;
        } else if (sy < -0.35 && !this.autoGas) {
          gas = Math.max(gas, Math.min(1, (-sy - 0.35) / 0.5 + 0.35));
        }
        this._stickSteerSmooth = 0;
      }
    } else {
      this._stickSteerSmooth = 0;
    }
    if (this.touchInput.drift) drift = true;
    if (this.touchInput.nitro) nitro = true;
    if (this.autoGas && brake === 0) gas = 1;

    // Steam Deck / Gamepad API
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      const lx = pad.axes[0] || 0;
      if (Math.abs(lx) > 0.18) steer += lx;
      if (pad.buttons[14]?.pressed) steer -= 1;
      if (pad.buttons[15]?.pressed) steer += 1;
      if ((pad.buttons[7]?.value || 0) > 0.2 || pad.buttons[0]?.pressed) gas = 1;
      if ((pad.buttons[6]?.value || 0) > 0.2 || pad.buttons[1]?.pressed) drift = true;
      if (pad.buttons[3]?.pressed || pad.buttons[4]?.pressed) nitro = true;
      const padFire = !!(pad.buttons[2]?.pressed || pad.buttons[5]?.pressed);
      if (padFire && !this.prevPadFire && this.mode === "racing") fire = true;
      this.prevPadFire = padFire;

      const padPause = !!pad.buttons[9]?.pressed;
      if (padPause && !this.prevPadPause && (this.mode === "racing" || this.mode === "countdown" || this.mode === "paused")) {
        this.cb.onTogglePause();
      }
      this.prevPadPause = padPause;
    }

    steer = Math.max(-1, Math.min(1, steer));
    if (fire) this.firePlayerWeapon();
    return { gas, brake, steer, drift, nitro };
  }

  _readAIControls(car) {
    const samples = this.geo.samples;
    const dt = 1 / 60;
    const speed = Math.hypot(car.vx, car.vy);
    const pro = (this.trackDef.aiPace || 1) > 1;

    // Look further ahead at speed, shorter in tight corners so hairpins are tracked closely
    const lookAhead = Math.max(8, Math.min(16, Math.round(8 + speed / 60)));
    const targetIdx = (car.nearestIdx + lookAhead) % SPLINE_SAMPLES;
    const s = samples[targetIdx];

    // Corner severity ahead: heading change over the next ~30 samples
    const a0 = samples[(car.nearestIdx + 2) % SPLINE_SAMPLES].angle;
    const a1 = samples[(car.nearestIdx + 30) % SPLINE_SAMPLES].angle;
    const bend = Math.abs(wrapAngle(a1 - a0));

    // Racing line: spread lanes, and on corners drift toward the inside apex
    let lane = car.aiLaneBase || 0;
    if (bend > 0.35) {
      const turnSign = Math.sign(wrapAngle(a1 - a0));
      lane = lane * 0.45 + turnSign * Math.min(26, this.trackDef.roadWidth * 0.14) * (pro ? 1 : 0.7);
    }
    // Avoid clumping: if a rival is just ahead in the same lane, offset sideways
    for (const o of this.cars) {
      if (o === car) continue;
      const dx = o.x - car.x, dy = o.y - car.y;
      const d = Math.hypot(dx, dy);
      if (d < 70 && d > 1) {
        const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
        if (ahead > 0) {
          const side = dx * -Math.sin(car.angle) + dy * Math.cos(car.angle);
          lane += (side >= 0 ? -1 : 1) * 22;
        }
      }
    }
    const laneLimit = this.trackDef.roadWidth * 0.5 - 30;
    lane = Math.max(-laneLimit, Math.min(laneLimit, lane));
    car.aiLane += (lane - car.aiLane) * 0.06;

    let tx = s.x + s.nx * car.aiLane;
    let ty = s.y + s.ny * car.aiLane;

    // Steer toward nearby active crate if unarmed (less greedy on Pro tracks so lines stay clean)
    if (!car.weapon) {
      let bestDist = pro ? 170 : 230;
      for (const cr of this.crates) {
        if (!cr.active) continue;
        const d = Math.hypot(cr.x - car.x, cr.y - car.y);
        if (d < bestDist) {
          const angTo = Math.abs(wrapAngle(Math.atan2(cr.y - car.y, cr.x - car.x) - car.angle));
          if (angTo < 0.7) {
            bestDist = d;
            tx = cr.x;
            ty = cr.y;
          }
        }
      }
    }

    const desired = Math.atan2(ty - car.y, tx - car.x);
    let diff = wrapAngle(desired - car.angle);
    let steer = Math.max(-1, Math.min(1, diff * 2.2));
    const sharpTurn = Math.abs(diff) > 0.42;
    const drift = sharpTurn && speed > 210;
    // Nitro: used more proactively on straights (lower charge threshold, higher chance per tick).
    const nitro = !sharpTurn && bend < 0.3 && car.nitro > 42 && Math.random() < (pro ? 0.11 : 0.085);

    // Corner speed management: lift / brake for tight bends so AI doesn't plow into hairpin walls
    let brake = 0;
    let cornerGas = 1;
    // Corner speed retention raised ~15%: lift later, lift less, and brake later/softer,
    // while still braking for true hairpins so AI stays on the road.
    if (bend > 0.55 && speed > 285) {
      cornerGas = Math.max(0.56, 1 - (bend - 0.55) * 0.72);
      if (bend > 1.0 && speed > 375) brake = 0.45;
    }

    // Stuck recovery: reverse briefly and steer back toward the racing line
    // Jam breaker: AI that stops making spline progress (pile-ups, oil re-spins in a pack)
    // gets a short escape: stun cleared, pushed along the track direction.
    if (this.mode === "racing" || this.mode === "attract") {
      if (typeof car.aiLastProgress !== "number") { car.aiLastProgress = car.progress; car.aiNoProgress = 0; }
      if (car.progress > car.aiLastProgress + 0.004) {
        car.aiLastProgress = car.progress;
        car.aiNoProgress = 0;
      } else {
        car.aiNoProgress += dt;
      }
      if (car.aiNoProgress > 2.2) {
        car.aiNoProgress = 0;
        car.aiLastProgress = car.progress;
        car.stunTimer = 0;
        const ns = samples[car.nearestIdx];
        car.angle = ns.angle;
        // Nudge toward the center line and launch forward along the tangent
        car.x += (ns.x - car.x) * 0.35;
        car.y += (ns.y - car.y) * 0.35;
        car.vx = ns.tx * 190;
        car.vy = ns.ty * 190;
      }
      if (speed < 28 && car.stunTimer <= 0) car.aiStuckTime = (car.aiStuckTime || 0) + dt;
      else car.aiStuckTime = Math.max(0, (car.aiStuckTime || 0) - dt * 2);
      if (car.aiStuckTime > 1.1 && !(car.aiRecover > 0)) {
        car.aiRecover = 0.55;
        car.aiStuckTime = 0;
      }
    }
    if (car.aiRecover > 0) {
      car.aiRecover -= dt;
      const ns = samples[car.nearestIdx];
      const toCenter = wrapAngle(ns.angle - car.angle);
      return { gas: 0, brake: 1, steer: Math.max(-1, Math.min(1, -toCenter * 2)), drift: false, nitro: false };
    }

    // Pace: Pro/Master tracks push harder (aiPace), gentle rubber-banding relative to player.
    // Difficulty raised ~15%: higher base pace, less leader slowdown when ahead of the player,
    // and chasing AI push harder to keep pressure on.
    let skill = this.trackDef.aiSkill * (this.trackDef.aiPace || 1) * AI_DIFFICULTY;
    if (this.player && !this.player.finished && this.mode === "racing") {
      const gap = car.progress - this.player.progress;
      if (gap > 0.35) skill *= pro ? 0.98 : 0.96;
      else if (gap < -0.35) skill *= 1.12;
    }
    skill *= cornerGas;

    // Opportunistic AI weapon firing
    car.aiFireCooldown -= dt;
    if (car.weapon && car.aiFireCooldown <= 0 && this.mode === "racing") {
      // More decisive: fire sooner, and prefer moments when a rival is lined up ahead/behind or close.
      const hasRivalNear = this.cars.some((o) => {
        if (o === car) return false;
        const dx = o.x - car.x, dy = o.y - car.y;
        const d = Math.hypot(dx, dy);
        if (d >= 380 || d <= 1) return false;
        if (d < 150) return true;
        const rel = Math.abs(wrapAngle(Math.atan2(dy, dx) - car.angle));
        return rel < 0.6 || Math.PI - rel < 0.7 || d < 320;
      });
      if (hasRivalNear) {
        this._fireWeapon(car);
        car.aiFireCooldown = 1.4 + Math.random() * 1.6;
      }
    }

    return { gas: Math.min(pro ? 1.30 : 1.22, skill), brake, steer, drift, nitro };
  }

  firePlayerWeapon() {
    if (!this.player || this.mode !== "racing") return false;
    return this._fireWeapon(this.player);
  }

  _fireWeapon(car) {
    if (!car.weapon || car.weaponCharges <= 0 || car.stunTimer > 0) return false;
    const wId = car.weapon;
    car.weaponCharges -= 1;
    if (car.weaponCharges <= 0) car.weapon = null;

    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rx = -fy;
    const ry = fx;

    if (wId === "rockets") {
      audio.playRocket();
      for (const side of [-9, 9]) {
        this.projectiles.push({
          x: car.x + fx * 26 + rx * side,
          y: car.y + fy * 26 + ry * side,
          vx: fx * 720,
          vy: fy * 720,
          angle: car.angle,
          owner: car,
          life: 1.8,
        });
      }
      this._spawnParticles(car.x + fx * 24, car.y + fy * 24, "#fde047", 8, 120);
    } else if (wId === "oil") {
      audio.playOil();
      this.oils.push({
        x: car.x - fx * 34,
        y: car.y - fy * 34,
        radius: 32,
        owner: car,
        life: 14,
      });
    } else if (wId === "mines") {
      audio.playMineDrop();
      for (const side of [-14, 14]) {
        this.mines.push({
          id: Math.random() * 100,
          x: car.x - fx * 36 + rx * side,
          y: car.y - fy * 36 + ry * side,
          radius: 22,
          owner: car,
          armTimer: 0.45,
          life: 18,
        });
      }
    } else if (wId === "shockwave") {
      audio.playShockwave();
      this.shockwaves.push({
        x: car.x,
        y: car.y,
        r: 18,
        maxR: 185,
        owner: car,
        hitIds: new Set([car.id]),
      });
      this.shake = Math.max(this.shake, 7);
    } else if (wId === "turboram") {
      audio.playTurboRam();
      car.ramTimer = 3.8;
      car.nitro = Math.min(100, car.nitro + 35);
      if (car.isPlayer) this._addCallout(car.x, car.y - 24, "TURBO RAM!", "#facc15");
    }
    return true;
  }

  _damageCar(target, dmg, attacker, spinSec = 1.0) {
    if (target.ramTimer > 0) return; // Shielded!
    const resist = target.phys.hitResist || 0; // Armor upgrade: tougher, less slowdown
    target.hp -= dmg * (1 - resist * 0.5);
    target.lastHitBy = attacker;
    if (spinSec > 0) {
      target.stunTimer = Math.max(target.stunTimer, spinSec * (1 - resist));
      target.spinDir = Math.random() > 0.5 ? 1 : -1;
      const keep = 0.42 + (1 - 0.42) * resist;
      target.vx *= keep;
      target.vy *= keep;
    }
    if (target.isPlayer) this.shake = Math.max(this.shake, 9);

    // Announcer: player's weapon connects with a rival / player takes a big hit.
    if (this.mode === "racing" && attacker && attacker !== target) {
      if (attacker.isPlayer && !target.isPlayer) {
        audio.playAnnouncer("direct_hit", { priority: 1, cooldownMs: 4200 });
      } else if (target.isPlayer && spinSec > 0) {
        audio.playAnnouncer("wipeout", { priority: 1, cooldownMs: 4500 });
      }
    }

    if (target.hp <= 0) {
      target.hp = target.phys.maxHp;
      target.stunTimer = 1.5;
      audio.playExplosion();
      this._spawnExplosion(target.x, target.y);
      if (attacker && attacker !== target) {
        attacker.kos += 1;
        if (attacker.isPlayer) {
          audio.playKO();
          this._addCallout(target.x, target.y - 26, "+$75 KO!", "#fbbf24");
          this.cb.onLiveCashDelta(75);
        }
      }
    }
  }

  _spawnExplosion(x, y) {
    this.shake = Math.max(this.shake, 11);
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 210;
      const col = i % 3 === 0 ? "#fef08a" : i % 3 === 1 ? "#f97316" : "#dc2626";
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 4 + Math.random() * 7,
        color: col,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  _spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.5 + Math.random() * 3.5,
        color,
        life: 0.22 + Math.random() * 0.25,
        maxLife: 0.48,
      });
    }
  }

  _addCallout(x, y, text, color = "#fbbf24") {
    this.callouts.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
  }

  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 26);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.cb.onBanner(null);
    }

    // Countdown phase
    if (this.mode === "countdown") {
      this.countdownTimer -= dt;
      const num = Math.ceil(this.countdownTimer);
      if (num !== this.lastCountdownNum && num >= 1 && num <= 3) {
        this.lastCountdownNum = num;
        this.cb.onCountdown(String(num));
        audio.playCountdown(false);
        audio.playAnnouncer("count_" + num, { priority: 3 });
      }
      if (this.countdownTimer <= 0) {
        this.mode = "racing";
        this.cb.onCountdown("GO!");
        audio.playCountdown(true);
        audio.playAnnouncer("count_go", { priority: 3 });
        this._clearGoHideTimer();
        this._goHideTimer = setTimeout(() => {
          this._goHideTimer = null;
          this.cb.onCountdown(null);
        }, 650);
      }
      this._updateCamera(dt);
      this._emitHudUpdate();
      return;
    }

    if (this.mode === "racing") {
      this.raceTime += dt;
    }

    // Update crates respawn
    for (const cr of this.crates) {
      if (!cr.active) {
        cr.respawn -= dt;
        if (cr.respawn <= 0) cr.active = true;
      }
    }

    // Update each car
    for (const car of this.cars) {
      this._updateCar(car, dt);
    }

    // Car-to-car elastic collisions
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const a = this.cars[i];
        const b = this.cars[j];
        if (Math.abs(a.z - b.z) > 20) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = 30;
        if (dist > 0.01 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.52;
          const totalMass = a.phys.mass + b.phys.mass;
          a.x -= nx * overlap * (b.phys.mass / totalMass);
          a.y -= ny * overlap * (b.phys.mass / totalMass);
          b.x += nx * overlap * (a.phys.mass / totalMass);
          b.y += ny * overlap * (a.phys.mass / totalMass);

          const relVx = b.vx - a.vx;
          const relVy = b.vy - a.vy;
          const sepVel = relVx * nx + relVy * ny;
          if (sepVel < 0) {
            const imp = -sepVel * 0.72;
            const kbA = 1 - (a.phys.hitResist || 0); // Armor: knockback resistance
            const kbB = 1 - (b.phys.hitResist || 0);
            a.vx -= nx * imp * (b.phys.mass / totalMass) * kbA;
            a.vy -= ny * imp * (b.phys.mass / totalMass) * kbA;
            b.vx += nx * imp * (a.phys.mass / totalMass) * kbB;
            b.vy += ny * imp * (a.phys.mass / totalMass) * kbB;
            this._spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, "#fde047", 5, 110);

            // Turbo Ram smash!
            if (a.ramTimer > 0 && b.ramTimer <= 0) {
              this._damageCar(b, 55, a, 1.1);
              b.vx += nx * 240 * (1 - (b.phys.hitResist || 0)); b.vy += ny * 240 * (1 - (b.phys.hitResist || 0));
            } else if (b.ramTimer > 0 && a.ramTimer <= 0) {
              this._damageCar(a, 55, b, 1.1);
              a.vx -= nx * 240 * (1 - (a.phys.hitResist || 0)); a.vy -= ny * 240 * (1 - (a.phys.hitResist || 0));
            }
          }
        }
      }
    }

    // Update projectiles (Hood Rockets)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // Gentle homing on closest rival ahead
      let target = null;
      let bestD = 300;
      for (const c of this.cars) {
        if (c === p.owner) continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < bestD) {
          const angDiff = Math.abs(wrapAngle(Math.atan2(c.y - p.y, c.x - p.x) - p.angle));
          if (angDiff < 0.65) { bestD = d; target = c; }
        }
      }
      if (target) {
        const desired = Math.atan2(target.y - p.y, target.x - p.x);
        const diff = wrapAngle(desired - p.angle);
        p.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
        p.vx = Math.cos(p.angle) * 720;
        p.vy = Math.sin(p.angle) * 720;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // White rocket smoke trail
      if (Math.random() < 0.85) {
        this.particles.push({
          x: p.x - Math.cos(p.angle) * 8,
          y: p.y - Math.sin(p.angle) * 8,
          vx: (Math.random() - 0.5) * 24,
          vy: (Math.random() - 0.5) * 24,
          r: 4 + Math.random() * 3,
          color: "#f8fafc",
          life: 0.3,
          maxLife: 0.3,
        });
      }

      let hit = p.life <= 0 || p.x < 10 || p.x > WORLD_W - 10 || p.y < 10 || p.y > WORLD_H - 10;
      if (!hit) {
        for (const c of this.cars) {
          if (c === p.owner || c.z > 18) continue;
          if (Math.hypot(c.x - p.x, c.y - p.y) < 26) {
            this._damageCar(c, 38, p.owner, 1.05);
            this._spawnExplosion(p.x, p.y);
            audio.playExplosion();
            hit = true;
            break;
          }
        }
      }
      if (hit) this.projectiles.splice(i, 1);
    }

    // Update Oil Slicks
    for (let i = this.oils.length - 1; i >= 0; i--) {
      const o = this.oils[i];
      o.life -= dt;
      if (o.life <= 0) { this.oils.splice(i, 1); continue; }
      for (const c of this.cars) {
        if (c.z > 6 || c.stunTimer > 0 || c.ramTimer > 0) continue;
        if (c === o.owner && o.life > 13.1) continue;
        if (Math.hypot(c.x - o.x, c.y - o.y) < o.radius) {
          this._damageCar(c, 8, o.owner, 1.05);
          if (c.isPlayer && o.owner !== c && this.mode === "racing") audio.playAnnouncer("wipeout", { priority: 1, cooldownMs: 4500 });
          this._spawnParticles(c.x, c.y, "#1e293b", 8, 90);
          this.oils.splice(i, 1);
          break;
        }
      }
    }

    // Update Proximity Mines
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.life -= dt;
      if (m.armTimer > 0) m.armTimer -= dt;
      if (m.life <= 0) { this.mines.splice(i, 1); continue; }
      if (m.armTimer > 0) continue;
      for (const c of this.cars) {
        if (c.z > 8) continue;
        if (Math.hypot(c.x - m.x, c.y - m.y) < m.radius + 14) {
          this._spawnExplosion(m.x, m.y);
          audio.playExplosion();
          for (const victim of this.cars) {
            if (victim.z > 16) continue;
            if (Math.hypot(victim.x - m.x, victim.y - m.y) < 72) {
              this._damageCar(victim, 42, m.owner, 1.15);
            }
          }
          this.mines.splice(i, 1);
          break;
        }
      }
    }

    // Update Shockwave Rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.r += 540 * dt;
      // Vaporize incoming rockets & mines!
      for (let j = this.projectiles.length - 1; j >= 0; j--) {
        const p = this.projectiles[j];
        if (p.owner !== sw.owner && Math.hypot(p.x - sw.x, p.y - sw.y) < sw.r + 12) {
          this._spawnParticles(p.x, p.y, "#38bdf8", 8, 130);
          this.projectiles.splice(j, 1);
        }
      }
      for (let j = this.mines.length - 1; j >= 0; j--) {
        const m = this.mines[j];
        if (Math.hypot(m.x - sw.x, m.y - sw.y) < sw.r + 10) {
          this._spawnParticles(m.x, m.y, "#38bdf8", 8, 130);
          this.mines.splice(j, 1);
        }
      }
      // Shove rivals wide!
      for (const c of this.cars) {
        if (sw.hitIds.has(c.id)) continue;
        const d = Math.hypot(c.x - sw.x, c.y - sw.y);
        if (d < sw.r + 16) {
          sw.hitIds.add(c.id);
          const nx = (c.x - sw.x) / (d || 1);
          const ny = (c.y - sw.y) / (d || 1);
          c.vx += nx * 320;
          c.vy += ny * 320;
          this._damageCar(c, 28, sw.owner, 0.85);
        }
      }
      if (sw.r >= sw.maxR) this.shockwaves.splice(i, 1);
    }

    // Update particles & callouts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const co = this.callouts[i];
      co.life -= dt;
      co.y -= 28 * dt;
      if (co.life <= 0) this.callouts.splice(i, 1);
    }
    if (this.skids.length > 360) this.skids.splice(0, this.skids.length - 360);

    // Update rankings & HUD
    this._updateCamera(dt);
    if (this.mode === "racing" && this.player) {
      const sorted = this.getStandings();
      const rank = sorted.findIndex((c) => c === this.player) + 1;
      if (rank === 1 && this._prevRank && this._prevRank > 1 && this.raceTime > 3 && !this.player.finished) {
        audio.playAnnouncer(this._leadAlt ? "first_place" : "lead_taken", { priority: 1, cooldownMs: 5000 });
        this._leadAlt = !this._leadAlt;
      }
      this._prevRank = rank;
      const spd = Math.hypot(this.player.vx, this.player.vy);
      audio.updateEngine(spd / this.player.phys.maxSpeed, this.player.drifting, this.player.nitroActive, true);
      this._emitHudUpdate(rank);
    } else {
      audio.updateEngine(0, false, false, false);
    }
  }

  _emitHudUpdate(rankHint) {
    if (!this.player || !this.cb || typeof this.cb.onHudUpdate !== "function") return;
    const sorted = this.getStandings();
    const rank = rankHint || (sorted.findIndex((c) => c === this.player) + 1);
    this.cb.onHudUpdate({
      pos: Math.max(1, rank),
      total: this.cars.length,
      lap: Math.min(this.player.lap, this.trackDef.laps),
      totalLaps: this.trackDef.laps,
      time: this.raceTime,
      hpPct: Math.max(0, (this.player.hp / this.player.phys.maxHp) * 100),
      nitroPct: Math.max(0, Math.min(100, this.player.nitro)),
      drifting: this.player.drifting,
      weapon: this.player.weapon,
      weaponCharges: this.player.weaponCharges,
    });
  }

  _updateCar(car, dt) {
    const ctrl = (car.isPlayer && this.mode === "racing" && !car.finished)
      ? this._readPlayerControls()
      : this._readAIControls(car);

    if (car.ramTimer > 0) car.ramTimer = Math.max(0, car.ramTimer - dt);
    if (car.oilImmuneTimer > 0) car.oilImmuneTimer = Math.max(0, car.oilImmuneTimer - dt);
    if (car.rampCooldown > 0) car.rampCooldown = Math.max(0, car.rampCooldown - dt);

    const isStunned = car.stunTimer > 0;
    if (isStunned) {
      car.stunTimer -= dt;
      car.angle += car.spinDir * 8.5 * dt;
      car.vx *= 0.95;
      car.vy *= 0.95;
      car.drifting = false;
      car.nitroActive = false;
    } else {
      const speed = Math.hypot(car.vx, car.vy);
      car.braking = ctrl.brake > 0.1;
      const steerShown = (car.isPlayer && typeof car.smoothSteer === "number") ? car.smoothSteer : ctrl.steer;
      car.steerVisual += (steerShown - car.steerVisual) * Math.min(1, dt * 14);

      // Drift state
      const canDrift = ctrl.drift && speed > 130 && Math.abs(ctrl.steer) > 0.12 && car.z <= 1;
      car.drifting = canDrift;
      const turnMult = canDrift ? 1.32 : 1.0;
      // Responsive steering: usable authority even at low speed (floor ~0.62 once rolling),
      // smooth ramp to full lock, and no twitchiness at top speed.
      let speedSteerFactor;
      if (speed < 20) {
        speedSteerFactor = 0.50 * (speed / 20);
      } else {
        const t = Math.min(1, (speed - 20) / 200);
        speedSteerFactor = 0.50 + 0.50 * (t * t * (3 - 2 * t));
      }
      // Pre-compute lateral slip so counter-steering (steer opposite the slide) bites crisply.
      const preFx = Math.cos(car.angle);
      const preFy = Math.sin(car.angle);
      const preLat = car.vx * -preFy + car.vy * preFx;
      const counterSteer = !canDrift && Math.abs(ctrl.steer) > 0.05 && Math.abs(preLat) > 30
        && Math.sign(ctrl.steer) !== Math.sign(preLat);
      const counterMult = counterSteer ? 1.14 : 1.0;
      // Player steering input smoothing: light exponential lag toward the target steer,
      // so abrupt thumb flicks feel weighty like a real RC servo instead of snapping.
      let steerIn = ctrl.steer;
      if (car.isPlayer) {
        if (typeof car.smoothSteer !== "number") car.smoothSteer = 0;
        car.smoothSteer += (ctrl.steer - car.smoothSteer) * (1 - Math.exp(-13 * dt));
        if (Math.abs(car.smoothSteer) < 0.001 && ctrl.steer === 0) car.smoothSteer = 0;
        steerIn = car.smoothSteer;
      }
      const prevAngle = car.angle;
      car.angle += steerIn * car.phys.turnRate * turnMult * speedSteerFactor * counterMult * dt;
      car.angVel = wrapAngle(car.angle - prevAngle) / dt;

      // Nitro boost
      car.nitroActive = (ctrl.nitro && car.nitro > 4 && ctrl.gas > 0) || car.ramTimer > 0;
      {
        const boosting = !!(ctrl.nitro && car.nitro > 4 && ctrl.gas > 0 && car.ramTimer <= 0);
        if (car.isPlayer && boosting && !car._nitroWasBoosting && this.mode === "racing") {
          audio.playAnnouncer("nitro", { priority: 1, cooldownMs: 9000 });
        }
        car._nitroWasBoosting = boosting;
      }
      if (ctrl.nitro && car.nitro > 4 && ctrl.gas > 0 && car.ramTimer <= 0) {
        car.nitro = Math.max(0, car.nitro - 34 * dt);
      }

      // Forward / lateral velocity decomposition for snappy arcade drift feel!
      const fx = Math.cos(car.angle);
      const fy = Math.sin(car.angle);
      const rx = -fy;
      const ry = fx;

      let fwdVel = car.vx * fx + car.vy * fy;
      let latVel = car.vx * rx + car.vy * ry;

      const boostMult = car.ramTimer > 0 ? 1.32 : (car.nitroActive ? (car.phys.nitroBoost || 1.38) : 1.0);
      const maxSpd = car.phys.maxSpeed * boostMult;
      const acc = car.phys.accel * (car.nitroActive ? 1.5 : 1.0);

      if (ctrl.gas > 0) fwdVel += acc * ctrl.gas * dt;
      if (ctrl.brake > 0) fwdVel -= acc * 1.15 * ctrl.brake * dt;

      fwdVel = Math.max(-130, Math.min(maxSpd, fwdVel));
      fwdVel *= Math.pow(0.985, dt * 60);

      // Lateral grip: lower when drifting so car slides smoothly around corners
      // Lateral grip: slides while drifting, recovers cleanly when steer/drift is released
      // so the car stops feeling floaty.
      let latGrip;
      if (canDrift) {
        latGrip = car.phys.driftGrip;
      } else if (Math.abs(ctrl.steer) < 0.08) {
        latGrip = 0.66; // released: snap back onto the heading
      } else {
        latGrip = 0.75;
      }
      // Tires upgrade: +5% lateral grip / recovery per tier (slip decays faster)
      latVel *= Math.pow(latGrip, dt * 60 * (1 + (car.phys.gripBonus || 0)));

      car.vx = fx * fwdVel + rx * latVel;
      car.vy = fy * fwdVel + ry * latVel;

      // Drift charges Nitro & awards Drift Streak bonus!
      if (canDrift) {
        car.nitro = Math.min(100, car.nitro + 27 * car.phys.nitroCharge * dt);
        car.driftTime += dt;
        if (car.driftTime >= 1.15) {
          car.driftTime = 0;
          car.driftBonusCount += 1;
          if (car.isPlayer && this.mode === "racing") {
            this._addCallout(car.x, car.y - 24, "+$35 DRIFT!", "#38bdf8");
            this.cb.onLiveCashDelta(35);
          }
        }
        // Lay down tire skidmarks & dust
        const backX = car.x - fx * 15;
        const backY = car.y - fy * 15;
        this.skids.push({ x: backX + rx * 10, y: backY + ry * 10, a: 0.42 });
        this.skids.push({ x: backX - rx * 10, y: backY - ry * 10, a: 0.42 });
        if (Math.random() < 0.45) {
          const dustCol = this.trackDef.theme === "sandbox" ? "#d6b078" : "#cbd5e1";
          this._spawnParticles(backX, backY, dustCol, 1, 55);
        }
      } else {
        car.driftTime = Math.max(0, car.driftTime - dt * 1.5);
      }
    }

    // Move car
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Airborne Z-physics (jump ramps!)
    if (car.z > 0 || car.vz !== 0) {
      car.z += car.vz * dt;
      car.vz -= 640 * dt;
      if (car.z <= 0) {
        car.z = 0;
        car.vz = 0;
        if (car.isPlayer) audio.playLand();
        this._spawnParticles(car.x, car.y, "#e2e8f0", 7, 90);
      }
    } else if (car.rampCooldown <= 0) {
      for (const ramp of this.geo.ramps) {
        const dx = car.x - ramp.x;
        const dy = car.y - ramp.y;
        if (Math.abs(dx) < 62 && Math.abs(dy) < 62) {
          const spd = Math.hypot(car.vx, car.vy);
          if (spd > 150) {
            car.vz = ramp.power * Math.min(1.25, spd / 340);
            car.z = 2;
            car.rampCooldown = 0.75;
            if (car.isPlayer) {
              audio.playJump();
              this._addCallout(car.x, car.y - 28, "AIR TIME!", "#fde047");
            }
            break;
          }
        }
      }
    }

    // Static hazards (puddles slow slightly, natural oil spins out unless airborne or Turbo Ram!)
    if (car.z <= 6 && car.ramTimer <= 0) {
      for (const h of this.geo.staticHazards) {
        if (Math.hypot(car.x - h.x, car.y - h.y) < h.radius) {
          // Tires upgrade: +10% rough/hazard surface traction per tier
          const tireTrac = Math.max(0.4, 1 - (car.phys.roughTraction || 0));
          if (h.type === "puddle") {
            car.vx *= 1 - 0.04 * tireTrac;
            car.vy *= 1 - 0.04 * tireTrac;
            if (Math.random() < 0.3) this._spawnParticles(car.x, car.y, "#bae6fd", 1, 70);
          } else if (h.type === "slick") {
            // Wet slate: tires lose lateral grip and the car slides wide
            const resist = (car.def.id === "kodiak" ? 0.45 : 1) * tireTrac;
            car.vx *= 1 - 0.012 * resist;
            car.vy *= 1 - 0.012 * resist;
            const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
            const lat = car.vx * -fy + car.vy * fx;
            car.vx += (-fy) * lat * 0.035 * resist;
            car.vy += fx * lat * 0.035 * resist;
            if (Math.random() < 0.25) this._spawnParticles(car.x, car.y, "#bae6fd", 1, 60);
          } else if (h.type === "sawdust") {
            // Sawdust drift zone: loose surface, slides easily and scrubs a little speed
            const resist = (car.def.id === "kodiak" ? 0.4 : 1) * tireTrac;
            car.vx *= 1 - 0.018 * resist;
            car.vy *= 1 - 0.018 * resist;
            const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
            const lat = car.vx * -fy + car.vy * fx;
            car.vx += (-fy) * lat * 0.03 * resist;
            car.vy += fx * lat * 0.03 * resist;
            if (Math.random() < 0.35) this._spawnParticles(car.x, car.y, "#f1d9a0", 1, 60);
          } else if (h.type === "gravel") {
            // Gravel shoulder: slows the car noticeably
            const resist = (car.def.id === "kodiak" ? 0.35 : 1) * tireTrac;
            car.vx *= 1 - 0.035 * resist;
            car.vy *= 1 - 0.035 * resist;
            if (Math.random() < 0.35) this._spawnParticles(car.x, car.y, "#a8a29e", 1, 70);
          } else if (h.type === "oil" && car.stunTimer <= 0 && !(car.oilImmuneTimer > 0)) {
            car.stunTimer = 0.85 * tireTrac;
            // Spin lasts ~0.85s; immunity covers the spin plus ~1.8s afterwards so a car
            // that stops inside the slick can accelerate out instead of re-spinning forever.
            car.oilImmuneTimer = 0.85 * tireTrac + 1.8;
            if (car.isPlayer && this.mode === "racing") audio.playAnnouncer("wipeout", { priority: 1, cooldownMs: 4500 });
            car.spinDir = Math.random() > 0.5 ? 1 : -1;
            car.vx *= 1 - 0.42 * tireTrac;
            car.vy *= 1 - 0.42 * tireTrac;
          }
        }
      }
    }

    // Crate pickups
    for (const cr of this.crates) {
      if (!cr.active) continue;
      if (Math.hypot(car.x - cr.x, car.y - cr.y) < 30) {
        cr.active = false;
        cr.respawn = 6.5;
        car.weapon = rollRandomWeapon();
        car.weaponCharges = car.def.maxCharges;
        this._spawnParticles(cr.x, cr.y, "#fde047", 12, 140);
        if (car.isPlayer) {
          audio.playCrate();
          const w = WEAPONS[car.weapon];
          this._addCallout(car.x, car.y - 28, `${w.icon} ${w.name}!`, w.color);
        }
      }
    }

    // Nearest spline point + forgiving slide-along barrier collision + checkpoint tracking
    const samples = this.geo.samples;
    const prevIdx = car.nearestIdx;
    let bestIdx = prevIdx;
    let bestD2 = Infinity;
    // Local search window around previous index (fast & prevents cross-track jumps)
    for (let offset = -24; offset <= 24; offset++) {
      const idx = (prevIdx + offset + SPLINE_SAMPLES) % SPLINE_SAMPLES;
      const s = samples[idx];
      const dx = car.x - s.x;
      const dy = car.y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; bestIdx = idx; }
    }
    // Hairpins whose legs overlap (Poolside Chicane) can pull the local nearest point onto the
    // opposite leg. If the local match is far from the center line or jumped several samples,
    // re-scan the whole spline, preferring samples continuous with the previous index.
    const localJump = Math.abs(((bestIdx - prevIdx + SPLINE_SAMPLES + SPLINE_SAMPLES / 2) % SPLINE_SAMPLES) - SPLINE_SAMPLES / 2);
    const halfRoadW = this.trackDef.roadWidth * 0.5;
    if (bestD2 > (halfRoadW * 0.5) * (halfRoadW * 0.5) || localJump > 3) {
      let contIdx = bestIdx;
      let contD2 = Infinity;
      let globIdx = bestIdx;
      let globD2 = Infinity;
      for (let idx = 0; idx < SPLINE_SAMPLES; idx++) {
        const s = samples[idx];
        const dx = car.x - s.x;
        const dy = car.y - s.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < globD2) { globD2 = d2; globIdx = idx; }
        const dj = Math.abs(((idx - prevIdx + SPLINE_SAMPLES + SPLINE_SAMPLES / 2) % SPLINE_SAMPLES) - SPLINE_SAMPLES / 2);
        if (dj <= 3 && d2 < contD2) { contD2 = d2; contIdx = idx; }
      }
      const globJump = Math.abs(((globIdx - prevIdx + SPLINE_SAMPLES + SPLINE_SAMPLES / 2) % SPLINE_SAMPLES) - SPLINE_SAMPLES / 2);
      // Accept a big jump only if that sample is clearly closer than the continuous candidate.
      // The continuous candidate is always within the road corridor (walls clamp the car),
      // so a far-away index is only trusted when the continuous match is off the road entirely.
      if (globJump > 3 && contD2 > halfRoadW * halfRoadW && globD2 < contD2 * 0.36) {
        bestIdx = globIdx;
        bestD2 = globD2;
      } else {
        bestIdx = contIdx;
        bestD2 = contD2;
      }
    }
    car.nearestIdx = bestIdx;
    const ns = samples[bestIdx];
    const maxOffset = this.trackDef.roadWidth * 0.50;
    const distFromCenter = Math.sqrt(bestD2);

    if (distFromCenter > maxOffset) {
      const pushX = (car.x - ns.x) / (distFromCenter || 1);
      const pushY = (car.y - ns.y) / (distFromCenter || 1);
      car.x = ns.x + pushX * maxOffset;
      car.y = ns.y + pushY * maxOffset;
      // Slide velocity cleanly along track tangent!
      const vDotN = car.vx * pushX + car.vy * pushY;
      if (vDotN > 0) {
        car.vx -= pushX * vDotN * 1.15;
        car.vy -= pushY * vDotN * 1.15;
        car.vx *= 0.92;
        car.vy *= 0.92;
      }
    }

    // Sequential 8-gate checkpoint progression.
    // Only count gates while the car is traveling forward along the spline so
    // reversing (0→2→4→6 via the old +2 skip) cannot complete a lap backwards.
    const gate = Math.floor((bestIdx / SPLINE_SAMPLES) * 8);
    let splineDelta = bestIdx - prevIdx;
    if (splineDelta > SPLINE_SAMPLES / 2) splineDelta -= SPLINE_SAMPLES;
    if (splineDelta < -SPLINE_SAMPLES / 2) splineDelta += SPLINE_SAMPLES;
    const alongVel = car.vx * ns.tx + car.vy * ns.ty;
    const alongHead = Math.cos(car.angle) * ns.tx + Math.sin(car.angle) * ns.ty;
    const progressingForward = splineDelta > 0;
    // Allow a brief bounce / drift as long as the car is not clearly reversing.
    const facingOrMovingForward = alongVel > 6 || (alongVel >= -2 && alongHead > 0.05);

    if (progressingForward && facingOrMovingForward && (gate === car.checkpointStage + 1 || (gate === car.checkpointStage + 2 && gate < 8))) {
      car.checkpointStage = gate;
    } else if (progressingForward && facingOrMovingForward && car.checkpointStage >= 6 && gate === 0) {
      car.checkpointStage = 0;
      car.lap += 1;
      if (this.mode === "racing" && !car.finished) {
        if (car.lap > this.trackDef.laps) {
          car.finished = true;
          car.finishTime = this.raceTime;
          if (car.isPlayer) {
            this._finishPlayerRace();
          }
        } else if (car.isPlayer) {
          const isFinal = car.lap === this.trackDef.laps;
          audio.playLap(isFinal);
          if (isFinal) audio.playAnnouncer("final_lap", { priority: 3 });
          this.bannerTimer = 1.8;
          this.cb.onBanner(isFinal ? "FINAL LAP!" : `LAP ${car.lap} / ${this.trackDef.laps}`);
        }
      }
    }

    car.progress = car.lap + (bestIdx / SPLINE_SAMPLES);
  }

  _finishPlayerRace() {
    this.mode = "finished";
    audio.updateEngine(0, false, false, false);
    audio.playVictory();
    const standings = this.getStandings();
    const place = standings.findIndex((c) => c === this.player) + 1;
    audio.playAnnouncer(place === 1 ? "win" : place <= 3 ? "podium" : "finish", { priority: 3 });
    const placementCash = this.trackDef.purse[Math.min(place - 1, this.trackDef.purse.length - 1)] || 50;
    const koCash = this.player.kos * 75;
    const driftCash = this.player.driftBonusCount * 35;
    this.cb.onRaceFinished({
      track: this.trackDef,
      place,
      time: this.raceTime,
      standings: standings.map((c, idx) => ({
        place: idx + 1,
        name: c.name,
        carId: c.def.id,
        carName: c.def.name,
        isPlayer: c.isPlayer,
        kos: c.kos,
      })),
      payout: {
        placement: placementCash,
        ko: koCash,
        drift: driftCash,
        total: placementCash + koCash + driftCash,
      },
    });
  }

  getStandings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
  }

  _updateCamera(dt) {
    const focus = this.player || this.cars[0];
    if (!focus) return;
    const lookX = focus.x + focus.vx * 0.24;
    const lookY = focus.y + focus.vy * 0.24;
    this.cam.x += (lookX - this.cam.x) * Math.min(1, dt * 6.5);
    this.cam.y += (lookY - this.cam.y) * Math.min(1, dt * 6.5);

    const spd = Math.hypot(focus.vx, focus.vy);
    const baseZoom = Math.min(this.viewW, this.viewH) < 460 ? 0.76 : 0.98;
    const targetZoom = baseZoom - Math.min(0.12, (spd / 600) * 0.12);
    this.cam.zoom += (targetZoom - this.cam.zoom) * Math.min(1, dt * 4);

    // Clamp camera smoothly inside world bounds so the sunlit diorama fills 100% of the viewport
    const halfW = (this.viewW / 2) / this.cam.zoom;
    const halfH = (this.viewH / 2) / this.cam.zoom;
    if (halfW * 2 < WORLD_W) {
      this.cam.x = Math.max(halfW, Math.min(WORLD_W - halfW, this.cam.x));
    } else {
      this.cam.x = WORLD_W / 2;
    }
    if (halfH * 2 < WORLD_H) {
      this.cam.y = Math.max(halfH, Math.min(WORLD_H - halfH, this.cam.y));
    } else {
      this.cam.y = WORLD_H / 2;
    }
  }

  render() {
    if (this.renderer3d && this.geo) {
      this.renderer3d.syncAndRender(this);
    }
    if (this.mode === "racing" || this.mode === "countdown") {
      this._renderMinimap();
    }
  }

  getRenderStats() {
    return this.renderer3d ? this.renderer3d.getStats() : { drawCalls: 0, triangles: 0 };
  }

  _renderMinimap() {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const pad = 12;
    // Auto-scale the minimap to the current circuit's bounding box so every expanded layout fills it
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of this.geo.samples) {
      if (s.x < minX) minX = s.x; if (s.x > maxX) maxX = s.x;
      if (s.y < minY) minY = s.y; if (s.y > maxY) maxY = s.y;
    }
    const margin = this.trackDef.roadWidth * 0.6;
    minX -= margin; maxX += margin; minY -= margin; maxY += margin;
    const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
    const offX = (w - (maxX - minX) * scale) / 2 - minX * scale;
    const offY = (h - (maxY - minY) * scale) / 2 - minY * scale;
    const sx = scale, sy = scale;
    const MX = (x) => offX + x * scale;
    const MY = (y) => offY + y * scale;

    // Track outline
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i < this.geo.samples.length; i += 3) {
      const s = this.geo.samples[i];
      const mx = MX(s.x);
      const my = MY(s.y);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.stroke();

    // Finish marker
    const st = this.geo.samples[0];
    ctx.fillStyle = "#fff";
    ctx.fillRect(MX(st.x) - 3, MY(st.y) - 3, 6, 6);

    // Rival dots
    for (const c of this.cars) {
      if (c.isPlayer) continue;
      ctx.fillStyle = c.def.primary;
      ctx.beginPath();
      ctx.arc(MX(c.x), MY(c.y), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player dot (bright gold ring)
    if (this.player) {
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(MX(this.player.x), MY(this.player.y), 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
