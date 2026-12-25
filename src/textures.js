// Overdrive — Procedural Sunlit Surface Patterns & 2.5D Miniature RC Props

const patternCache = new Map();

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function getSurfacePattern(ctx, kind) {
  if (patternCache.has(kind)) {
    return ctx.createPattern(patternCache.get(kind), "repeat");
  }
  const c = makeCanvas(256, 256);
  const g = c.getContext("2d");
  const rand = seededRand(kind.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));

  if (kind === "grass") {
    g.fillStyle = "#5b823c";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const x = rand() * 256, y = rand() * 256;
      const shade = rand() > 0.5 ? "#6d9849" : "#4b6f30";
      g.fillStyle = shade;
      g.fillRect(x, y, 2 + rand() * 3, 5 + rand() * 5);
    }
    for (let i = 0; i < 26; i++) {
      const x = rand() * 256, y = rand() * 256, r = 10 + rand() * 18;
      g.fillStyle = rand() > 0.45 ? "rgba(180,215,95,0.12)" : "rgba(30,55,20,0.12)";
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === "patio") {
    g.fillStyle = "#c8bea8";
    g.fillRect(0, 0, 256, 256);
    // Subtle concrete stone speckle
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(255,250,235,0.18)" : "rgba(95,86,72,0.16)";
      g.fillRect(rand() * 256, rand() * 256, 2 + rand() * 2, 2 + rand() * 2);
    }
    // Patio slab grid seams
    g.strokeStyle = "rgba(88,78,66,0.34)";
    g.lineWidth = 2;
    for (let p = 0; p < 256; p += 64) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
    }
    g.strokeStyle = "rgba(255,248,230,0.22)";
    g.lineWidth = 1;
    for (let p = 2; p < 256; p += 64) {
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke();
    }
  } else if (kind === "sandbox") {
    g.fillStyle = "#c9a472";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) {
      const r = rand();
      g.fillStyle = r < 0.35 ? "rgba(248,225,180,0.26)" : r < 0.7 ? "rgba(135,96,52,0.22)" : "rgba(92,64,34,0.25)";
      g.fillRect(rand() * 256, rand() * 256, 1.5 + rand() * 2.5, 1.5 + rand() * 2.5);
    }
    for (let i = 0; i < 20; i++) {
      g.fillStyle = "rgba(120,86,46,0.25)";
      g.beginPath();
      g.arc(rand() * 256, rand() * 256, 2 + rand() * 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === "asphalt") {
    g.fillStyle = "#4b5157";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1300; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(220,226,232,0.14)" : "rgba(20,24,28,0.22)";
      g.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  } else if (kind === "garage") {
    g.fillStyle = "#7a8086";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.09)" : "rgba(30,36,42,0.12)";
      g.fillRect(rand() * 256, rand() * 256, 3, 3);
    }
    // Expansion joints
    g.strokeStyle = "rgba(35,40,46,0.38)";
    g.lineWidth = 2;
    g.strokeRect(1, 1, 126, 126);
    g.strokeRect(129, 129, 126, 126);
    g.strokeRect(129, 1, 126, 126);
    g.strokeRect(1, 129, 126, 126);
  } else if (kind === "cedar") {
    g.fillStyle = "#9c663b";
    g.fillRect(0, 0, 256, 256);
    const plankH = 32;
    for (let y = 0; y < 256; y += plankH) {
      const tint = (rand() - 0.5) * 18;
      g.fillStyle = `rgb(${156 + tint}, ${102 + tint * 0.7}, ${59 + tint * 0.5})`;
      g.fillRect(0, y, 256, plankH - 2);
      // Wood grain streaks
      for (let s = 0; s < 14; s++) {
        g.fillStyle = rand() > 0.5 ? "rgba(70,38,16,0.16)" : "rgba(235,190,130,0.12)";
        g.fillRect(0, y + rand() * (plankH - 4), 256, 1.5);
      }
      // Plank gap
      g.fillStyle = "#3f2412";
      g.fillRect(0, y + plankH - 2, 256, 2);
      // Nail heads
      const jx = (y % 64 === 0) ? 90 : 196;
      g.fillStyle = "rgba(42,26,16,0.55)";
      g.fillRect(jx, y, 2, plankH - 2);
      g.beginPath();
      g.arc(jx - 6, y + 8, 1.7, 0, Math.PI * 2);
      g.arc(jx - 6, y + plankH - 10, 1.7, 0, Math.PI * 2);
      g.arc(jx + 8, y + 8, 1.7, 0, Math.PI * 2);
      g.arc(jx + 8, y + plankH - 10, 1.7, 0, Math.PI * 2);
      g.fill();
    }
  }

  patternCache.set(kind, c);
  return ctx.createPattern(c, "repeat");
}

export function drawCone(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Cast sunlight shadow
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath();
  ctx.ellipse(6, 7, 10, 7, 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Square orange base
  ctx.fillStyle = "#ea580c";
  ctx.strokeStyle = "#9a3412";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-8, -8, 16, 16, 3);
  ctx.fill();
  ctx.stroke();
  // Cone body
  const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 8);
  grad.addColorStop(0, "#fb923c");
  grad.addColorStop(0.65, "#f97316");
  grad.addColorStop(1, "#c2410c");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  // White reflective collar
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.stroke();
  // Tip
  ctx.fillStyle = "#fdba74";
  ctx.beginPath();
  ctx.arc(-0.5, -0.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRamp(ctx, ramp) {
  ctx.save();
  ctx.translate(ramp.x, ramp.y);
  ctx.rotate(ramp.angle);
  const L = ramp.length || 95;
  const W = ramp.width || 115;

  if (ramp.style === "speedbump") {
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.34)";
    ctx.fillRect(-L * 0.35 + 5, -W / 2 + 6, L * 0.7, W);
    // Yellow & black rubber speed bump
    const stripes = 7;
    const sw = W / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#facc15" : "#1f2937";
      ctx.fillRect(-L * 0.32, -W / 2 + i * sw, L * 0.64, sw + 0.5);
    }
    // Rounded highlight ridge
    const g = ctx.createLinearGradient(-L * 0.32, 0, L * 0.32, 0);
    g.addColorStop(0, "rgba(0,0,0,0.32)");
    g.addColorStop(0.5, "rgba(255,255,255,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0.38)");
    ctx.fillStyle = g;
    ctx.fillRect(-L * 0.32, -W / 2, L * 0.64, W);
    ctx.restore();
    return;
  }

  if (ramp.style === "bridge") {
    // Reflective puddle underneath bridge
    drawPuddle(ctx, 0, 0, W * 0.62);
    // Bridge shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(-L / 2 + 6, -W * 0.44 + 8, L, W * 0.88);
    // Wooden planks
    const planks = 9;
    const pw = L / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#a97746" : "#97683a";
      ctx.fillRect(-L / 2 + i * pw, -W * 0.44, pw - 1.5, W * 0.88);
    }
    // Side rails
    ctx.fillStyle = "#6e4724";
    ctx.fillRect(-L / 2, -W * 0.46, L, 7);
    ctx.fillRect(-L / 2, W * 0.46 - 7, L, 7);
    ctx.restore();
    return;
  }

  // Standard sunlit wooden plywood jump ramp with hazard side supports
  ctx.fillStyle = "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 4, -W / 2 + 5);
  ctx.lineTo(L / 2 + 12, -W / 2 + 12);
  ctx.lineTo(L / 2 + 12, W / 2 + 12);
  ctx.lineTo(-L / 2 + 4, W / 2 + 5);
  ctx.closePath();
  ctx.fill();

  // Plywood deck gradient (brighter at elevated lip on +X side)
  const deckGrad = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
  deckGrad.addColorStop(0, "#9b6d3c");
  deckGrad.addColorStop(0.55, "#c69258");
  deckGrad.addColorStop(1, "#dfb075");
  ctx.fillStyle = deckGrad;
  ctx.fillRect(-L / 2, -W / 2, L, W);

  // Subtle plank lines
  ctx.strokeStyle = "rgba(75,45,18,0.32)";
  ctx.lineWidth = 1.4;
  for (let y = -W / 2 + 16; y < W / 2; y += 18) {
    ctx.beginPath();
    ctx.moveTo(-L / 2, y);
    ctx.lineTo(L / 2, y);
    ctx.stroke();
  }

  // Yellow & black hazard side trim
  for (const side of [-1, 1]) {
    const sy = side < 0 ? -W / 2 : W / 2 - 8;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#facc15" : "#18181b";
      ctx.fillRect(-L / 2 + (i * L) / 6, sy, L / 6, 8);
    }
  }

  // Forward chevron arrows
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 3;
  for (const ax of [-18, 12]) {
    ctx.beginPath();
    ctx.moveTo(ax - 10, -16);
    ctx.lineTo(ax + 6, 0);
    ctx.lineTo(ax - 10, 16);
    ctx.stroke();
  }

  // Elevated lip edge
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(L / 2 - 4, -W / 2, 4, W);
  ctx.restore();
}

export function drawOilSlick(ctx, x, y, r, rainbow = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(12, 14, 18, 0.86)";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.15, r * 0.82, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(r * 0.45, r * 0.25, r * 0.55, r * 0.42, -0.3, 0, Math.PI * 2);
  ctx.fill();

  if (rainbow) {
    const rg = ctx.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
    rg.addColorStop(0, "rgba(56,189,248,0.34)");
    rg.addColorStop(0.35, "rgba(192,132,252,0.34)");
    rg.addColorStop(0.68, "rgba(250,204,21,0.30)");
    rg.addColorStop(1, "rgba(34,197,94,0.30)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.98, r * 0.68, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy specular sheen
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.25, r * 0.32, r * 0.14, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPuddle(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 4, 0, 0, r * 1.1);
  g.addColorStop(0, "rgba(125, 195, 228, 0.52)");
  g.addColorStop(0.6, "rgba(62, 112, 132, 0.58)");
  g.addColorStop(1, "rgba(58, 72, 68, 0.2)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.1, r * 0.78, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.22, r * 0.28, r * 0.1, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawMine(ctx, mine, time) {
  ctx.save();
  ctx.translate(mine.x, mine.y);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(3, 4, 11, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#475569";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  const blink = Math.sin(time * 14 + mine.id) > 0;
  ctx.fillStyle = blink ? "#ef4444" : "#7f1d1d";
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = "rgba(239,68,68,0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const CRATE_COLORS = [
  { body: "#2563eb", trim: "#93c5fd", glow: "rgba(59,130,246,0.45)" },
  { body: "#ea580c", trim: "#fdba74", glow: "rgba(249,115,22,0.45)" },
  { body: "#16a34a", trim: "#86efac", glow: "rgba(34,197,94,0.45)" },
  { body: "#d97706", trim: "#fde047", glow: "rgba(250,204,21,0.48)" },
];

export function drawCrate(ctx, crate, time) {
  if (!crate.active) return;
  const palette = CRATE_COLORS[crate.colorIdx % CRATE_COLORS.length];
  const bob = Math.sin(time * 4.2 + crate.id) * 2.2;
  const pulse = 0.85 + Math.sin(time * 6 + crate.id) * 0.15;

  ctx.save();
  ctx.translate(crate.x, crate.y);

  // Ground glow
  ctx.fillStyle = palette.glow;
  ctx.beginPath();
  ctx.arc(0, 0, 21 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Cast shadow
  ctx.fillStyle = "rgba(0,0,0,0.36)";
  ctx.beginPath();
  ctx.roundRect(-12 + 5, -12 + 7, 24, 24, 4);
  ctx.fill();

  ctx.translate(0, bob);
  // Metallic RC crate box
  ctx.fillStyle = palette.body;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-13, -13, 26, 26, 5);
  ctx.fill();
  ctx.stroke();

  // Inner bright trim & X-brace
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.beginPath();
  ctx.moveTo(-8, -8); ctx.lineTo(8, 8);
  ctx.moveTo(8, -8); ctx.lineTo(-8, 8);
  ctx.stroke();

  // Center question/bolt icon
  ctx.fillStyle = "#fff";
  ctx.font = "900 13px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 0, 1);

  ctx.restore();
}

export function drawProp(ctx, prop) {
  ctx.save();
  ctx.translate(prop.x, prop.y);
  const t = prop.type;

  if (t === "planter") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(10, 12, 34, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#b45309";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Leaf clusters
    const greens = ["#2f6f2b", "#3f8a36", "#58a846"];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, 15, 9, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#74c258";
    ctx.beginPath(); ctx.arc(-4, -4, 10, 0, Math.PI * 2); ctx.fill();
  } else if (t === "bush") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(12, 14, 48, 38, 0, 0, Math.PI * 2); ctx.fill();
    const blobs = [[-18, -8, 26, "#366929"], [16, -12, 24, "#407a30"], [12, 14, 25, "#315f25"], [-14, 14, 22, "#468635"], [0, 0, 26, "#579e41"]];
    for (const [bx, by, br, col] of blobs) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
  } else if (t === "hose") {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.arc(6, 7, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#15803d";
    ctx.lineWidth = 10;
    for (const r of [28, 19, 10]) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 2.5;
    for (const r of [28, 19]) {
      ctx.beginPath(); ctx.arc(-1, -1, r, -Math.PI * 0.8, -Math.PI * 0.1); ctx.stroke();
    }
  } else if (t === "bucket") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(8, 10, 28, 24, 0, 0, Math.PI * 2); ctx.fill();
    // Blue sand bucket
    ctx.fillStyle = "#2563eb";
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#d4b07b";
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    // Yellow plastic shovel next to it
    ctx.save();
    ctx.translate(22, 14);
    ctx.rotate(0.5);
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#a16207";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-4, -18, 8, 24);
    ctx.beginPath(); ctx.roundRect(-10, 4, 20, 18, 5); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (t === "toolbox") {
    ctx.fillStyle = "rgba(0,0,0,0.36)";
    ctx.fillRect(-38 + 8, -20 + 10, 76, 40);
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-38, -20, 76, 40, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-34, -16, 68, 12);
    // Metal handle
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(-16, -6, 32, 12, 4); ctx.stroke();
  } else if (t === "floorjack") {
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillRect(-26 + 8, -42 + 10, 52, 84);
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-24, -40, 48, 80, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.beginPath(); ctx.arc(0, -18, 14, 0, Math.PI * 2); ctx.fill();
    // Long handle bar
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(0, 74); ctx.stroke();
  } else if (t === "drainpipe") {
    ctx.fillStyle = "rgba(0,0,0,0.36)";
    ctx.fillRect(-62 + 8, -20 + 10, 124, 40);
    ctx.fillStyle = "#18181b";
    ctx.beginPath(); ctx.roundRect(-62, -20, 124, 40, 10); ctx.fill();
    ctx.strokeStyle = "#3f3f46";
    ctx.lineWidth = 3;
    for (let x = -52; x <= 52; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, -19); ctx.lineTo(x, 19); ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(-58, -14, 116, 7);
  } else if (t === "bench") {
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.fillRect(-58 + 9, -22 + 10, 116, 44);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#9c663b" : "#8a5730";
      ctx.fillRect(-58, -22 + i * 11, 116, 9);
    }
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 2;
    ctx.strokeRect(-58, -22, 116, 44);
  } else if (t === "crateStack") {
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.fillRect(-30 + 8, -26 + 9, 60, 52);
    ctx.fillStyle = "#a16207";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 2;
    ctx.fillRect(-30, -24, 34, 34); ctx.strokeRect(-30, -24, 34, 34);
    ctx.fillStyle = "#b45309";
    ctx.fillRect(-2, -12, 32, 32); ctx.strokeRect(-2, -12, 32, 32);
  } else if (t === "hoop") {
    // Cast backboard shadow on driveway!
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(10, 12, 68, 44);
    ctx.strokeStyle = "rgba(0,0,0,0.26)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(44, 58, 12, 0, Math.PI * 2); ctx.stroke();
    // Base & pole
    ctx.fillStyle = "#1e293b";
    ctx.beginPath(); ctx.roundRect(-24, -18, 48, 36, 6); ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
