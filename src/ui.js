// Overdrive — UI State, Save Persistence, Track Select, Garage, HUD, and Touch Controls

import { CARS, TRACKS, WEAPONS, UPGRADE_DEFS, UPGRADE_MAX_TIER, UPGRADE_TIER_COSTS, PAINTS, LIVERIES, PREMIUM_SKINS, IAP_PRODUCTS, CUPS, POINTS_TABLE, TROPHY_RANK, getCarById, getTrackById, getCupById, getPremiumSkinById, getIapProductById, trophyForPlace } from "./data.js?v=20270101a";
import { initIap, onIapChange, getIapState, isBillingAvailable, isProductOwned, getProductPrice, seedOwnedFromSave, purchaseIapProduct, restoreIapPurchases, setShopStatus } from "./iap.js?v=20270101a";
import { renderCarPreview } from "./cars.js?v=20270101a";
import { getGaragePreviewDebug } from "./cars3d.js?v=20270101a";
import { OverdriveGame, buildTrackGeometry } from "./game.js?v=20270101a";
import { audio } from "./audio.js?v=20270101a";

const SAVE_KEY = "overdrive_save_v1";

function defaultSave() {
  return {
    cash: 250,
    selectedCar: "stinger",
    unlockedCars: ["stinger"],
    unlockedTracks: ["patio", "sandbox"],
    upgrades: {},
    bestFinishes: {},
    trackTrophies: {}, // trackId -> "gold" | "silver" | "bronze" (best ever)
    cupTrophies: {},   // cupId -> "gold" | "silver" | "bronze" (best ever)
    soundMuted: false,
    touchControls: "auto", // auto | on | off
    autoGas: true,
    unlockedPaints: ["stock"],
    unlockedLiveries: ["stock"],
    carPaint: {},
    carLivery: {},
    carSkin: {},
    ownedIapProducts: [],
    appliedTransactions: [],
  };
}

function isPlainObject(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

// Merge a stored save over defaults, rejecting fields of the wrong type so a
// corrupted / hand-edited save can never crash boot, menus, or results.
function sanitizeSave(parsed) {
  const out = defaultSave();
  if (!isPlainObject(parsed)) return out;
  const merged = { ...out, ...parsed };
  const stringArray = (v, fallback) =>
    Array.isArray(v) ? v.filter((x) => typeof x === "string") : [...fallback];
  merged.unlockedTracks = stringArray(parsed.unlockedTracks ?? out.unlockedTracks, out.unlockedTracks);
  merged.unlockedCars = stringArray(parsed.unlockedCars ?? out.unlockedCars, out.unlockedCars);
  merged.unlockedPaints = stringArray(parsed.unlockedPaints ?? out.unlockedPaints, out.unlockedPaints);
  merged.unlockedLiveries = stringArray(parsed.unlockedLiveries ?? out.unlockedLiveries, out.unlockedLiveries);
  merged.ownedIapProducts = stringArray(parsed.ownedIapProducts ?? out.ownedIapProducts, out.ownedIapProducts);
  merged.appliedTransactions = stringArray(parsed.appliedTransactions ?? out.appliedTransactions, out.appliedTransactions).slice(-200);
  if (!merged.unlockedTracks.includes("patio")) merged.unlockedTracks.unshift("patio");
  if (!merged.unlockedCars.includes("stinger")) merged.unlockedCars.unshift("stinger");
  for (const k of ["bestFinishes", "trackTrophies", "cupTrophies", "upgrades", "carPaint", "carLivery", "carSkin", "carCustom"]) {
    if (k in merged || k === "carCustom") {
      if (k === "carCustom" && !(k in parsed)) continue;
      merged[k] = isPlainObject(parsed[k]) ? { ...parsed[k] } : (isPlainObject(out[k]) ? { ...out[k] } : {});
    }
  }
  const cashNum = Number(parsed.cash);
  merged.cash = Number.isFinite(cashNum) ? Math.max(0, Math.floor(cashNum)) : out.cash;
  if (typeof merged.selectedCar !== "string" || !merged.unlockedCars.includes(merged.selectedCar)) merged.selectedCar = "stinger";
  for (const k of ["soundMuted", "autoGas"]) {
    if (typeof merged[k] !== "boolean") merged[k] = out[k];
  }
  if (!["auto", "on", "off"].includes(merged.touchControls)) merged.touchControls = out.touchControls;
  return merged;
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

let save = loadSave();
// Migrate older saves: derive track trophies from previously recorded best finishes
// (never removes anything a player already earned).
function upgradeTrophy(map, key, tier) {
  if (!tier) return false;
  const cur = map[key];
  if (!cur || (TROPHY_RANK[tier] || 0) > (TROPHY_RANK[cur] || 0)) { map[key] = tier; return true; }
  return false;
}
function migrateTrophies() {
  if (!save.trackTrophies || typeof save.trackTrophies !== "object") save.trackTrophies = {};
  if (!save.cupTrophies || typeof save.cupTrophies !== "object") save.cupTrophies = {};
  if (!Array.isArray(save.unlockedCars)) save.unlockedCars = ["stinger"];
  for (const [tid, best] of Object.entries(save.bestFinishes || {})) {
    const t = trophyForPlace(Number(best));
    if (t) upgradeTrophy(save.trackTrophies, tid, t);
  }
}
migrateTrophies();
// Garage customization migration: keep legacy data, clamp old 5-tier upgrades to the new 3 tiers.
function migrateGarageCustom() {
  if (!save.upgrades || typeof save.upgrades !== "object") save.upgrades = {};
  for (const id of Object.keys(save.upgrades)) {
    const u = save.upgrades[id];
    if (!u || typeof u !== "object") { save.upgrades[id] = { engine: 0, tires: 0, nitro: 0, armor: 0 }; continue; }
    for (const k of ["engine", "tires", "nitro", "armor"]) {
      u[k] = Math.max(0, Math.min(UPGRADE_MAX_TIER, Math.floor(Number(u[k]) || 0)));
    }
  }
  if (!Array.isArray(save.unlockedPaints)) save.unlockedPaints = ["stock"];
  if (!save.unlockedPaints.includes("stock")) save.unlockedPaints.unshift("stock");
  if (!Array.isArray(save.unlockedLiveries)) save.unlockedLiveries = ["stock"];
  if (!save.unlockedLiveries.includes("stock")) save.unlockedLiveries.unshift("stock");
  if (!save.carPaint || typeof save.carPaint !== "object") save.carPaint = {};
  if (!save.carLivery || typeof save.carLivery !== "object") save.carLivery = {};
  if (!save.carSkin || typeof save.carSkin !== "object") save.carSkin = {};
  if (!Array.isArray(save.ownedIapProducts)) save.ownedIapProducts = [];
  if (!Array.isArray(save.appliedTransactions)) save.appliedTransactions = [];
}
migrateGarageCustom();

function getCarUpgrades(carId) {
  const u = save.upgrades[carId] || {};
  return { engine: u.engine || 0, tires: u.tires || 0, nitro: u.nitro || 0, armor: u.armor || 0 };
}
function isSkinOwned(skin) {
  return !!(skin && (save.ownedIapProducts.includes(skin.productId) || isProductOwned(skin.productId)));
}
function getCarCustom(carId) {
  const skId = save.carSkin && save.carSkin[carId];
  const sk = skId ? getPremiumSkinById(skId) : null;
  if (sk && isSkinOwned(sk)) {
    return { paintId: "stock", liveryId: "stock", skinId: sk.id };
  }
  const p = save.carPaint[carId];
  const l = save.carLivery[carId];
  return {
    paintId: p && save.unlockedPaints.includes(p) ? p : "stock",
    liveryId: l && save.unlockedLiveries.includes(l) ? l : "stock",
    skinId: null,
  };
}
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
  screenTournaments: document.getElementById("screen-tournaments"),
  screenTrophies: document.getElementById("screen-trophies"),
  screenShop: document.getElementById("screen-shop"),
  btnOpenShop: document.getElementById("btn-open-shop"),
  btnGarageShop: document.getElementById("btn-garage-shop"),
  btnShopBack: document.getElementById("btn-shop-back"),
  btnShopRestore: document.getElementById("btn-shop-restore"),
  shopCash: document.getElementById("shop-cash"),
  shopStatus: document.getElementById("shop-status"),
  shopFeaturedGrid: document.getElementById("shop-featured-grid"),
  shopCashGrid: document.getElementById("shop-cash-grid"),
  shopSkinsGrid: document.getElementById("shop-skins-grid"),
  tournamentsCash: document.getElementById("tournaments-cash"),
  trophySummaryBar: document.getElementById("trophy-summary-bar"),
  cupsGrid: document.getElementById("cups-grid"),
  cupTrophyGrid: document.getElementById("cup-trophy-grid"),
  trackTrophyGrid: document.getElementById("track-trophy-grid"),
  cupTrophyCount: document.getElementById("cup-trophy-count"),
  trackTrophyCount: document.getElementById("track-trophy-count"),
  trophiesTotal: document.getElementById("trophies-total"),
  hudCupBadge: document.getElementById("hud-cup-badge"),
  resultsCupBadge: document.getElementById("results-cup-badge"),
  resultsTabs: document.getElementById("results-tabs"),
  tabRaceFinish: document.getElementById("tab-race-finish"),
  tabCupStandings: document.getElementById("tab-cup-standings"),
  resultsCupStandings: document.getElementById("results-cup-standings"),
  resultsCeremony: document.getElementById("results-ceremony"),
  btnResultsQuitCup: document.getElementById("btn-results-quit-cup"),
  btnResultsRetry: document.getElementById("btn-results-retry"),
  btnResultsGarage: document.getElementById("btn-results-garage"),
  btnResultsMenu: document.getElementById("btn-results-menu"),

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
let garageTab = "cars";
// Preview of a locked paint/livery on the turntable (not yet bought)
let garagePreview = { paintId: null, liveryId: null, skinId: null };
function garageShownCustom() {
  const eq = getCarCustom(garageViewingCarId);
  if (garagePreview.skinId) {
    return { paintId: "stock", liveryId: "stock", skinId: garagePreview.skinId };
  }
  if (garagePreview.paintId || garagePreview.liveryId) {
    return {
      paintId: garagePreview.paintId || eq.paintId,
      liveryId: garagePreview.liveryId || eq.liveryId,
      skinId: null,
    };
  }
  return eq;
}
function celebratePurchase() {
  audio.playUpgrade();
  audio.playVictory();
}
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
  els.screenTournaments.classList.add("hidden");
  els.screenTrophies.classList.add("hidden");
  if (els.screenShop) els.screenShop.classList.add("hidden");
  if (garageRaf) { cancelAnimationFrame(garageRaf); garageRaf = null; }
}

function returnToPausedRace() {
  hideAllScreens();
  els.hud.classList.remove("hidden");
  els.screenPause.classList.remove("hidden");
  if (game.mode !== "paused") game.pause();
  updateHudCupBadge();
  syncAudioAndTouch();
}

function garageBack() {
  if (garageReturnTo === "pause" && (game.mode === "paused" || game.mode === "racing" || game.mode === "countdown")) {
    garageReturnTo = null;
    returnToPausedRace();
    return;
  }
  if (garageReturnTo === "cupResults" && cupState && lastCupResultsRender) {
    garageReturnTo = null;
    hideAllScreens();
    els.screenResults.classList.remove("hidden");
    return;
  }
  garageReturnTo = null;
  showTitle();
}

function showTitle() {
  cupState = null;
  garageReturnTo = null;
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
    card.insertAdjacentHTML("beforeend", trophyBadgeSVG(save.trackTrophies[tr.id], "track-trophy-badge"));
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
    renderCarPreview(els.garageCanvas, getCarById(garageViewingCarId), ts / 1000, garageShownCustom());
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

  // Stat bars: base stat + bright golden upgrade extension
  const tierOf = { SPEED: upg.engine, ACCEL: upg.engine, HANDLING: upg.tires, ARMOR: upg.armor, NITRO: upg.nitro };
  const perTier = { SPEED: 4.5, ACCEL: 5, HANDLING: 4.5, ARMOR: 6, NITRO: 5 };
  const displayStats = [
    ["SPEED", car.stats.speed],
    ["ACCEL", car.stats.accel],
    ["HANDLING", car.stats.handling],
    ["ARMOR", car.stats.armor],
    ["NITRO", car.stats.nitro],
  ];
  els.garageCarStats.innerHTML = displayStats.map(([label, base]) => {
    const t = tierOf[label] || 0;
    const bonus = Math.round(t * perTier[label] * 10) / 10;
    const total = Math.min(100, base + bonus);
    const baseW = Math.min(base, total);
    const bonusTxt = bonus % 1 === 0 ? String(bonus) : bonus.toFixed(1);
    return `
    <div class="stat-row" data-stat="${label}">
      <span>${label}</span>
      <div class="stat-bar-bg">
        <div class="stat-bar-fill" style="width:${baseW}%"></div>
        ${bonus > 0 ? `<div class="stat-bar-upgrade" style="left:${baseW}%;width:${Math.max(0, total - baseW)}%"></div>` : ""}
      </div>
      <span class="stat-val">${Math.round(total)}${bonus > 0 ? `<small class="stat-bonus">+${bonusTxt}</small>` : ""}</span>
    </div>
  `;
  }).join("");

  if (!unlocked) {
    els.garageCarAction.innerHTML = `
      <div class="car-price-badge ${save.cash < car.cost ? "cant-afford" : "can-afford"}">${save.cash < car.cost ? "🔒" : "💰"} ${car.name.toUpperCase()} · $${car.cost.toLocaleString()} COINS</div>
      <button id="btn-buy-car" class="btn btn-primary btn-buy-car ${save.cash < car.cost ? "muted" : "affordable"}" ${save.cash < car.cost ? "disabled" : ""}>
        ${save.cash < car.cost ? `BUY (${car.cost.toLocaleString()} COINS) · NEED $${(car.cost - save.cash).toLocaleString()} MORE` : `BUY (${car.cost.toLocaleString()} COINS)`}
      </button>
    `;
    document.getElementById("btn-buy-car").addEventListener("click", () => {
      if (save.cash >= car.cost) {
        save.cash -= car.cost;
        save.unlockedCars.push(car.id);
        save.selectedCar = car.id;
        persist();
        audio.playUpgrade();
        audio.playVictory();
        renderGarage();
        els.garageCarAction.classList.remove("just-bought");
        void els.garageCarAction.offsetWidth;
        els.garageCarAction.classList.add("just-bought");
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
      if (cupState && !cupState.final) {
        if (garageReturnTo === "cupResults" && lastCupResultsRender) {
          // Opened from Cup results: go back to the Cup standings, keeping the Cup alive.
          garageReturnTo = null;
          hideAllScreens();
          els.screenResults.classList.remove("hidden");
          return;
        }
        // Opened from Pause during a Cup race: restart the current Cup race.
        garageReturnTo = null;
        launchCupRace();
        return;
      }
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
        <div class="roster-pill-sub">${isEq ? "Equipped" : isUnl ? (c.cost === 0 ? "Starter · Free" : c.role) : `🔒 $${c.cost.toLocaleString()}`}</div>
      </button>
    `;
  }).join("");

  els.garageRoster.querySelectorAll("[data-car]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick();
      garageViewingCarId = btn.dataset.car;
      garagePreview = { paintId: null, liveryId: null, skinId: null };
      renderGarage();
    });
  });

  renderGarageTabs(car, unlocked, upg);
}

function setGarageTab(tab) {
  garageTab = tab;
  document.querySelectorAll(".garage-tab").forEach((b) => {
    const on = b.dataset.gtab === tab;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  for (const t of ["cars", "upgrades", "paint"]) {
    document.getElementById(`garage-tab-${t}`).classList.toggle("hidden", t !== tab);
  }
}

document.querySelectorAll(".garage-tab").forEach((b) => {
  b.addEventListener("click", () => {
    audio.playClick();
    setGarageTab(b.dataset.gtab);
    renderGarage();
  });
});

function upgradeBonusText(key, lvl) {
  if (lvl <= 0) return "Stock";
  const f = (x) => (Math.round(x * 10) / 10).toString();
  if (key === "engine") return `+${f(lvl * 4.5)}% Speed · +${f(lvl * 5)}% Accel`;
  if (key === "tires") return `+${f(lvl * 5)}% Grip · +${f(lvl * 4)}% Cornering · +${f(lvl * 10)}% Rough`;
  if (key === "nitro") return `+${f(lvl * 9)}% Recharge · +${f(lvl * 6)}% Thrust`;
  return `+${f(lvl * 12)}% Durability · +${f(lvl * 12)}% Hit Resist`;
}

function renderGarageTabs(car, unlocked, upg) {
  setGarageTab(garageTab);
  const hintU = document.getElementById("garage-locked-hint-upg");
  const hintP = document.getElementById("garage-locked-hint-paint");
  hintU.classList.toggle("hidden", unlocked);
  hintP.classList.toggle("hidden", unlocked);
  document.getElementById("garage-upgrades-label").textContent = `${car.name.toUpperCase()} · PERFORMANCE UPGRADES (3 TIERS)`;

  els.garageUpgrades.innerHTML = UPGRADE_DEFS.map((u) => {
    const lvl = upg[u.key] || 0;
    const maxed = lvl >= UPGRADE_MAX_TIER;
    const cost = maxed ? 0 : UPGRADE_TIER_COSTS[lvl];
    const pips = Array.from({ length: UPGRADE_MAX_TIER }, (_, i) => `<span class="tier-pip ${i < lvl ? "filled" : ""}">${i < lvl ? "■" : "□"}</span>`).join("");
    const afford = save.cash >= cost;
    const label = !unlocked ? "LOCKED" : maxed ? "MAXED" : `UPGRADE (${cost.toLocaleString()})`;
    return `
      <div class="upgrade-card upgrade-row" data-upg-card="${u.key}" data-level="${lvl}">
        <div class="upgrade-row-info">
          <div class="upgrade-top">
            <span>${u.icon} ${u.name}</span>
            <span class="tier-pips" aria-label="Tier ${lvl} of 3">${pips}</span>
            <span class="tier-lv">Lv ${lvl}/3</span>
          </div>
          <div class="upgrade-desc">${u.desc}</div>
          <div class="upgrade-bonus ${lvl > 0 ? "has-bonus" : ""}">${upgradeBonusText(u.key, lvl)}</div>
        </div>
        <button class="btn btn-sm ${maxed ? "btn-ghost" : "btn-primary"}" data-upg="${u.key}" ${(!unlocked || maxed || !afford) ? "disabled" : ""}>
          ${label}${unlocked && !maxed && !afford ? `<small>NEED $${(cost - save.cash).toLocaleString()}</small>` : ""}
        </button>
      </div>
    `;
  }).join("");

  els.garageUpgrades.querySelectorAll("[data-upg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!unlocked) return;
      const key = btn.dataset.upg;
      if (!save.upgrades[car.id]) save.upgrades[car.id] = { engine: 0, armor: 0, tires: 0, nitro: 0 };
      const lvl = save.upgrades[car.id][key] || 0;
      if (lvl >= UPGRADE_MAX_TIER) return;
      const cost = UPGRADE_TIER_COSTS[lvl];
      if (save.cash >= cost) {
        save.cash -= cost;
        save.upgrades[car.id][key] = lvl + 1;
        persist();
        celebratePurchase();
        renderGarage();
      }
    });
  });

  renderPaintTab(car, unlocked);
}

function renderPaintTab(car, unlocked) {
  const eq = getCarCustom(car.id);
  const shown = garageShownCustom();
  const grid = document.getElementById("garage-paint-grid");
  const row = document.getElementById("garage-livery-row");
  const action = document.getElementById("garage-paint-action");

  grid.innerHTML = PAINTS.map((p) => {
    const owned = save.unlockedPaints.includes(p.id);
    const isEq = !eq.skinId && eq.paintId === p.id;
    const isShown = !shown.skinId && shown.paintId === p.id;
    const swatch = p.color || car.primary;
    return `
      <button type="button" class="paint-swatch ${isShown ? "active" : ""} ${isEq ? "equipped" : ""} ${owned ? "" : "locked"}" data-paint="${p.id}" ${unlocked ? "" : "disabled"} title="${p.name}">
        <span class="swatch-chip finish-${p.id}" style="background:${swatch}"></span>
        <span class="swatch-name">${p.name}</span>
        <span class="swatch-badge">${isEq ? "✓ ON" : owned ? (p.cost === 0 ? "FREE" : "OWNED") : `🔒 $${p.cost.toLocaleString()}`}</span>
      </button>
    `;
  }).join("");

  row.innerHTML = LIVERIES.map((l) => {
    const owned = save.unlockedLiveries.includes(l.id);
    const isEq = !eq.skinId && eq.liveryId === l.id;
    const isShown = !shown.skinId && shown.liveryId === l.id;
    return `
      <button type="button" class="livery-btn ${isShown ? "active" : ""} ${isEq ? "equipped" : ""} ${owned ? "" : "locked"}" data-livery="${l.id}" ${unlocked ? "" : "disabled"}>
        <span class="livery-icon livery-icon-${l.id}"></span>
        <span class="livery-name">${l.short}</span>
        <span class="swatch-badge">${isEq ? "✓ ON" : owned ? (l.cost === 0 ? "FREE" : "OWNED") : `🔒 $${l.cost.toLocaleString()}`}</span>
      </button>
    `;
  }).join("");

  const skinsSection = document.getElementById("garage-skins-section");
  const skinsGrid = document.getElementById("garage-skins-grid");
  const anySkinOwned = PREMIUM_SKINS.some((s) => isSkinOwned(s));
  const showSkins = isBillingAvailable() || anySkinOwned;
  if (skinsSection && skinsGrid) {
    skinsSection.classList.toggle("hidden", !showSkins);
    if (showSkins) {
      skinsGrid.innerHTML = PREMIUM_SKINS.map((s) => {
        const owned = isSkinOwned(s);
        const isEq = eq.skinId === s.id;
        const isShown = shown.skinId === s.id;
        const price = getProductPrice(s.productId);
        return `
          <button type="button" class="paint-swatch ${isShown ? "active" : ""} ${isEq ? "equipped" : ""} ${owned ? "" : "locked"}" data-skin="${s.id}" title="${s.name}">
            <span class="swatch-chip" style="background:${s.swatchGradient}"></span>
            <span class="swatch-name">${s.short}</span>
            <span class="swatch-badge">${isEq ? "✓ ON" : owned ? "OWNED" : price}</span>
          </button>
        `;
      }).join("");
      skinsGrid.querySelectorAll("[data-skin]").forEach((btn) => {
        btn.addEventListener("click", () => onSkinTap(car, unlocked, btn.dataset.skin));
      });
    }
  }

  const pendSkin = garagePreview.skinId ? getPremiumSkinById(garagePreview.skinId) : null;
  const pendPaint = garagePreview.paintId && !save.unlockedPaints.includes(garagePreview.paintId) ? PAINTS.find((p) => p.id === garagePreview.paintId) : null;
  const pendLiv = garagePreview.liveryId && !save.unlockedLiveries.includes(garagePreview.liveryId) ? LIVERIES.find((l) => l.id === garagePreview.liveryId) : null;
  const pend = pendLiv || pendPaint;
  if (!unlocked) {
    action.innerHTML = `<div class="paint-status">Preview only. Buy ${car.name} to upgrade &amp; customize it.</div>`;
  } else if (pendSkin && !isSkinOwned(pendSkin)) {
    const price = getProductPrice(pendSkin.productId);
    action.innerHTML = `
      <div class="paint-status">Previewing Pro Skin: <b>${pendSkin.name}</b></div>
      <button type="button" id="btn-buy-pro-skin" class="btn btn-shop btn-sm">BUY &amp; EQUIP (${price})</button>
      <button type="button" id="btn-cancel-preview" class="btn btn-ghost btn-sm">CANCEL</button>
    `;
    document.getElementById("btn-buy-pro-skin").addEventListener("click", async () => {
      audio.playClick();
      const res = await handleIapPurchase(pendSkin.productId);
      if (res && res.purchased) {
        save.carSkin[car.id] = pendSkin.id;
        garagePreview = { paintId: null, liveryId: null, skinId: null };
        persist();
        renderGarage();
      }
    });
    document.getElementById("btn-cancel-preview").addEventListener("click", () => {
      audio.playClick();
      garagePreview = { paintId: null, liveryId: null, skinId: null };
      renderGarage();
    });
  } else if (pend) {
    const afford = save.cash >= pend.cost;
    action.innerHTML = `
      <div class="paint-status">Previewing <b>${pend.name}</b></div>
      <button type="button" id="btn-buy-custom" class="btn btn-primary btn-sm" data-kind="${pendLiv ? "livery" : "paint"}" data-id="${pend.id}" ${afford ? "" : "disabled"}>BUY &amp; EQUIP (${pend.cost.toLocaleString()})${afford ? "" : ` · NEED ${(pend.cost - save.cash).toLocaleString()}`}</button>
      <button type="button" id="btn-cancel-preview" class="btn btn-ghost btn-sm">CANCEL</button>
    `;
    document.getElementById("btn-buy-custom").addEventListener("click", (e) => {
      const b = e.currentTarget;
      buyCustom(car, b.dataset.kind, b.dataset.id);
    });
    document.getElementById("btn-cancel-preview").addEventListener("click", () => {
      audio.playClick();
      garagePreview = { paintId: null, liveryId: null, skinId: null };
      renderGarage();
    });
  } else if (eq.skinId) {
    const sk = getPremiumSkinById(eq.skinId);
    action.innerHTML = `<div class="paint-status">${car.name}: <b>${sk ? sk.name : eq.skinId}</b> (Pro Skin)</div>`;
  } else {
    const pn = PAINTS.find((p) => p.id === eq.paintId);
    const ln = LIVERIES.find((l) => l.id === eq.liveryId);
    action.innerHTML = `<div class="paint-status">${car.name}: <b>${pn.name}</b> · <b>${ln.name}</b></div>`;
  }

  grid.querySelectorAll("[data-paint]").forEach((btn) => {
    btn.addEventListener("click", () => onCustomTap(car, unlocked, "paint", btn.dataset.paint));
  });
  row.querySelectorAll("[data-livery]").forEach((btn) => {
    btn.addEventListener("click", () => onCustomTap(car, unlocked, "livery", btn.dataset.livery));
  });
}

function onSkinTap(car, unlocked, skinId) {
  const skin = getPremiumSkinById(skinId);
  if (!skin) return;
  if (!unlocked) {
    garagePreview = { paintId: null, liveryId: null, skinId };
    audio.playClick();
    renderGarage();
    return;
  }
  if (isSkinOwned(skin)) {
    save.carSkin[car.id] = skin.id;
    garagePreview = { paintId: null, liveryId: null, skinId: null };
    persist();
    audio.playClick();
    renderGarage();
    return;
  }
  garagePreview = { paintId: null, liveryId: null, skinId };
  audio.playClick();
  renderGarage();
}

function onCustomTap(car, unlocked, kind, id) {
  if (!unlocked) return;
  const list = kind === "paint" ? save.unlockedPaints : save.unlockedLiveries;
  const def = (kind === "paint" ? PAINTS : LIVERIES).find((x) => x.id === id);
  if (list.includes(id)) {
    delete save.carSkin[car.id];
    garagePreview.skinId = null;
    if (kind === "paint") { save.carPaint[car.id] = id; garagePreview.paintId = null; }
    else { save.carLivery[car.id] = id; garagePreview.liveryId = null; }
    persist();
    audio.playClick();
    renderGarage();
    return;
  }
  // Locked: preview on the turntable; buy & equip right away when affordable
  if (kind === "paint") garagePreview.paintId = id; else garagePreview.liveryId = id;
  if (save.cash >= def.cost) {
    buyCustom(car, kind, id);
  } else {
    audio.playClick();
    renderGarage();
  }
}

function buyCustom(car, kind, id) {
  if (!save.unlockedCars.includes(car.id)) return;
  const def = (kind === "paint" ? PAINTS : LIVERIES).find((x) => x.id === id);
  const list = kind === "paint" ? save.unlockedPaints : save.unlockedLiveries;
  if (!def) return;
  if (!list.includes(id)) {
    if (save.cash < def.cost) return;
    save.cash -= def.cost;
    list.push(id);
  }
  if (kind === "paint") { save.carPaint[car.id] = id; garagePreview.paintId = null; }
  else { save.carLivery[car.id] = id; garagePreview.liveryId = null; }
  persist();
  celebratePurchase();
  renderGarage();
}

function launchRace(trackId, opts = {}) {
  if (!opts.cup) cupState = null;
  currentTrackId = trackId;
  liveRaceCash = 0;
  hideAllScreens();
  els.hud.classList.remove("hidden");
  els.hudCashVal.textContent = save.cash;
  updateHudCupBadge();
  syncAudioAndTouch();
  const carId = cupState ? cupState.carId : save.selectedCar;
  game.startRace(trackId, carId, save.upgrades, getCarCustom(carId));
  pauseIfPortraitDuringRace();
}

function updateHudCupBadge() {
  if (!els.hudCupBadge) return;
  if (cupState) {
    const cup = getCupById(cupState.cupId);
    els.hudCupBadge.textContent = `${cup.name.toUpperCase()} · RACE ${cupState.raceIdx + 1}/${cup.tracks.length}`;
    els.hudCupBadge.classList.remove("hidden");
  } else {
    els.hudCupBadge.classList.add("hidden");
  }
}

// Backgrounding / exiting the app mid-race: open the Pause screen so the player
// doesn't crash into a wall while away. Audio silencing is handled in audio.js.
function pauseForBackground() {
  if (game.mode === "racing" || game.mode === "countdown") {
    // Keep the countdown state: resume() returns to "countdown" so 3 / 2 / 1 / GO still plays.
    game.pause();
    syncAudioAndTouch();
    els.screenPause.classList.remove("hidden");
    // Drop any held touch inputs so the car doesn't keep steering on return.
    try { game.setTouchStick(0, 0, false); } catch {}
    for (const k of Object.keys(game.touchInput || {})) game.touchInput[k] = false;
    if (game.keys && typeof game.keys.clear === "function") game.keys.clear();
    // Dropped touches never deliver pointerup; reset the stick so later touches aren't ignored.
    try { window.__joystickReset?.(); } catch {}
    try { window.__actionButtonsReset?.(); } catch {}
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden || document.visibilityState === "hidden") pauseForBackground();
});
window.addEventListener("pagehide", pauseForBackground);
window.addEventListener("freeze", pauseForBackground);
// Touch devices: a notification shade / system overlay fires blur without hiding the page.
// audio.js mutes on that blur, so pause the race too (desktop window blur is ignored).
window.addEventListener("blur", () => {
  if (isTouchDevice()) pauseForBackground();
});

// Portrait phones show a CSS rotate overlay; freeze the race so the clock and AI
// cannot keep running behind it. Resume stays manual after rotating back.
function portraitRotateOverlayActive() {
  try {
    return window.matchMedia("(orientation: portrait) and (max-width: 600px)").matches;
  } catch {
    return window.innerWidth <= 600 && window.innerHeight > window.innerWidth;
  }
}
function pauseIfPortraitDuringRace() {
  if (portraitRotateOverlayActive()) pauseForBackground();
}
window.addEventListener("resize", pauseIfPortraitDuringRace);
window.addEventListener("orientationchange", pauseIfPortraitDuringRace);
try {
  const portraitMq = window.matchMedia("(orientation: portrait) and (max-width: 600px)");
  if (portraitMq.addEventListener) portraitMq.addEventListener("change", pauseIfPortraitDuringRace);
  else if (portraitMq.addListener) portraitMq.addListener(pauseIfPortraitDuringRace);
} catch {}

// Android hardware Back (called by the native wrapper) + browser history Back.
// Returns true when the press was handled in-game, false when the app may exit/minimize.
function visible(el) { return !!el && !el.classList.contains("hidden"); }
window.__overdriveBack = () => {
  if (visible(els.screenPause)) {
    togglePause();
    return true;
  }
  if (!els.hud.classList.contains("hidden") && (game.mode === "racing" || game.mode === "countdown" || game.mode === "paused")) {
    if (game.mode !== "paused") togglePause();
    else els.screenPause.classList.remove("hidden");
    return true;
  }
  if (visible(els.screenGarage)) {
    garageBack();
    return true;
  }
  if (els.screenShop && visible(els.screenShop)) {
    shopBack();
    return true;
  }
    if (visible(els.screenTrophies)) {
    document.getElementById("btn-trophies-back").click();
    return true;
  }
  if (visible(els.screenResults)) {
    if (cupState && !els.btnResultsQuitCup.classList.contains("hidden")) els.btnResultsQuitCup.click();
    else showTrackSelect();
    return true;
  }
  if (visible(els.screenTracks) || visible(els.screenTournaments)) {
    showTitle();
    return true;
  }
  return false; // title screen
};
(() => {
  try {
    history.replaceState({ overdrive: true, depth: 0 }, "");
    history.pushState({ overdrive: true, depth: 1 }, "");
  } catch {}
  window.addEventListener("popstate", () => {
    let handled = false;
    try { handled = window.__overdriveBack(); } catch {}
    if (handled) {
      try { history.pushState({ overdrive: true, depth: 1 }, ""); } catch {}
    }
    // Title screen: nothing to handle; the history entry is already popped so the next
    // Back leaves the page (native Android wrappers minimize/exit when __overdriveBack() is false).
  });
})();

function togglePause() {
  if (game.mode === "racing" || game.mode === "countdown") {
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

  // Track trophy (Gold 1st / Silver 2nd / Bronze 3rd) — upgrades only when improved.
  const raceTrophy = trophyForPlace(res.place);
  const trackTrophyUpgraded = upgradeTrophy(save.trackTrophies, res.track.id, raceTrophy);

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
    ${raceTrophy ? `<div class="payout-line trophy-earned-line"><span>Track Trophy</span><span class="trophy-inline">${trophyBadgeSVG(raceTrophy, "mini-trophy")} ${raceTrophy.toUpperCase()}${trackTrophyUpgraded ? " · NEW BEST!" : ""}</span></div>` : ""}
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

  // Reset cup-specific UI, then layer it on if this race belonged to a Cup.
  els.resultsPayout.classList.remove("hidden");
  const card = els.screenResults.querySelector(".results-card");
  card.classList.remove("cup-mode", "ceremony-mode", "show-cup");
  els.resultsCupBadge.classList.add("hidden");
  els.resultsTabs.classList.add("hidden");
  els.resultsCupStandings.classList.add("hidden");
  els.resultsCeremony.classList.add("hidden");
  els.resultsStandings.classList.remove("hidden");
  els.btnResultsQuitCup.classList.add("hidden");
  els.btnResultsRetry.classList.remove("hidden");
  els.btnResultsMenu.classList.remove("hidden");
  els.btnResultsGarage.classList.remove("hidden");
  els.btnResultsNext.textContent = "NEXT TRACK";
  els.btnResultsMenu.textContent = "TRACKS";

  if (cupState && cupState.trackId === res.track.id && !cupState.scored) {
    applyCupRaceResult(res);
  } else if (cupState) {
    renderCupResults();
  }
}


// ==================== TROPHIES ====================
const TROPHY_COLORS = {
  gold:   { a: "#fff4b8", b: "#f5c542", c: "#b7791f", edge: "#8a5a12", ribbon: "#dc2626" },
  silver: { a: "#ffffff", b: "#d5dbe3", c: "#8b95a3", edge: "#5b6470", ribbon: "#2563eb" },
  bronze: { a: "#f8d3b0", b: "#d08a52", c: "#8c4f26", edge: "#623414", ribbon: "#16a34a" },
};
let trophySvgSeq = 0;
// Crisp miniature RC cup badge. tier = gold|silver|bronze, or null/undefined for an un-earned outline.
function trophyBadgeSVG(tier, cls = "") {
  const id = `tg${++trophySvgSeq}`;
  const label = tier ? `${tier} trophy` : "no trophy yet";
  if (!tier || !TROPHY_COLORS[tier]) {
    return `<svg class="trophy-svg trophy-empty ${cls}" viewBox="0 0 40 44" role="img" aria-label="${label}">
      <path d="M11 6h18v9a9 9 0 0 1-18 0z" fill="none" stroke="rgba(255,255,255,0.38)" stroke-width="2" stroke-dasharray="3 2"/>
      <path d="M11 9H6.5a4.5 4.5 0 0 0 5 6.5M29 9h4.5a4.5 4.5 0 0 1-5 6.5" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="1.8"/>
      <path d="M20 24v6M14 36h12M16 30h8v6h-8z" fill="none" stroke="rgba(255,255,255,0.32)" stroke-width="1.8"/>
    </svg>`;
  }
  const c = TROPHY_COLORS[tier];
  return `<svg class="trophy-svg trophy-${tier} ${cls}" viewBox="0 0 40 44" role="img" aria-label="${label}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.a}"/><stop offset="0.45" stop-color="${c.b}"/><stop offset="1" stop-color="${c.c}"/>
    </linearGradient></defs>
    <path d="M15 3.5l5 6 5-6" fill="none" stroke="${c.ribbon}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M10.5 8h19v8.5a9.5 9.5 0 0 1-19 0z" fill="url(#${id})" stroke="${c.edge}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M10.5 11H6a4.8 4.8 0 0 0 5.2 7" fill="none" stroke="${c.c}" stroke-width="2"/>
    <path d="M29.5 11H34a4.8 4.8 0 0 1-5.2 7" fill="none" stroke="${c.c}" stroke-width="2"/>
    <path d="M14 10.5v5.5" stroke="rgba(255,255,255,0.75)" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M20 12.2l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="${c.edge}" opacity="0.8"/>
    <path d="M18 25.5h4V31h-4z" fill="url(#${id})" stroke="${c.edge}" stroke-width="1"/>
    <path d="M14.5 31h11l1.5 4h-14z" fill="url(#${id})" stroke="${c.edge}" stroke-width="1.1" stroke-linejoin="round"/>
    <rect x="11.5" y="35" width="17" height="5" rx="1.4" fill="${c.c}" stroke="${c.edge}" stroke-width="1.1"/>
  </svg>`;
}

function countTrophies(map, keys) {
  const out = { gold: 0, silver: 0, bronze: 0, earned: 0 };
  for (const k of keys) {
    const t = map[k];
    if (t && out[t] !== undefined) { out[t]++; out.earned++; }
  }
  return out;
}
function medalTallyHTML(c) {
  return `<span class="tally"><span class="tally-item">${trophyBadgeSVG("gold", "mini-trophy")}${c.gold}</span>` +
    `<span class="tally-item">${trophyBadgeSVG("silver", "mini-trophy")}${c.silver}</span>` +
    `<span class="tally-item">${trophyBadgeSVG("bronze", "mini-trophy")}${c.bronze}</span></span>`;
}

// ==================== CHAMPIONSHIP TOURNAMENTS ====================
// cupState lives only for the duration of a Cup run (points are not persisted mid-cup;
// earned trophies & coins are persisted immediately).
let cupState = null;
let trophiesReturnTo = "tournaments";
let garageReturnTo = null;
let lastCupResultsRender = null;

function showTournaments() {
  cupState = null;
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  els.screenTournaments.classList.remove("hidden");
  renderTournaments();
  game.startAttract();
}

function renderTournaments() {
  els.tournamentsCash.textContent = save.cash.toLocaleString();
  const cupC = countTrophies(save.cupTrophies, CUPS.map((c) => c.id));
  const trkC = countTrophies(save.trackTrophies, TRACKS.map((t) => t.id));
  els.trophySummaryBar.innerHTML = `
    <button type="button" class="trophy-summary-btn" id="btn-summary-trophies">
      <span class="summary-title">🏆 TROPHY CASE</span>
      <span class="summary-group"><b>CUP TROPHIES</b> ${cupC.earned} / ${CUPS.length} ${medalTallyHTML(cupC)}</span>
      <span class="summary-group"><b>TRACK TROPHIES</b> ${trkC.earned} / ${TRACKS.length} ${medalTallyHTML(trkC)}</span>
      <span class="summary-open">VIEW →</span>
    </button>`;
  document.getElementById("btn-summary-trophies").addEventListener("click", () => { audio.playClick(); showTrophies("tournaments"); });

  els.cupsGrid.innerHTML = CUPS.map((cup) => {
    const tier = save.cupTrophies[cup.id];
    const tracks = cup.tracks.map((tid, i) => `<li><span class="cup-race-no">R${i + 1}</span>${getTrackById(tid).name}</li>`).join("");
    return `
      <div class="cup-card cup-${cup.id}" data-cup="${cup.id}">
        <div class="cup-card-top">
          <div class="cup-trophy-slot ${tier ? "earned" : ""}">${trophyBadgeSVG(tier, "cup-trophy")}<span class="cup-trophy-label">${tier ? tier.toUpperCase() : "NO TROPHY"}</span></div>
          <div class="cup-card-heading">
            <div class="cup-name">${cup.name}</div>
            <span class="diff-badge diff-${cup.tier.split(" ")[0].toLowerCase()}">${cup.tier}</span>
            <span class="cup-races">${cup.tracks.length} RACES</span>
          </div>
        </div>
        <ol class="cup-track-list">${tracks}</ol>
        <div class="cup-purse">
          <span class="cup-purse-title">BONUS PURSE</span>
          <span class="cup-purse-vals"><span>${trophyBadgeSVG("gold", "mini-trophy")}+$${cup.bonus[0].toLocaleString()}</span><span>${trophyBadgeSVG("silver", "mini-trophy")}+$${cup.bonus[1].toLocaleString()}</span><span>${trophyBadgeSVG("bronze", "mini-trophy")}+$${cup.bonus[2].toLocaleString()}</span></span>
        </div>
        <button class="btn btn-primary cup-race-btn" data-race-cup="${cup.id}">RACE CUP</button>
      </div>`;
  }).join("");
  els.cupsGrid.querySelectorAll("[data-race-cup]").forEach((btn) => {
    btn.addEventListener("click", () => { audio.playClick(); startCup(btn.dataset.raceCup); });
  });
}

function showTrophies(from = "tournaments") {
  trophiesReturnTo = from;
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  els.screenTrophies.classList.remove("hidden");
  renderTrophyCase();
}

function renderTrophyCase() {
  const cupC = countTrophies(save.cupTrophies, CUPS.map((c) => c.id));
  const trkC = countTrophies(save.trackTrophies, TRACKS.map((t) => t.id));
  els.trophiesTotal.innerHTML = `🏆 ${cupC.earned + trkC.earned} / ${CUPS.length + TRACKS.length} ${medalTallyHTML({ gold: cupC.gold + trkC.gold, silver: cupC.silver + trkC.silver, bronze: cupC.bronze + trkC.bronze })}`;
  els.cupTrophyCount.textContent = `(${cupC.earned} / ${CUPS.length})`;
  els.trackTrophyCount.textContent = `(${trkC.earned} / ${TRACKS.length})`;
  els.cupTrophyGrid.innerHTML = CUPS.map((cup) => {
    const t = save.cupTrophies[cup.id];
    return `<div class="trophy-tile cup-tile ${t ? "earned tier-" + t : "unearned"}" data-cup-trophy="${cup.id}">
      ${trophyBadgeSVG(t, "tile-trophy")}
      <div class="tile-name">${cup.name}</div>
      <div class="tile-sub">${cup.tracks.length} races · ${cup.tier}</div>
      <div class="tile-tier">${t ? t.toUpperCase() : "—"}</div>
    </div>`;
  }).join("");
  els.trackTrophyGrid.innerHTML = TRACKS.map((tr) => {
    const t = save.trackTrophies[tr.id];
    const best = save.bestFinishes[tr.id];
    return `<div class="trophy-tile track-tile ${t ? "earned tier-" + t : "unearned"}" data-track-trophy="${tr.id}">
      ${trophyBadgeSVG(t, "tile-trophy")}
      <div class="tile-name">${tr.index + 1}. ${tr.name}</div>
      <div class="tile-tier">${t ? t.toUpperCase() : best ? `BEST #${best}` : "—"}</div>
    </div>`;
  }).join("");
}

function startCup(cupId) {
  const cup = getCupById(cupId);
  cupState = {
    cupId: cup.id,
    raceIdx: 0,
    trackId: cup.tracks[0],
    carId: save.selectedCar,
    entrants: {},
    scored: false,
    lastRace: null,
    final: null,
  };
  launchCupRace();
}

function launchCupRace() {
  const cup = getCupById(cupState.cupId);
  cupState.trackId = cup.tracks[cupState.raceIdx];
  cupState.scored = false;
  lastCupResultsRender = null;
  launchRace(cupState.trackId, { cup: true });
}

function entrantKey(st) { return st.isPlayer ? "player" : `ai:${st.carId}`; }

function cupStandingsSorted() {
  return Object.values(cupState.entrants).sort((a, b) =>
    (b.pts - a.pts) || (a.lastPlace - b.lastPlace) || (a.isPlayer ? -1 : b.isPlayer ? 1 : 0));
}

function applyCupRaceResult(res) {
  const cup = getCupById(cupState.cupId);
  for (const st of res.standings) {
    const key = entrantKey(st);
    if (!cupState.entrants[key]) {
      cupState.entrants[key] = { key, name: st.isPlayer ? "YOU" : st.carName, carName: st.carName, isPlayer: st.isPlayer, pts: 0, lastPlace: 10, gained: 0 };
    }
    const e = cupState.entrants[key];
    e.gained = POINTS_TABLE[Math.min(st.place, POINTS_TABLE.length) - 1] || 0;
    e.pts += e.gained;
    e.lastPlace = st.place;
    e.racePlace = st.place;
  }
  cupState.scored = true;
  cupState.lastRace = { place: res.place, trackId: res.track.id };
  const isLast = cupState.raceIdx >= cup.tracks.length - 1;
  if (isLast) finalizeCup();
  renderCupResults();
}

function finalizeCup() {
  const cup = getCupById(cupState.cupId);
  const sorted = cupStandingsSorted();
  const place = sorted.findIndex((e) => e.isPlayer) + 1;
  const trophy = trophyForPlace(place);
  const bonus = place <= 3 ? cup.bonus[place - 1] : 0;
  const prev = save.cupTrophies[cup.id] || null;
  const upgraded = upgradeTrophy(save.cupTrophies, cup.id, trophy);
  save.cash += bonus;
  persist();
  cupState.final = { place, trophy, bonus, prev, upgraded, best: save.cupTrophies[cup.id] || null };
  audio.playVictory();
  audio.playAnnouncer(place === 1 ? "win" : place <= 3 ? "podium" : "finish", { priority: 3 });
}

function cupStandingsHTML() {
  const sorted = cupStandingsSorted();
  return sorted.map((e, i) => `
    <div class="standing-row cup-standing-row ${e.isPlayer ? "is-player" : ""}">
      <span class="cs-name">#${i + 1} ${e.isPlayer ? `YOU (${e.carName})` : e.name}</span>
      <span class="cs-pts"><em>+${e.gained} pts</em> <b>${e.pts} pts</b></span>
    </div>`).join("");
}

function renderCupResults() {
  if (!cupState) return;
  const cup = getCupById(cupState.cupId);
  const card = els.screenResults.querySelector(".results-card");
  const total = cup.tracks.length;
  card.classList.add("cup-mode");
  els.btnResultsRetry.classList.add("hidden");
  els.btnResultsMenu.classList.add("hidden");
  els.btnResultsQuitCup.classList.remove("hidden");
  els.resultsCupStandings.innerHTML = cupStandingsHTML();
  els.resultsCupBadge.classList.remove("hidden");

  if (cupState.final) {
    const f = cupState.final;
    card.classList.add("ceremony-mode");
    els.resultsTabs.classList.add("hidden");
    els.resultsStandings.classList.add("hidden");
    els.resultsCupStandings.classList.remove("hidden");
    els.resultsCeremony.classList.remove("hidden");
    els.resultsCupBadge.textContent = `${cup.name.toUpperCase()} · FINAL STANDINGS`;
    els.resultsTrophy.innerHTML = f.trophy ? trophyBadgeSVG(f.trophy, "ceremony-trophy") : "🏁";
    els.resultsTitle.innerHTML = f.place === 1 ? `${cup.name.toUpperCase()} CHAMPION!` : `${ordinal(f.place)} IN THE ${cup.name.toUpperCase()}!`;
    els.resultsSub.textContent = `${total} races complete`;
    const trophyLine = f.trophy
      ? `<div class="ceremony-award tier-${f.trophy}">${trophyBadgeSVG(f.trophy, "award-trophy")}<div><b>${f.trophy.toUpperCase()} CUP TROPHY</b><span>${f.upgraded ? (f.prev ? `Upgraded from ${f.prev.toUpperCase()}!` : "Added to your Trophy Case!") : `Best: ${String(f.best).toUpperCase()}`}</span></div></div>`
      : `<div class="ceremony-award no-award"><div><b>NO CUP TROPHY</b><span>Finish Top 3 in the Cup to earn one!</span></div></div>`;
    els.resultsCeremony.innerHTML = `
      <div class="ceremony-title">🏆 CUP CEREMONY</div>
      ${trophyLine}
      <div class="ceremony-bonus"><span>CHAMPIONSHIP BONUS</span><b>+$${f.bonus.toLocaleString()}</b></div>
      <div class="ceremony-bank">Bank: $${save.cash.toLocaleString()}</div>`;
    els.resultsPayout.classList.add("hidden");
    els.resultsUnlockNote.classList.add("hidden");
    els.btnResultsNext.textContent = "TROPHY CASE";
    els.btnResultsNext.classList.remove("hidden");
    els.btnResultsQuitCup.textContent = "TOURNAMENTS";
    els.btnResultsGarage.classList.add("hidden");
  } else {
    els.resultsPayout.classList.remove("hidden");
    els.resultsCupBadge.textContent = `${cup.name.toUpperCase()} · RACE ${cupState.raceIdx + 1}/${total} COMPLETE`;
    els.resultsTabs.classList.remove("hidden");
    els.btnResultsNext.textContent = "NEXT RACE →";
    els.btnResultsNext.classList.remove("hidden");
    els.btnResultsQuitCup.textContent = "QUIT CUP";
    setCupTab(cupState.tab || "race");
  }
  lastCupResultsRender = true;
}

function setCupTab(which) {
  if (!cupState) return;
  cupState.tab = which;
  const card = els.screenResults.querySelector(".results-card");
  const cup = which === "cup";
  card.classList.toggle("show-cup", cup);
  els.tabRaceFinish.classList.toggle("active", !cup);
  els.tabCupStandings.classList.toggle("active", cup);
  els.resultsStandings.classList.toggle("hidden", cup);
  els.resultsCupStandings.classList.toggle("hidden", !cup);
  // Desktop: show Race Finish and Cup Standings side by side.
  if (window.matchMedia("(min-width: 1025px) and (min-height: 521px)").matches) {
    els.resultsStandings.classList.remove("hidden");
    els.resultsCupStandings.classList.remove("hidden");
  }
}

function quitCup() {
  cupState = null;
  lastCupResultsRender = null;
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
document.getElementById("btn-open-garage").addEventListener("click", () => { audio.playClick(); garageReturnTo = "title"; showGarage(); });
document.getElementById("btn-open-tournaments").addEventListener("click", () => { audio.playClick(); showTournaments(); });

let shopReturnTo = "title";

function syncShopVisibility() {
  const avail = isBillingAvailable();
  if (els.btnOpenShop) els.btnOpenShop.classList.toggle("hidden", !avail);
  if (els.btnGarageShop) els.btnGarageShop.classList.toggle("hidden", !avail);
  if (els.screenGarage && !els.screenGarage.classList.contains("hidden") && garageTab === "paint") {
    renderGarage();
  }
  if (els.screenShop && !els.screenShop.classList.contains("hidden")) {
    if (!avail) shopBack();
    else renderShop();
  }
}

function applyIapEntitlements(ownedList) {
  if (!Array.isArray(ownedList) || ownedList.length === 0) return false;
  let changed = false;
  for (const id of ownedList) {
    if (typeof id === "string" && id && !save.ownedIapProducts.includes(id)) {
      save.ownedIapProducts.push(id);
      changed = true;
    }
  }
  if (save.ownedIapProducts.includes("unlock_all_pack")) {
    for (const c of CARS) {
      if (!save.unlockedCars.includes(c.id)) {
        save.unlockedCars.push(c.id);
        changed = true;
      }
    }
    for (const t of TRACKS) {
      if (!save.unlockedTracks.includes(t.id)) {
        save.unlockedTracks.push(t.id);
        changed = true;
      }
    }
  }
  if (changed) {
    persist();
    refreshVisibleCashAndScreens();
  }
  return changed;
}

function grantCashPack(productId, transactionId) {
  const prod = getIapProductById(productId);
  if (!prod || !prod.cashAmount) return false;
  const txKey = transactionId ? String(transactionId) : "";
  if (txKey && save.appliedTransactions.includes(txKey)) return false;
  save.cash += prod.cashAmount;
  if (txKey) {
    save.appliedTransactions.push(txKey);
    if (save.appliedTransactions.length > 200) {
      save.appliedTransactions = save.appliedTransactions.slice(-200);
    }
  }
  persist();
  celebratePurchase();
  refreshVisibleCashAndScreens();
  return true;
}

function refreshVisibleCashAndScreens() {
  if (els.titleCash) els.titleCash.textContent = `${save.cash}`;
  if (els.titleTracks) els.titleTracks.textContent = `${save.unlockedTracks.length} / ${TRACKS.length}`;
  if (els.tracksCash) els.tracksCash.textContent = save.cash;
  if (els.garageCash) els.garageCash.textContent = save.cash;
  if (els.shopCash) els.shopCash.textContent = save.cash;
  if (els.hudCashVal) els.hudCashVal.textContent = save.cash;
  if (!els.screenTracks.classList.contains("hidden")) renderTrackCards();
  if (!els.screenGarage.classList.contains("hidden")) renderGarage();
  if (els.screenShop && !els.screenShop.classList.contains("hidden")) renderShop();
}

async function handleIapPurchase(productId) {
  const res = await purchaseIapProduct(productId);
  if (res && res.purchased) {
    const prod = getIapProductById(productId);
    if (prod && prod.kind === "consumable") {
      grantCashPack(productId, res.transactionId);
    } else {
      applyIapEntitlements([productId]);
      celebratePurchase();
    }
    if (els.screenShop && !els.screenShop.classList.contains("hidden")) renderShop();
  }
  return res;
}

function showShop(from = "title") {
  if (!isBillingAvailable()) return;
  shopReturnTo = from;
  hideAllScreens();
  els.hud.classList.add("hidden");
  els.touchControls.classList.add("hidden");
  document.body.classList.remove("touch-active");
  setShopStatus("", "");
  els.screenShop.classList.remove("hidden");
  renderShop();
}

function shopBack() {
  if (shopReturnTo === "garage") {
    showGarage();
  } else {
    showTitle();
  }
}

function renderShop() {
  if (!els.screenShop) return;
  const st = getIapState();
  if (els.shopCash) els.shopCash.textContent = save.cash.toLocaleString();
  if (els.shopStatus) {
    if (st.statusText) {
      els.shopStatus.textContent = st.statusText;
      els.shopStatus.className = "shop-status " + (st.statusKind || "info");
    } else {
      els.shopStatus.className = "shop-status hidden";
    }
  }
  if (els.btnShopRestore) els.btnShopRestore.disabled = st.busy;

  const featured = IAP_PRODUCTS.filter((p) => p.category === "featured");
  const cashPacks = IAP_PRODUCTS.filter((p) => p.category === "cash");
  const skins = IAP_PRODUCTS.filter((p) => p.category === "skin");

  const renderCard = (p, extraClass = "") => {
    const owned = p.kind === "non_consumable" && (save.ownedIapProducts.includes(p.id) || isProductOwned(p.id));
    const price = getProductPrice(p.id);
    const skin = p.skinId ? getPremiumSkinById(p.skinId) : null;
    const badgeText = owned ? "OWNED" : p.badge;
    return `
      <div class="shop-card ${extraClass} ${owned ? "owned" : ""}">
        <div>
          <div class="shop-card-top">
            <span class="shop-card-icon">${p.icon}</span>
            ${badgeText ? `<span class="shop-badge">${badgeText}</span>` : ""}
          </div>
          ${skin ? `<div class="shop-skin-swatch" style="background:${skin.swatchGradient}"></div>` : ""}
          <div class="shop-card-title">${p.title}</div>
          <div class="shop-card-sub">${p.subtitle}</div>
        </div>
        ${owned
          ? (skin
              ? `<button type="button" class="btn shop-buy-btn owned-btn" data-shop-equip="${skin.id}">✓ OWNED · EQUIP</button>`
              : `<button type="button" class="btn shop-buy-btn owned-btn" disabled>✓ OWNED</button>`)
          : `<button type="button" class="btn btn-primary shop-buy-btn" data-shop-buy="${p.id}" ${st.busy ? "disabled" : ""}>${price}</button>`}
      </div>
    `;
  };

  if (els.shopFeaturedGrid) els.shopFeaturedGrid.innerHTML = featured.map((p) => renderCard(p, "featured-card")).join("");
  if (els.shopCashGrid) els.shopCashGrid.innerHTML = cashPacks.map((p) => renderCard(p)).join("");
  if (els.shopSkinsGrid) els.shopSkinsGrid.innerHTML = skins.map((p) => renderCard(p)).join("");

  els.screenShop.querySelectorAll("[data-shop-buy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick();
      handleIapPurchase(btn.dataset.shopBuy);
    });
  });
  els.screenShop.querySelectorAll("[data-shop-equip]").forEach((btn) => {
    btn.addEventListener("click", () => {
      audio.playClick();
      const skinId = btn.dataset.shopEquip;
      const carId = save.selectedCar;
      save.carSkin[carId] = skinId;
      persist();
      garageViewingCarId = carId;
      garageTab = "paint";
      showGarage();
    });
  });
}

if (els.btnOpenShop) {
  els.btnOpenShop.addEventListener("click", () => { audio.playClick(); showShop("title"); });
}
if (els.btnGarageShop) {
  els.btnGarageShop.addEventListener("click", () => { audio.playClick(); showShop("garage"); });
}
if (els.btnShopBack) {
  els.btnShopBack.addEventListener("click", () => { audio.playClick(); shopBack(); });
}
if (els.btnShopRestore) {
  els.btnShopRestore.addEventListener("click", async () => {
    audio.playClick();
    const res = await restoreIapPurchases();
    if (res && Array.isArray(res.ownedProducts)) {
      applyIapEntitlements(res.ownedProducts);
    }
    renderShop();
  });
}

seedOwnedFromSave(save.ownedIapProducts);
onIapChange((st) => {
  if (st.ownedProducts && st.ownedProducts.length > 0) {
    applyIapEntitlements(st.ownedProducts);
  }
  syncShopVisibility();
});
window.addEventListener("crucible-iap-consumable", (e) => {
  const d = e.detail;
  if (d && d.productId) {
    grantCashPack(d.productId, d.transactionId);
  }
});
initIap();
syncShopVisibility();

document.getElementById("btn-tournaments-back").addEventListener("click", () => { audio.playClick(); showTitle(); });
document.getElementById("btn-tournaments-trophies").addEventListener("click", () => { audio.playClick(); showTrophies("tournaments"); });
document.getElementById("btn-tracks-trophies").addEventListener("click", () => { audio.playClick(); showTrophies("tracks"); });
document.getElementById("btn-trophies-back").addEventListener("click", () => {
  audio.playClick();
  if (trophiesReturnTo === "tracks") showTrackSelect();
  else if (trophiesReturnTo === "ceremony") showTournaments();
  else showTournaments();
});
els.tabRaceFinish.addEventListener("click", () => { audio.playClick(); setCupTab("race"); });
els.tabCupStandings.addEventListener("click", () => { audio.playClick(); setCupTab("cup"); });
els.btnResultsQuitCup.addEventListener("click", () => {
  audio.playClick();
  const wasFinal = !!(cupState && cupState.final);
  quitCup();
  showTournaments();
});
document.getElementById("btn-tracks-back").addEventListener("click", () => { audio.playClick(); showTitle(); });
document.getElementById("btn-garage-back").addEventListener("click", () => {
  audio.playClick();
  garageBack();
});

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
  const evs = ["pointerdown", "touchstart", "touchend", "keydown"];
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
document.getElementById("btn-restart").addEventListener("click", () => {
  audio.playClick();
  // Restarting mid-Cup replays the current Cup race instead of silently abandoning the Cup.
  if (cupState && !cupState.final) launchCupRace();
  else launchRace(currentTrackId);
});
document.getElementById("btn-pause-garage").addEventListener("click", () => { audio.playClick(); garageReturnTo = "pause"; showGarage(); });
document.getElementById("btn-exit-menu").addEventListener("click", () => { audio.playClick(); quitCup(); showTitle(); });

els.btnResultsNext.addEventListener("click", () => {
  audio.playClick();
  if (cupState) {
    if (cupState.final) { quitCup(); showTrophies("ceremony"); return; }
    cupState.raceIdx += 1;
    cupState.tab = "race";
    launchCupRace();
    return;
  }
  const cur = getTrackById(currentTrackId);
  const next = TRACKS[cur.index + 1];
  if (next) launchRace(next.id);
});
document.getElementById("btn-results-garage").addEventListener("click", () => {
  audio.playClick();
  garageReturnTo = (cupState && !cupState.final) ? "cupResults" : null;
  showGarage();
});
document.getElementById("btn-results-retry").addEventListener("click", () => {
  audio.playClick();
  if (cupState && !cupState.final) launchCupRace();
  else launchRace(currentTrackId);
});
document.getElementById("btn-results-menu").addEventListener("click", () => { audio.playClick(); quitCup(); showTrackSelect(); });

// Wire multi-touch buttons cleanly with Pointer Events
const actionButtonReleases = [];
document.querySelectorAll("#touch-controls [data-action]").forEach((btn) => {
  const act = btn.dataset.action;
  let activeId = null;
  const down = (e) => {
    e.preventDefault();
    if (activeId !== null) return;
    activeId = e.pointerId;
    // Capture so sliding a finger slightly off the button keeps it held until lift-off.
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    btn.classList.add("active");
    game.setTouchAction(act, true);
  };
  const up = (e) => {
    if (e) {
      e.preventDefault();
      if (activeId === null || e.pointerId !== activeId) return;
      try { if (btn.hasPointerCapture?.(e.pointerId)) btn.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    activeId = null;
    btn.classList.remove("active");
    game.setTouchAction(act, false);
  };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("lostpointercapture", up);
  actionButtonReleases.push(() => up(null));
});
window.__actionButtonsReset = () => actionButtonReleases.forEach((fn) => fn());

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
      checkpointStage: game.player.checkpointStage,
      nearestIdx: game.player.nearestIdx,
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
  isMuted: () => !!audio.muted,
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
  setGarageTab: (t) => { setGarageTab(t); renderGarage(); },
  garagePreviewDebug: () => getGaragePreviewDebug(),
  playerPhys: () => game.player ? JSON.parse(JSON.stringify(game.player.phys)) : null,
  playerCustom: () => {
    const mesh = game.renderer3d && game.player ? game.renderer3d.carMeshes.get(game.player.id) : null;
    if (!mesh) return null;
    const m = mesh.userData.paintMats && mesh.userData.paintMats[0];
    return { custom: mesh.userData.custom, color: m ? "#" + m.color.getHexString() : null, metalness: m ? m.metalness : null,
      liveryMode: m && m.userData.liveryUniforms ? m.userData.liveryUniforms.uLiveryMode.value : null };
  },
  aiPhys: () => game.cars.filter((c) => !c.isPlayer).map((c) => ({ id: c.def.id, maxSpeed: c.phys.maxSpeed, maxHp: c.phys.maxHp })),
  renderStats: () => game.getRenderStats ? game.getRenderStats() : null,
  openTracks: () => showTrackSelect(),
  openTitle: () => showTitle(),
  openTournaments: () => showTournaments(),
  openTrophies: () => showTrophies("tournaments"),
  startCup: (id) => startCup(id),
  getSave: () => JSON.parse(JSON.stringify(save)),
  getCupState: () => cupState ? JSON.parse(JSON.stringify({ ...cupState, standings: cupStandingsSorted() })) : null,
  selectGarageCar: (id) => { garageViewingCarId = id; renderGarage(); },
};

// Boot!
game.startLoop();
syncAudioAndTouch();
showTitle();
