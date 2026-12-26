// Overdrive 3D — Procedural Sunlit PBR-Style Textures (Albedo + Bump)
import * as THREE from "../lib/three.module.min.js?v=20261226d";

const cache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finishTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// 1. Lush Sunlit Backyard Grass (Patio, Driveway, Deck, Cul-de-Sac)
export function getGrassTexture(repX = 14, repY = 11) {
  const key = `grass_${repX}_${repY}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const rand = seededRand(101);

  ctx.fillStyle = "#527d32";
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit patches
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512, y = rand() * 512, r = 28 + rand() * 68;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rand() > 0.45;
    g.addColorStop(0, warm ? "rgba(128,175,62,0.34)" : "rgba(48,84,26,0.30)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp grass blades
  for (let i = 0; i < 5200; i++) {
    const x = rand() * 512, y = rand() * 512;
    const len = 5 + rand() * 9;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.1;
    const pick = rand();
    ctx.strokeStyle = pick < 0.35 ? "#6ea23c" : pick < 0.7 ? "#456f28" : pick < 0.9 ? "#88b849" : "#7c6c46";
    ctx.lineWidth = 1 + rand() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const bump = makeCanvas(256, 256);
  const bctx = bump.getContext("2d");
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 90 + Math.floor(rand() * 130);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * 256, rand() * 256, 2, 4);
  }

  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 2. Concrete Patio Pavers (Track 1 Patio Hairpin)
export function getPatioConcreteTexture(repX = 1, repY = 1) {
  const key = `patio_${repX}_${repY}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(202);

  ctx.fillStyle = "#cbbca4";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#b0b0b0";
  bctx.fillRect(0, 0, 512, 512);

  // Subtle paver variation (4x4 slabs)
  const tile = 128;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const shade = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${205 + shade},${190 + shade},${166 + shade})`;
      ctx.fillRect(gx * tile + 3, gy * tile + 3, tile - 6, tile - 6);
    }
  }

  // Fine aggregate speckles
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512, y = rand() * 512;
    const sz = 1 + rand() * 2.2;
    const bright = rand() > 0.5;
    ctx.fillStyle = bright ? "rgba(255,248,236,0.22)" : "rgba(90,78,62,0.18)";
    ctx.fillRect(x, y, sz, sz);
    const bv = bright ? 200 : 120;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Grout lines
  ctx.strokeStyle = "rgba(92,82,66,0.58)";
  ctx.lineWidth = 4;
  bctx.strokeStyle = "#303030";
  bctx.lineWidth = 5;
  for (let i = 0; i <= 4; i++) {
    const p = i * tile;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(p, 0); bctx.lineTo(p, 512); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, p); bctx.lineTo(512, p); bctx.stroke();
  }

  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 3. Backyard Dirt & Sand (Track 2 Sandbox Scramble)
export function getDirtSandTexture(repX = 1, repY = 1, dark = false) {
  const key = `dirt_${repX}_${repY}_${dark}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(dark ? 309 : 303);

  ctx.fillStyle = dark ? "#9c7b50" : "#c69e6b";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, 512, 512);

  // Soft soil patches
  for (let i = 0; i < 60; i++) {
    const x = rand() * 512, y = rand() * 512, r = 20 + rand() * 65;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? "rgba(225,190,136,0.30)" : "rgba(110,78,42,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Sand grains & tiny pebbles
  for (let i = 0; i < 7500; i++) {
    const x = rand() * 512, y = rand() * 512;
    const r = 0.8 + rand() * 2.2;
    const pick = rand();
    ctx.fillStyle = pick < 0.4 ? "rgba(244,224,185,0.42)" : pick < 0.8 ? "rgba(112,80,45,0.34)" : "rgba(85,68,52,0.55)";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    const bv = pick < 0.4 ? 215 : 90;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, r * 1.4, r * 1.4);
  }

  // Faint tire ruts along UV-Y
  ctx.strokeStyle = "rgba(105,74,38,0.16)";
  ctx.lineWidth = 10;
  for (const rx of [150, 210, 310, 370]) {
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.bezierCurveTo(rx + 12, 170, rx - 12, 340, rx, 512);
    ctx.stroke();
  }

  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 4. Suburban Asphalt (Track 3 Driveway Derby & Track 6 Cul-de-Sac)
export function getAsphaltTexture(repX = 1, repY = 1, warm = false) {
  const key = `asphalt_${repX}_${repY}_${warm}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(warm ? 406 : 404);

  ctx.fillStyle = warm ? "#585654" : "#4b5056";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 512, 512);

  // Weathered aggregate
  for (let i = 0; i < 9500; i++) {
    const x = rand() * 512, y = rand() * 512;
    const sz = 1 + rand() * 2.1;
    const pick = rand();
    ctx.fillStyle = pick < 0.45 ? "rgba(210,214,220,0.22)" : pick < 0.85 ? "rgba(25,28,32,0.34)" : "rgba(160,152,140,0.24)";
    ctx.fillRect(x, y, sz, sz);
    const bv = pick < 0.45 ? 210 : 75;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Subtle weathered tar cracks
  ctx.strokeStyle = "rgba(28,30,34,0.45)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    let x = rand() * 512, y = rand() * 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rand() - 0.5) * 45;
      y += (rand() - 0.5) * 45;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 5. Garage Shop Concrete with Iridescent Rainbow Oil Sheen (Track 4 Garage Gauntlet)
export function getGarageConcreteTexture(repX = 1, repY = 1) {
  const key = `garage_${repX}_${repY}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(505);

  ctx.fillStyle = "#8a9199";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#989898";
  bctx.fillRect(0, 0, 512, 512);

  // Troweled concrete mottle
  for (let i = 0; i < 55; i++) {
    const x = rand() * 512, y = rand() * 512, r = 30 + rand() * 80;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.5 ? "rgba(210,218,226,0.22)" : "rgba(65,72,82,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Iridescent rainbow oil-sheen slicks (signature Garage Gauntlet visual!)
  const sheenSpots = [
    { x: 180, y: 160, r: 105 },
    { x: 350, y: 360, r: 115 },
  ];
  for (const sp of sheenSpots) {
    const g = ctx.createRadialGradient(sp.x, sp.y, 10, sp.x, sp.y, sp.r);
    g.addColorStop(0.0, "rgba(236,72,153,0.34)");
    g.addColorStop(0.26, "rgba(56,189,248,0.32)");
    g.addColorStop(0.50, "rgba(74,222,128,0.28)");
    g.addColorStop(0.74, "rgba(250,204,21,0.24)");
    g.addColorStop(1.0, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
  }

  // Fine concrete speckles
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 512, y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.14)" : "rgba(30,36,44,0.16)";
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Expansion joint
  ctx.strokeStyle = "rgba(45,50,58,0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 256); ctx.lineTo(512, 256); ctx.stroke();
  bctx.strokeStyle = "#282828";
  bctx.lineWidth = 4;
  bctx.beginPath(); bctx.moveTo(0, 256); bctx.lineTo(512, 256); bctx.stroke();

  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 6. Warm Cedar Deck Planks (Track 5 Deck & Drain)
export function getCedarDeckTexture(repX = 1, repY = 1) {
  const key = `cedar_${repX}_${repY}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(606);

  const plankH = 64;
  for (let p = 0; p < 8; p++) {
    const y0 = p * plankH;
    const tone = Math.floor((rand() - 0.5) * 24);
    ctx.fillStyle = `rgb(${168 + tone},${114 + Math.floor(tone * 0.7)},${68 + Math.floor(tone * 0.4)})`;
    ctx.fillRect(0, y0, 512, plankH - 3);
    bctx.fillStyle = "#b8b8b8";
    bctx.fillRect(0, y0, 512, plankH - 3);

    // Woodgrain streaks
    for (let s = 0; s < 48; s++) {
      const sy = y0 + 3 + rand() * (plankH - 9);
      ctx.strokeStyle = rand() > 0.45 ? "rgba(92,52,24,0.22)" : "rgba(230,185,130,0.18)";
      ctx.lineWidth = 1 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(170, sy + (rand() - 0.5) * 5, 340, sy + (rand() - 0.5) * 5, 512, sy);
      ctx.stroke();
    }

    // Plank gap seam
    ctx.fillStyle = "#3a2210";
    ctx.fillRect(0, y0 + plankH - 3, 512, 3);
    bctx.fillStyle = "#181818";
    bctx.fillRect(0, y0 + plankH - 3, 512, 4);

    // Nail heads
    ctx.fillStyle = "rgba(55,45,38,0.65)";
    for (const nx of [24, 256, 488]) {
      ctx.beginPath(); ctx.arc(nx, y0 + 14, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(nx, y0 + plankH - 16, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 7. Weathered Plywood Ramp Surface
export function getPlywoodTexture() {
  if (cache.has("plywood")) return cache.get("plywood");
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  const rand = seededRand(707);

  ctx.fillStyle = "#c2945b";
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal planks & grain
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    const d = Math.floor((rand() - 0.5) * 18);
    ctx.fillStyle = `rgb(${194 + d},${148 + Math.floor(d * 0.8)},${91 + Math.floor(d * 0.6)})`;
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = "rgba(68,42,18,0.55)";
    ctx.fillRect(0, y + 30, 256, 2);
  }
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = rand() > 0.5 ? "rgba(92,58,25,0.18)" : "rgba(240,210,165,0.18)";
    ctx.lineWidth = 1 + rand() * 1.5;
    const y = rand() * 256;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + (rand() - 0.5) * 6); ctx.stroke();
  }

  const tex = finishTex(c, 1, 1, true);
  cache.set("plywood", tex);
  return tex;
}

// 8. Yellow/Black Hazard Stripe Texture (Speed bumps & Ramp side struts)
export function getHazardStripeTexture(repX = 3, repY = 1) {
  const key = `hazard_${repX}_${repY}`;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(256, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#f5b800";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#1c1f24";
  for (let x = -128; x < 384; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 76, 128);
    ctx.lineTo(x + 44, 128);
    ctx.closePath();
    ctx.fill();
  }
  const tex = finishTex(c, repX, repY, true);
  cache.set(key, tex);
  return tex;
}

// 9. Checkered Chalk Finish Line
export function getCheckeredChalkTexture() {
  if (cache.has("checker")) return cache.get("checker");
  const c = makeCanvas(256, 128);
  const ctx = c.getContext("2d");
  const rand = seededRand(808);
  ctx.clearRect(0, 0, 256, 128);

  const cols = 3, rows = 12;
  const cw = 256 / cols, ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      if ((r + col) % 2 === 0) {
        ctx.fillStyle = "rgba(252,250,244,0.88)";
        ctx.fillRect(col * cw + 1, r * ch + 1, cw - 2, ch - 2);
      } else {
        ctx.fillStyle = "rgba(24,26,30,0.68)";
        ctx.fillRect(col * cw + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
  }
  // Chalk grain scuffing
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.16)";
    ctx.fillRect(rand() * 256, rand() * 128, 2, 2);
  }
  const tex = finishTex(c, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set("checker", tex);
  return tex;
}

// 10. Carbon Fiber Weave (Apex Drift Coupe)
export function getCarbonFiberTexture() {
  if (cache.has("carbon")) return cache.get("carbon");
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#14181f";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? "#262d38" : "#0e1116";
      ctx.fillRect(x, y, 6, 4);
      ctx.fillStyle = alt ? "#323b49" : "#1a2029";
      ctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  const tex = finishTex(c, 6, 6, true);
  cache.set("carbon", tex);
  return tex;
}

// 11. Sunlit Garage Turntable Concrete (with subtle dappled leaf shadows like cars_roster_sheet.png)
export function getTurntableConcreteTexture() {
  if (cache.has("turntable")) return cache.get("turntable");
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const rand = seededRand(909);

  ctx.fillStyle = "#d4c3ab";
  ctx.fillRect(0, 0, 512, 512);

  // Fine sunlit sand/concrete texture
  for (let i = 0; i < 8000; i++) {
    const x = rand() * 512, y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,248,232,0.3)" : "rgba(110,92,70,0.22)";
    ctx.fillRect(x, y, 1.5 + rand() * 1.5, 1.5 + rand() * 1.5);
  }

  // Soft dappled leaf shadows around the outer rim (matches cars_roster_sheet.png!)
  for (let i = 0; i < 24; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 165 + rand() * 95;
    const x = 256 + Math.cos(ang) * dist;
    const y = 256 + Math.sin(ang) * dist;
    const g = ctx.createRadialGradient(x, y, 4, x, y, 32 + rand() * 28);
    g.addColorStop(0, "rgba(62,54,44,0.28)");
    g.addColorStop(1, "rgba(62,54,44,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 60, 0, Math.PI * 2); ctx.fill();
  }

  const tex = finishTex(c, 1, 1, true);
  cache.set("turntable", tex);
  return tex;
}

// 12. Warm Terracotta Brick Pavers (Track 7 Greenhouse Switchback)
export function getTerracottaBrickTexture(repX = 1, repY = 1) {
  const key = "terracotta_" + repX + "_" + repY;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(1201);
  ctx.fillStyle = "#7a3b24";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#404040";
  bctx.fillRect(0, 0, 512, 512);
  const bw = 64, bh = 32;
  for (let row = 0; row < 16; row++) {
    const off = (row % 2) * bw * 0.5;
    for (let col = -1; col < 9; col++) {
      const x = col * bw + off, y = row * bh;
      const t = Math.floor((rand() - 0.5) * 36);
      ctx.fillStyle = "rgb(" + (184 + t) + "," + (92 + Math.floor(t * 0.6)) + "," + (58 + Math.floor(t * 0.4)) + ")";
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      const bv = 170 + Math.floor(rand() * 50);
      bctx.fillStyle = "rgb(" + bv + "," + bv + "," + bv + ")";
      bctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
    }
  }
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,220,180,0.14)" : "rgba(70,30,18,0.16)";
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 13. Sunlit Travertine Pool Deck (Track 8 Poolside Chicane)
export function getTravertineTexture(repX = 1, repY = 1) {
  const key = "travertine_" + repX + "_" + repY;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(1301);
  ctx.fillStyle = "#b9a98c";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#707070";
  bctx.fillRect(0, 0, 512, 512);
  const tile = 128;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const t = Math.floor((rand() - 0.5) * 16);
      ctx.fillStyle = "rgb(" + (226 + t) + "," + (212 + t) + "," + (184 + t) + ")";
      ctx.fillRect(gx * tile + 3, gy * tile + 3, tile - 6, tile - 6);
      bctx.fillStyle = "#c8c8c8";
      bctx.fillRect(gx * tile + 3, gy * tile + 3, tile - 6, tile - 6);
    }
  }
  // Travertine pits & veins
  for (let i = 0; i < 900; i++) {
    const x = rand() * 512, y = rand() * 512;
    ctx.fillStyle = "rgba(150,128,96," + (0.12 + rand() * 0.22).toFixed(2) + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + rand() * 7, 1 + rand() * 2.5, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = "#8a8a8a";
    bctx.fillRect(x, y, 3, 2);
  }
  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 14. Warm Workbench Woodgrain Planks (Track 9 Workshop Overpass)
export function getWorkbenchTexture(repX = 1, repY = 1) {
  const key = "workbench_" + repX + "_" + repY;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(1401);
  const plankH = 85;
  for (let p = 0; p < 7; p++) {
    const y0 = p * plankH;
    const t = Math.floor((rand() - 0.5) * 22);
    ctx.fillStyle = "rgb(" + (206 + t) + "," + (160 + t) + "," + (104 + Math.floor(t * 0.6)) + ")";
    ctx.fillRect(0, y0, 512, plankH - 3);
    bctx.fillStyle = "#c0c0c0";
    bctx.fillRect(0, y0, 512, plankH - 3);
    for (let sIdx = 0; sIdx < 60; sIdx++) {
      const sy = y0 + 3 + rand() * (plankH - 9);
      ctx.strokeStyle = rand() > 0.5 ? "rgba(120,76,36,0.22)" : "rgba(244,214,160,0.2)";
      ctx.lineWidth = 1 + rand() * 1.6;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(170, sy + (rand() - 0.5) * 6, 340, sy + (rand() - 0.5) * 6, 512, sy);
      ctx.stroke();
    }
    // Knots
    for (let k = 0; k < 2; k++) {
      const kx = rand() * 512, ky = y0 + 12 + rand() * (plankH - 26);
      ctx.strokeStyle = "rgba(96,58,26,0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(kx, ky, 9, 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(kx, ky, 4, 2, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = "#5a3a1e";
    ctx.fillRect(0, y0 + plankH - 3, 512, 3);
    bctx.fillStyle = "#202020";
    bctx.fillRect(0, y0 + plankH - 3, 512, 4);
  }
  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}

// 15. Packed Hillside Gravel & Flagstone Path (Track 10 Hillside Grand Prix)
export function getHillsidePathTexture(repX = 1, repY = 1) {
  const key = "hillside_" + repX + "_" + repY;
  if (cache.has(key)) return cache.get(key);
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");
  const bump = makeCanvas(512, 512);
  const bctx = bump.getContext("2d");
  const rand = seededRand(1501);
  ctx.fillStyle = "#b3a58f";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#909090";
  bctx.fillRect(0, 0, 512, 512);
  // Irregular flagstones
  for (let i = 0; i < 70; i++) {
    const x = rand() * 512, y = rand() * 512, r = 26 + rand() * 34;
    const t = Math.floor((rand() - 0.5) * 40);
    ctx.fillStyle = "rgb(" + (176 + t) + "," + (168 + t) + "," + (152 + t) + ")";
    ctx.beginPath();
    const sides = 6 + Math.floor(rand() * 3);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const rr = r * (0.8 + rand() * 0.3);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90,82,70,0.45)";
    ctx.lineWidth = 3;
    ctx.stroke();
    bctx.fillStyle = "#d0d0d0";
    bctx.fill();
  }
  for (let i = 0; i < 5000; i++) {
    const v = 110 + Math.floor(rand() * 110);
    ctx.fillStyle = rand() > 0.5 ? "rgba(240,232,214,0.25)" : "rgba(80,72,60,0.22)";
    ctx.fillRect(rand() * 512, rand() * 512, 2, 2);
    bctx.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
    bctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const pair = { map: finishTex(c, repX, repY, true), bumpMap: finishTex(bump, repX, repY, false) };
  cache.set(key, pair);
  return pair;
}
