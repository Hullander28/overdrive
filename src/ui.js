// Overdrive — UI State, Save Persistence, Track Select, Garage, HUD, and Touch Controls

import { CARS, TRACKS, WEAPONS, UPGRADE_DEFS, getCarById, getTrackById } from "./data.js?v=20261226d";
import { renderCarPreview } from "./cars.js?v=20261226d";
import { OverdriveGame, buildTrackGeometry } from "./game.js?v=20261226d";
import { audio } from "./audio.js?v=20261226d";

const SAVE_KEY = "overdrive_save_v1";

function defaultSave() {
  return {
    cash: 250,
    selectedCar: "stinger",
    unlockedCars: ["stinger"],
    unlockedTracks: ["patio", "sandbox"],
    upgrades: {},
    bestFinishes: {},
    soundMuted: false,
    touchControls: "auto", // auto | on | off
    autoGas: true,
  };
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return { ...defaultSave(), ...JSON.parse(raw) };
  } catch {
    return defaultSave();
  }
}

let save = loadSave();
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {}
}

const isTouchDevice = () =>
  ("ontouchstart" in window) || (navigator.maxTouchPoints > 0) || window.matchMedia("(pointer: coarse)").matches;

function shouldShowTouch() {
  if (save.touchControls === "on") return true;
  if (save.touchControls === "off") return false;
  return isTouchDevice();
}

// DOM Refs
const els = {
  canvas: document.getElementById("game-canvas"),
  minimap: document.getElementById("minimap-canvas"),
  hud: document.getElementById("hud"),
  touchControls: document.getElementById("touch-controls"),
  screenTitle: document.getElementById("screen-title"),
  screenTracks: document.getElementById("screen-tracks"),
  screenGarage: document.getElementById("screen-garage"),
  screenPause: document.getElementById("screen-pause"),
  screenResults: document.getElementById("screen-results"),

  hudPosVal: document.getElementById("hud-pos-val"),
  hudPosTotal: document.getElementById("hud-pos-total"),
  hudLapVal: document.getElementById("hud-lap-val"),
  hudTimeVal: document.getElementById("hud-time-val"),
  hudCashVal: document.getElementById("hud-cash-val"),
  hudCountdown: document.getElementById("hud-countdown"),
  hudBanner: document.getElementById("hud-banner"),
  hudArmorBar: document.getElementById("hud-armor-bar"),
  hudNitroBar: document.getElementById("hud-nitro-bar"),
  hudDriftBadge: document.getElementById("hud-drift-badge"),
  hudWeaponBox: document.getElementById("hud-weapon-box"),
  hudWeaponName: document.getElementById("hud-weapon-name"),
  hudWeaponIcon: document.getElementById("hud-weapon-icon"),
  hudWeaponPips: document.getElementById("hud-weapon-pips"),

  titleCash: document.getElementById("title-cash"),
  titleCar: document.getElementById("title-car"),
  titleTracks: document.getElementById("title-tracks"),
  tracksCash: document.getElementById("tracks-cash"),
  tracksGrid: document.getElementById("tracks-grid"),
  garageCash: document.getElementById("garage-cash"),
  garageCanvas: document.getElementById("garage-preview-canvas"),
  garageCarName: document.getElementById("garage-car-name"),
  garageCarRole: document.getElementById("garage-car-role"),
  garageCarPerk: document.getElementById("garage-car-perk"),
  garageCarStats: document.getElementById("garage-car-stats"),
  garageCarAction: document.getElementById("garage-car-action"),
  garageRoster: document.getElementById("garage-roster-strip"),
  garageUpgrades: document.getElementById("garage-upgrades-list"),

  optSound: document.getElementById("opt-sound"),
  optTouch: document.getElementById("opt-touch"),
  optAutoGas: document.getElementById("opt-autogas"),
  btnMuteHud: document.getElementById("btn-mute-hud"),
  btnMuteTitle: document.getElementById("btn-mute-title"),

  resultsTrophy: document.getElementById("results-trophy"),
  resultsTitle: document.getElementById("results-title"),
  resultsSub: document.getElementById("results-track-sub"),
  resultsStandings: document.getElementById("results-standings"),
  resultsPayout: document.getElementById("results-payout"),
  resultsUnlockNote: document.getElementById("results-unlock-note"),
  btnResultsNext: document.getElementById("btn-results-next"),
};

let currentTrackId = "patio";
let garageViewingCarId = save.selectedCar;
let garageRaf = null;
let liveRaceCash = 0;

function ordinal(n) {
  const s = ["TH", "ST", "ND", "RD"];
  const v = n % 100;
  return `${n}<small>${s[(v - 20) % 10] || s[v] || s[0]}</small>`;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  const d = Math.floor((sec % 1) * 10);
  return `${m}:${s}.${d}`;
}

function syncAudioAndTouch() {
  audio.setMuted(save.soundMuted);
  els.btnMuteHud.textContent = save.soundMuted ? "🔇" : "🔊";
  if (els.btnMuteTitle) els.btnMuteTitle.textContent = save.soundMuted ? "🔇 SOUND OFF" : "🔊 MUTE";
  els.optSound.checked = !save.soundMuted;

  const showTouch = shouldShowTouch();
  els.optTouch.checked = showTouch;
  els.optAutoGas.checked = !!save.autoGas;
  game.setAutoGas(showTouch && save.autoGas);

  const inRace = !els.hud.classList.contains("hidden");
  els.touchControls.classList.toggle("hidden", !(inRace && showTouch));
  document.body.classList.toggle("touch-active", inRace && showTouch);
}

function hideAllScreens() {
  els.screenTitle.classList.add("hidden");
  els.screenTracks.classList.add("hidden");
  els.screenGarage.classList.add("hidden");
  els.screenPause.classList.add("hidden");
  els.screenResults.classList.add("hidden");
  if (garageRaf) { cancelAnimationFrame(garageRaf); garageRaf = null; }
}

function showTitle() {
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  els.screenTitle.classList.remove("hidden");
  els.titleCash.textContent = `$${save.cash}`;
  els.titleCar.textContent = getCarById(save.selectedCar).name.toUpperCase();
  els.titleTracks.textContent = `${save.unlockedTracks.length} / ${TRACKS.length}`;
  game.startAttract();
}

function showTrackSelect() {
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  els.screenTracks.classList.remove("hidden");
  els.tracksCash.textContent = save.cash;
  renderTrackCards();
}

function renderTrackCards() {
  els.tracksGrid.innerHTML = "";
  for (const tr of TRACKS) {
    const unlocked = save.unlockedTracks.includes(tr.id);
    const best = save.bestFinishes[tr.id];
    const card = document.createElement("div");
    card.className = `track-card ${unlocked ? "" : "locked"}`;

    const thumb = document.createElement("canvas");
    thumb.className = "track-thumb";
    thumb.width = 260;
    thumb.height = 100;
    drawTrackThumb(thumb, tr);

    card.appendChild(thumb);
    card.insertAdjacentHTML("beforeend", `
      <div class="track-meta">
        <span class="track-name">${tr.index + 1}. ${tr.name}</span>
        <span class="track-theme-row"><span class="track-theme">${tr.themeLabel}</span><span class="diff-badge diff-${(tr.difficulty || "CLUB").toLowerCase()}">${tr.difficulty || "CLUB"}</span></span>
      </div>
      <div class="track-desc">${tr.desc}</div>
      <div class="track-footer">
        <span class="track-purse">1st: $${tr.purse[0]}${best ? ` • Best #${best}` : ""}</span>
        ${unlocked
          ? `<button class="btn btn-primary btn-sm" data-race="${tr.id}">RACE</button>`
          : `<button class="btn btn-accent btn-sm" data-unlock="${tr.id}" ${save.cash < tr.unlockCost ? "disabled" : ""}>UNLOCK $${tr.unlockCost}</button>`
        }
      </div>
    `);
    els.tracksGrid.appendChild(card);
  }

  els.tracksGrid.querySelectorAll("[data-race]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick();
      launchRace(btn.dataset.race);
    });
  });

  els.tracksGrid.querySelectorAll("[data-unlock]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tr = getTrackById(btn.dataset.unlock);
      if (save.cash >= tr.unlockCost && !save.unlockedTracks.includes(tr.id)) {
        save.cash -= tr.unlockCost;
        save.unlockedTracks.push(tr.id);
        persist();
        audio.playUpgrade();
        els.tracksCash.textContent = save.cash;
        renderTrackCards();
      }
    });
  });
}

function drawTrackThumb(canvas, trackDef) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  const themeBg = {
    patio: "#5c7d3c", sandbox: "#7b6540", driveway: "#3f5a33",
    garage: "#475569", deck: "#4c6e32", culdesac: "#5b6435",
    greenhouse: "#5f7d3a", poolside: "#cdbf9f", workshop: "#8a6236", hillside: "#4f7336"
  };
  const roadCol = {
    patio: "#d6ccb4", sandbox: "#d4ad76", driveway: "#52585f",
    garage: "#94a3b8", deck: "#a86f40", culdesac: "#474d54",
    greenhouse: "#b85c38", poolside: "#e2d5b8", workshop: "#d2a86c", hillside: "#b3a58f"
  };
  ctx.fillStyle = themeBg[trackDef.theme] || "#3f5a33";
  ctx.fillRect(0, 0, w, h);

  const geo = buildTrackGeometry(trackDef);
  const pad = 14;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const s of geo.samples) { minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x); minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
  const m = trackDef.roadWidth * 0.7;
  minX -= m; maxX += m; minY -= m; maxY += m;
  const fit = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
  const ox = (w - (maxX - minX) * fit) / 2 - minX * fit;
  const oy = (h - (maxY - minY) * fit) / 2 - minY * fit;
  const sx = fit, sy = fit;
  ctx.strokeStyle = roadCol[trackDef.theme] || "#ccc";
  ctx.lineWidth = 10;
  ctx.lineJoin = "round";
  ctx.beginPath();
  geo.samples.forEach((s, i) => {
    const x = ox + s.x * sx, y = oy + s.y * sy;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function showGarage() {
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  els.screenGarage.classList.remove("hidden");
  garageViewingCarId = save.selectedCar;
  renderGarage();

  const spin = (ts) => {
    renderCarPreview(els.garageCanvas, getCarById(garageViewingCarId), ts / 1000);
    garageRaf = requestAnimationFrame(spin);
  };
  garageRaf = requestAnimationFrame(spin);
}

function renderGarage() {
  els.garageCash.textContent = save.cash;
  const car = getCarById(garageViewingCarId);
  const unlocked = save.unlockedCars.includes(car.id);
  const equipped = save.selectedCar === car.id;
  const upg = save.upgrades[car.id] || { engine: 0, armor: 0, tires: 0, nitro: 0 };

  els.garageCarName.textContent = car.name.toUpperCase();
  els.garageCarRole.textContent = `${car.role} • ${car.tagline}`;
  els.garageCarPerk.classList.toggle("hidden", car.maxCharges < 2);

  // Stat bars with upgrade boosts
  const displayStats = [
    ["SPEED",    Math.min(100, car.stats.speed + (upg.engine || 0) * 4)],
    ["ACCEL",    Math.min(100, car.stats.accel + (upg.engine || 0) * 4)],
    ["HANDLING", Math.min(100, car.stats.handling + (upg.tires || 0) * 4)],
    ["ARMOR",    Math.min(100, car.stats.armor + (upg.armor || 0) * 5)],
    ["NITRO",    Math.min(100, car.stats.nitro + (upg.nitro || 0) * 4)],
  ];
  els.garageCarStats.innerHTML = displayStats.map(([label, val]) => `
    <div class="stat-row">
      <span>${label}</span>
      <div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${val}%"></div></div>
      <span>${val}</span>
    </div>
  `).join("");

  if (!unlocked) {
    els.garageCarAction.innerHTML = `
      <button id="btn-buy-car" class="btn btn-primary" ${save.cash < car.cost ? "disabled" : ""}>
        UNLOCK ${car.name.toUpperCase()} ($${car.cost})
      </button>
    `;
    document.getElementById("btn-buy-car").addEventListener("click", () => {
      if (save.cash >= car.cost) {
        save.cash -= car.cost;
        save.unlockedCars.push(car.id);
        save.selectedCar = car.id;
        persist();
        audio.playUpgrade();
        renderGarage();
      }
    });
  } else if (!equipped) {
    els.garageCarAction.innerHTML = `<button id="btn-equip-car" class="btn btn-accent">EQUIP ${car.name.toUpperCase()}</button>`;
    document.getElementById("btn-equip-car").addEventListener("click", () => {
      save.selectedCar = car.id;
      persist();
      audio.playClick();
      renderGarage();
    });
  } else {
    els.garageCarAction.innerHTML = `
      <button class="btn btn-secondary" disabled>✓ EQUIPPED</button>
      <button id="btn-garage-race" class="btn btn-primary">RACE NOW</button>
    `;
    document.getElementById("btn-garage-race").addEventListener("click", () => {
      audio.playClick();
      launchRace(currentTrackId);
    });
  }

  // Roster selector strip
  els.garageRoster.innerHTML = CARS.map((c) => {
    const isUnl = save.unlockedCars.includes(c.id);
    const isSel = c.id === garageViewingCarId;
    const isEq = c.id === save.selectedCar;
    return `
      <button class="roster-pill ${isSel ? "selected" : ""} ${isEq ? "equipped" : ""}" data-car="${c.id}">
        <div class="roster-pill-top">
          <span>${c.name}</span>
          <span class="roster-swatch" style="background:${c.primary}"></span>
        </div>
        <div class="roster-pill-sub">${isEq ? "Equipped" : isUnl ? c.role : `🔒 $${c.cost}`}</div>
      </button>
    `;
  }).join("");

  els.garageRoster.querySelectorAll("[data-car]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick();
      garageViewingCarId = btn.dataset.car;
      renderGarage();
    });
  });

  // 4 Upgrades × 5 tiers
  els.garageUpgrades.innerHTML = UPGRADE_DEFS.map((u) => {
    const lvl = upg[u.key] || 0;
    const maxed = lvl >= 5;
    const cost = maxed ? 0 : u.costs[lvl];
    const pips = Array.from({ length: 5 }, (_, i) => `<div class="upgrade-pip ${i < lvl ? "filled" : ""}"></div>`).join("");
    return `
      <div class="upgrade-card">
        <div class="upgrade-top">
          <span>${u.name}</span>
          <span>Lv ${lvl}/5</span>
        </div>
        <div class="upgrade-desc">${u.desc}</div>
        <div class="upgrade-pips">${pips}</div>
        <button class="btn btn-sm ${maxed ? "btn-ghost" : "btn-primary"}" data-upg="${u.key}" ${(!unlocked || maxed || save.cash < cost) ? "disabled" : ""}>
          ${!unlocked ? "UNLOCK CAR FIRST" : maxed ? "MAXED" : `UPGRADE $${cost}`}
        </button>
      </div>
    `;
  }).join("");

  els.garageUpgrades.querySelectorAll("[data-upg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.upg;
      const uDef = UPGRADE_DEFS.find((x) => x.key === key);
      if (!save.upgrades[car.id]) save.upgrades[car.id] = { engine: 0, armor: 0, tires: 0, nitro: 0 };
      const lvl = save.upgrades[car.id][key] || 0;
      if (lvl >= 5) return;
      const cost = uDef.costs[lvl];
      if (save.cash >= cost) {
        save.cash -= cost;
        save.upgrades[car.id][key] = lvl + 1;
        persist();
        audio.playUpgrade();
        renderGarage();
      }
    });
  });
}

function launchRace(trackId) {
  currentTrackId = trackId;
  liveRaceCash = 0;
  hideAllScreens();
  els.hud.classList.remove("hidden");
  els.hudCashVal.textContent = save.cash;
  syncAudioAndTouch();
  game.startRace(trackId, save.selectedCar, save.upgrades);
}

// Backgrounding / exiting the app mid-race: open the Pause screen so the player
// doesn't crash into a wall while away. Audio silencing is handled in audio.js.
function pauseForBackground() {
  if (game.mode === "racing" || game.mode === "countdown") {
    if (game.mode === "countdown") {
      game.mode = "racing";
      game.countdownTimer = 0;
      if (els.hudCountdown) els.hudCountdown.classList.add("hidden");
    }
    game.pause();
    syncAudioAndTouch();
    els.screenPause.classList.remove("hidden");
    // Drop any held touch inputs so the car doesn't keep steering on return.
    try { game.setTouchStick(0, 0, false); } catch {}
    for (const k of Object.keys(game.touchInput || {})) game.touchInput[k] = false;
    if (game.keys && typeof game.keys.clear === "function") game.keys.clear();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden || document.visibilityState === "hidden") pauseForBackground();
});
window.addEventListener("pagehide", pauseForBackground);
window.addEventListener("freeze", pauseForBackground);

function togglePause() {
  if (game.mode === "racing") {
    game.pause();
    syncAudioAndTouch();
    els.screenPause.classList.remove("hidden");
  } else if (game.mode === "paused") {
    els.screenPause.classList.add("hidden");
    game.resume();
    syncAudioAndTouch();
  }
}

function showResults(res) {
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  els.screenResults.classList.remove("hidden");

  // Award remaining placement cash (KO & Drift live cash already visually shown, now persist total cleanly)
  save.cash += res.payout.total;
  const prevBest = save.bestFinishes[res.track.id];
  if (!prevBest || res.place < prevBest) save.bestFinishes[res.track.id] = res.place;

  // Unlock next track automatically on Podium finish (Top 3)
  let unlockedMsg = null;
  const nextTrack = TRACKS[res.track.index + 1];
  if (res.place <= 3 && nextTrack && !save.unlockedTracks.includes(nextTrack.id)) {
    save.unlockedTracks.push(nextTrack.id);
    unlockedMsg = `🔓 NEW CIRCUIT UNLOCKED: ${nextTrack.name.toUpperCase()}!`;
  }
  persist();

  els.resultsTrophy.textContent = res.place === 1 ? "🏆" : res.place === 2 ? "🥈" : res.place === 3 ? "🥉" : "🏁";
  els.resultsTitle.innerHTML = `${ordinal(res.place)} PLACE!`;
  els.resultsSub.textContent = `${res.track.name} • ${fmtTime(res.time)}`;

  els.resultsStandings.innerHTML = res.standings.map((s) => `
    <div class="standing-row ${s.isPlayer ? "is-player" : ""}">
      <span>#${s.place} ${s.name}</span>
      <span>${s.kos > 0 ? `💥 ${s.kos} KO` : ""}</span>
    </div>
  `).join("");

  els.resultsPayout.innerHTML = `
    <div class="payout-line"><span>Placement Purse</span><span>+$${res.payout.placement}</span></div>
    <div class="payout-line"><span>Knockout Bonus</span><span>+$${res.payout.ko}</span></div>
    <div class="payout-line"><span>Drift Streak Bonus</span><span>+$${res.payout.drift}</span></div>
    <div class="payout-total"><span>TOTAL EARNED</span><span>+$${res.payout.total} (Bank: $${save.cash})</span></div>
  `;

  if (unlockedMsg) {
    els.resultsUnlockNote.textContent = unlockedMsg;
    els.resultsUnlockNote.classList.remove("hidden");
  } else {
    els.resultsUnlockNote.classList.add("hidden");
  }

  const canGoNext = nextTrack && save.unlockedTracks.includes(nextTrack.id);
  els.btnResultsNext.classList.toggle("hidden", !canGoNext);
}

// Create Game Engine
const game = new OverdriveGame(els.canvas, els.minimap, {
  onCountdown: (txt) => {
    if (!txt) els.hudCountdown.classList.add("hidden");
    else {
      els.hudCountdown.textContent = txt;
      els.hudCountdown.classList.remove("hidden");
    }
  },
  onBanner: (txt) => {
    if (!txt) els.hudBanner.classList.add("hidden");
    else {
      els.hudBanner.textContent = txt;
      els.hudBanner.classList.remove("hidden");
    }
  },
  onLiveCashDelta: (delta) => {
    liveRaceCash += delta;
    els.hudCashVal.textContent = save.cash + liveRaceCash;
  },
  onHudUpdate: (h) => {
    els.hudPosVal.innerHTML = ordinal(h.pos);
    els.hudPosTotal.textContent = `/${h.total}`;
    els.hudLapVal.innerHTML = `${h.lap}<small>/${h.totalLaps}</small>`;
    els.hudTimeVal.textContent = fmtTime(h.time);
    els.hudArmorBar.style.width = `${h.hpPct.toFixed(1)}%`;
    els.hudNitroBar.style.width = `${h.nitroPct.toFixed(1)}%`;
    els.hudDriftBadge.classList.toggle("hidden", !h.drifting);

    if (h.weapon && h.weaponCharges > 0) {
      const w = WEAPONS[h.weapon];
      els.hudWeaponBox.classList.remove("empty");
      els.hudWeaponBox.style.borderColor = w.color;
      els.hudWeaponName.textContent = w.name;
      els.hudWeaponIcon.textContent = w.icon;
      els.hudWeaponPips.innerHTML = Array.from({ length: h.weaponCharges }, () => `<span class="weapon-pip"></span>`).join("");
    } else {
      els.hudWeaponBox.classList.add("empty");
      els.hudWeaponBox.style.borderColor = "";
      els.hudWeaponName.textContent = "NO WEAPON";
      els.hudWeaponIcon.textContent = "📦";
      els.hudWeaponPips.innerHTML = "";
    }
  },
  onTogglePause: () => togglePause(),
  onRaceFinished: (res) => showResults(res),
});

// Wire UI Buttons
document.getElementById("btn-quick-race").addEventListener("click", () => { audio.playClick(); launchRace(currentTrackId); });
document.getElementById("btn-open-tracks").addEventListener("click", () => { audio.playClick(); showTrackSelect(); });
document.getElementById("btn-open-garage").addEventListener("click", () => { audio.playClick(); showGarage(); });
document.getElementById("btn-tracks-back").addEventListener("click", () => { audio.playClick(); showTitle(); });
document.getElementById("btn-garage-back").addEventListener("click", () => { audio.playClick(); showTitle(); });

document.getElementById("btn-pause-hud").addEventListener("click", () => { audio.playClick(); togglePause(); });
els.btnMuteHud.addEventListener("click", () => {
  save.soundMuted = !save.soundMuted;
  persist();
  syncAudioAndTouch();
});
if (els.btnMuteTitle) {
  els.btnMuteTitle.addEventListener("click", () => {
    save.soundMuted = !save.soundMuted;
    persist();
    syncAudioAndTouch();
    if (!save.soundMuted) audio.playClick();
  });
}

els.optSound.addEventListener("change", () => {
  save.soundMuted = !els.optSound.checked;
  persist();
  syncAudioAndTouch();
});
els.optTouch.addEventListener("change", () => {
  save.touchControls = els.optTouch.checked ? "on" : "off";
  persist();
  syncAudioAndTouch();
});
// Thumbstick steering mode toggle (Classic RC default, optional 360°)
const steerModeBtn = document.getElementById("btn-steer-mode");
const steerModeLabel = document.getElementById("steer-mode-label");
const joystickEl = document.getElementById("touch-joystick");
function syncSteerMode() {
  const mode = game.steerMode === "360" ? "360" : "rc";
  if (steerModeLabel) steerModeLabel.textContent = mode === "360" ? "STEER: 360°" : "STEER: RC";
  if (steerModeBtn) steerModeBtn.setAttribute("aria-pressed", mode === "360" ? "true" : "false");
  if (joystickEl) {
    joystickEl.classList.toggle("steer-rc", mode === "rc");
    joystickEl.classList.toggle("steer-360", mode === "360");
  }
}
if (steerModeBtn) {
  steerModeBtn.addEventListener("click", () => {
    audio.playClick();
    game.setSteerMode(game.steerMode === "360" ? "rc" : "360");
    syncSteerMode();
  });
}
syncSteerMode();

// Music toggle (persisted as overdrive_music, default ON)
const musicBtn = document.getElementById("btn-music");
const musicLabel = document.getElementById("music-label");
function syncMusicBtn() {
  const on = !!audio.musicEnabled;
  if (musicLabel) musicLabel.textContent = on ? "MUSIC: ON" : "MUSIC: OFF";
  if (musicBtn) {
    musicBtn.setAttribute("aria-pressed", on ? "true" : "false");
    musicBtn.classList.toggle("is-off", !on);
  }
}
if (musicBtn) {
  musicBtn.addEventListener("click", () => {
    audio.setMusicEnabled(!audio.musicEnabled);
    syncMusicBtn();
    audio.playClick();
  });
}
syncMusicBtn();

// Announcer toggle (persisted as overdrive_announcer, default ON)
const announcerBtn = document.getElementById("btn-announcer");
const announcerLabel = document.getElementById("announcer-label");
function syncAnnouncerBtn() {
  const on = !!audio.announcerEnabled;
  if (announcerLabel) announcerLabel.textContent = on ? "ANNOUNCER: ON" : "ANNOUNCER: OFF";
  if (announcerBtn) {
    announcerBtn.setAttribute("aria-pressed", on ? "true" : "false");
    announcerBtn.classList.toggle("is-off", !on);
  }
}
if (announcerBtn) {
  announcerBtn.addEventListener("click", () => {
    audio.setAnnouncerEnabled(!audio.announcerEnabled);
    syncAnnouncerBtn();
    audio.playClick();
  });
}
syncAnnouncerBtn();

// Mobile audio unlock: first gesture anywhere starts the appropriate theme.
(() => {
  const evs = ["pointerdown", "touchstart", "keydown"];
  const unlock = () => {
    audio.unlockMusic();
    if (audio.ctx && audio.ctx.state === "running") {
      evs.forEach((ev) => document.removeEventListener(ev, unlock, true));
    }
  };
  evs.forEach((ev) => document.addEventListener(ev, unlock, { capture: true, passive: true }));
})();

els.optAutoGas.addEventListener("change", () => {
  save.autoGas = els.optAutoGas.checked;
  persist();
  syncAudioAndTouch();
});

document.getElementById("btn-resume").addEventListener("click", () => { audio.playClick(); togglePause(); });
document.getElementById("btn-restart").addEventListener("click", () => { audio.playClick(); launchRace(currentTrackId); });
document.getElementById("btn-pause-garage").addEventListener("click", () => { audio.playClick(); showGarage(); });
document.getElementById("btn-exit-menu").addEventListener("click", () => { audio.playClick(); showTitle(); });

els.btnResultsNext.addEventListener("click", () => {
  audio.playClick();
  const cur = getTrackById(currentTrackId);
  const next = TRACKS[cur.index + 1];
  if (next) launchRace(next.id);
});
document.getElementById("btn-results-garage").addEventListener("click", () => { audio.playClick(); showGarage(); });
document.getElementById("btn-results-retry").addEventListener("click", () => { audio.playClick(); launchRace(currentTrackId); });
document.getElementById("btn-results-menu").addEventListener("click", () => { audio.playClick(); showTrackSelect(); });

// Wire multi-touch buttons cleanly with Pointer Events
document.querySelectorAll("#touch-controls [data-action]").forEach((btn) => {
  const act = btn.dataset.action;
  const down = (e) => {
    e.preventDefault();
    btn.classList.add("active");
    game.setTouchAction(act, true);
  };
  const up = (e) => {
    e.preventDefault();
    btn.classList.remove("active");
    game.setTouchAction(act, false);
  };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("pointerleave", up);
});

// Virtual thumbstick — isolated pointer tracking so it never interferes with DRIFT / NITRO / FIRE
(() => {
  const joy = document.getElementById("touch-joystick");
  const puck = document.getElementById("joystick-puck");
  if (!joy || !puck) return;
  let activeId = null;

  const radius = () => {
    const rect = joy.getBoundingClientRect();
    const puckR = puck.getBoundingClientRect().width / 2;
    return Math.max(20, rect.width / 2 - puckR + 6);
  };

  const movePuck = (e) => {
    const rect = joy.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const R = radius();
    const dist = Math.hypot(dx, dy);
    if (dist > R) {
      dx = (dx / dist) * R;
      dy = (dy / dist) * R;
    }
    puck.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    game.setTouchStick(dx / R, dy / R, true);
    joy.dataset.px = dx.toFixed(1);
    joy.dataset.py = dy.toFixed(1);
  };

  const release = (e) => {
    if (activeId === null || (e && e.pointerId !== activeId)) return;
    activeId = null;
    joy.classList.remove("active");
    puck.style.transform = "translate(0px, 0px)";
    joy.dataset.px = "0";
    joy.dataset.py = "0";
    game.setTouchStick(0, 0, false);
  };

  joy.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (activeId !== null) return; // ignore extra fingers on the stick
    activeId = e.pointerId;
    try { joy.setPointerCapture(e.pointerId); } catch (_) {}
    joy.classList.add("active");
    movePuck(e);
  });
  joy.addEventListener("pointermove", (e) => {
    if (activeId === null || e.pointerId !== activeId) return;
    e.preventDefault();
    movePuck(e);
  });
  joy.addEventListener("pointerup", release);
  joy.addEventListener("pointercancel", release);
  joy.addEventListener("lostpointercapture", release);
  // Expose for QA
  window.__joystickReset = () => release(null);
})();

// Expose clean QA inspection & automation hook
window.OVERDRIVE_DEBUG = {
  getState: () => ({
    mode: game.mode,
    steerMode: game.steerMode,
    autoGas: game.autoGas,
    stick: { ...game.touchStick },
    trackId: game.trackDef?.id,
    cash: save.cash,
    selectedCar: save.selectedCar,
    unlockedTracks: [...save.unlockedTracks],
    unlockedCars: [...save.unlockedCars],
    upgrades: save.upgrades,
    player: game.player ? {
      x: Math.round(game.player.x),
      y: Math.round(game.player.y),
      angle: game.player.angle,
      speed: Math.round(Math.hypot(game.player.vx, game.player.vy)),
      braking: !!game.player.braking,
      nitro: Number(game.player.nitro.toFixed(1)),
      drifting: game.player.drifting,
      weapon: game.player.weapon,
      weaponCharges: game.player.weaponCharges,
      lap: game.player.lap,
      hp: game.player.hp,
      z: Math.round(game.player.z),
    } : null,
    activeProjectiles: game.projectiles.length,
    activeOils: game.oils.length,
    activeMines: game.mines.length,
    activeShockwaves: game.shockwaves.length,
  }),
  launchTrack: (id) => {
    if (!save.unlockedTracks.includes(id)) save.unlockedTracks.push(id);
    launchRace(id);
    game.countdownTimer = 0.05;
  },
  skipCountdown: () => {
    if (game.mode === "countdown") game.countdownTimer = 0.01;
  },
  setStick: (x, y, active = true) => game.setTouchStick(x, y, active),
  // QA: advance the fixed 60Hz simulation deterministically (used while paused)
  stepSim: (frames = 1) => {
    const was = game.mode;
    if (was === "paused") game.mode = "racing";
    for (let i = 0; i < frames; i++) game.update(1 / 60);
    if (was === "paused") game.mode = "paused";
  },
  playerFull: () => game.player ? {
    angle: game.player.angle, x: game.player.x, y: game.player.y,
    vx: game.player.vx, vy: game.player.vy, speed: Math.hypot(game.player.vx, game.player.vy),
    fwd: game.player.vx * Math.cos(game.player.angle) + game.player.vy * Math.sin(game.player.angle),
    lat: game.player.vx * -Math.sin(game.player.angle) + game.player.vy * Math.cos(game.player.angle),
    braking: !!game.player.braking, drifting: game.player.drifting,
  } : null,
  setSteerMode: (m) => { game.setSteerMode(m); syncSteerMode(); },
  setTouchMode: (on) => {
    save.touchControls = on ? "on" : "off";
    syncAudioAndTouch();
  },
  musicDebug: () => audio.getMusicDebug(),
  announcerDebug: () => audio.getAnnouncerDebug(),
  playAnnouncer: (k, o) => audio.playAnnouncer(k, o),
  armWeapon: (wId) => {
    if (game.player) {
      game.player.weapon = wId;
      game.player.weaponCharges = game.player.def.maxCharges;
    }
  },
  fireWeapon: () => game.firePlayerWeapon(),
  finishRace: () => {
    if (game.player && game.mode === "racing") {
      game.player.lap = game.trackDef.laps + 1;
      game.player.finished = true;
      game.player.finishTime = game.raceTime;
      game._finishPlayerRace();
    }
  },
  openGarage: () => showGarage(),
  openTracks: () => showTrackSelect(),
  openTitle: () => showTitle(),
  selectGarageCar: (id) => { garageViewingCarId = id; renderGarage(); },
};

// Boot!
game.startLoop();
showTitle();
