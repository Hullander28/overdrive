// Overdrive — Layered 2.5D Miniature RC Car Renderer (6 Distinct Approved Rigs)

export function drawRCCar(ctx, car, time = 0) {
  const def = car.def;
  const L = def.phys.length;
  const W = def.phys.width;
  const z = car.z || 0;
  const airScale = 1 + z * 0.0085;
  const steer = car.steerVisual || 0;

  ctx.save();
  ctx.translate(car.x, car.y);

  // 1. Cast sunlight ground shadow (offsets & softens as car jumps higher!)
  ctx.save();
  ctx.translate(5 + z * 0.45, 7 + z * 0.55);
  ctx.rotate(car.angle);
  const shadowAlpha = Math.max(0.14, 0.36 - z * 0.004);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.roundRect(-L * 0.54, -W * 0.56, L * 1.08, W * 1.12, 9);
  ctx.fill();
  ctx.restore();

  // 2. Car body transform (elevated slightly on jumps)
  ctx.translate(0, -z * 0.38);
  ctx.scale(airScale, airScale);
  ctx.rotate(car.angle);

  // Hit-stun / respawn blink
  if (car.stunTimer > 0 && Math.floor(time * 16) % 2 === 0) {
    ctx.globalAlpha = 0.72;
  }

  // 3. Blue Nitro Jet Flames out rear exhaust
  if (car.nitroActive) {
    const flick = 0.8 + Math.sin(time * 55 + car.id) * 0.25;
    for (const ey of [-W * 0.18, W * 0.18]) {
      const fLen = (18 + Math.random() * 10) * flick;
      const g = ctx.createLinearGradient(-L * 0.5, ey, -L * 0.5 - fLen, ey);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.35, "#38bdf8");
      g.addColorStop(1, "rgba(2,132,199,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-L * 0.48, ey - 4.5);
      ctx.lineTo(-L * 0.5 - fLen, ey);
      ctx.lineTo(-L * 0.48, ey + 4.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Open-wheel suspension arms (Stinger & Volt)
  if (def.bodyType === "buggy" || def.bodyType === "trophy") {
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(L * 0.24, -W * 0.54); ctx.lineTo(L * 0.24, W * 0.54);
    ctx.moveTo(-L * 0.28, -W * 0.52); ctx.lineTo(-L * 0.28, W * 0.52);
    ctx.stroke();
  }

  // 5. Four chunky RC tires (front pair steers!)
  const wheelW = def.bodyType === "monster" ? 14 : def.bodyType === "coupe" ? 11 : 12.5;
  const wheelH = def.bodyType === "monster" ? 9.5 : def.bodyType === "coupe" ? 5.5 : 7.5;
  const wheelPositions = [
    { x: L * 0.30, y: -W * 0.50, front: true },
    { x: L * 0.30, y:  W * 0.50, front: true },
    { x: -L * 0.30, y: -W * 0.50, front: false },
    { x: -L * 0.30, y:  W * 0.50, front: false },
  ];
  for (const wp of wheelPositions) {
    ctx.save();
    ctx.translate(wp.x, wp.y);
    if (wp.front) ctx.rotate(steer * 0.42);
    ctx.fillStyle = "#171717";
    ctx.strokeStyle = "#09090b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-wheelW / 2, -wheelH / 2, wheelW, wheelH, 2.5);
    ctx.fill();
    ctx.stroke();
    // Tread notches
    ctx.fillStyle = "#3f3f46";
    ctx.fillRect(-wheelW * 0.3, -wheelH / 2 + 1, 2.2, wheelH - 2);
    ctx.fillRect(wheelW * 0.12, -wheelH / 2 + 1, 2.2, wheelH - 2);
    // Rim highlight on outside edge
    ctx.fillStyle = def.rim;
    const edgeY = wp.y < 0 ? -wheelH / 2 : wheelH / 2 - 1.8;
    ctx.fillRect(-wheelW * 0.28, edgeY, wheelW * 0.56, 1.8);
    ctx.restore();
  }

  // 6. Distinct Car Body Shells
  if (def.bodyType === "buggy") {
    // STINGER: tapered yellow & red RC buggy with open roll cage
    ctx.fillStyle = def.primary;
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(L * 0.48, -W * 0.18);
    ctx.lineTo(L * 0.48, W * 0.18);
    ctx.lineTo(L * 0.12, W * 0.38);
    ctx.lineTo(-L * 0.45, W * 0.34);
    ctx.lineTo(-L * 0.48, -W * 0.34);
    ctx.lineTo(L * 0.12, -W * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red rear & side flame graphics
    ctx.fillStyle = def.secondary;
    ctx.beginPath();
    ctx.moveTo(-L * 0.05, -W * 0.35);
    ctx.lineTo(-L * 0.46, -W * 0.33);
    ctx.lineTo(-L * 0.46, W * 0.33);
    ctx.lineTo(-L * 0.05, W * 0.35);
    ctx.lineTo(-L * 0.18, 0);
    ctx.closePath();
    ctx.fill();

    // Hood stripe
    ctx.fillStyle = def.secondary;
    ctx.fillRect(L * 0.10, -3.2, L * 0.32, 6.4);

    // Cockpit & black roll-cage bars
    ctx.fillStyle = "#1e293b";
    ctx.beginPath(); ctx.roundRect(-L * 0.18, -W * 0.24, L * 0.30, W * 0.48, 5); ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-L * 0.18, -W * 0.24, L * 0.30, W * 0.48);
  } else if (def.bodyType === "monster") {
    // BRAWLER: heavy olive monster pickup truck with bullbar & bed
    // Front steel bullbar
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(L * 0.45, -W * 0.36, 5, W * 0.72);

    ctx.fillStyle = def.primary;
    ctx.strokeStyle = "#1c2419";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-L * 0.46, -W * 0.40, L * 0.92, W * 0.80, 6);
    ctx.fill();
    ctx.stroke();

    // Gunmetal hood panel
    ctx.fillStyle = def.secondary;
    ctx.beginPath(); ctx.roundRect(L * 0.14, -W * 0.24, L * 0.26, W * 0.48, 3); ctx.fill();

    // Windshield
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath(); ctx.roundRect(L * 0.02, -W * 0.30, L * 0.12, W * 0.60, 2); ctx.fill();

    // Pickup rear bed
    ctx.fillStyle = "#263322";
    ctx.fillRect(-L * 0.42, -W * 0.30, L * 0.26, W * 0.60);
  } else if (def.bodyType === "truggy") {
    // WASP: low-slung orange & matte-black street truggy with front splitter & rear wing
    // Wide front splitter
    ctx.fillStyle = "#18181b";
    ctx.beginPath(); ctx.roundRect(L * 0.40, -W * 0.48, 8, W * 0.96, 2); ctx.fill();

    // Main aerodynamic body
    ctx.fillStyle = def.primary;
    ctx.strokeStyle = "#09090b";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(L * 0.46, -W * 0.16);
    ctx.lineTo(L * 0.46, W * 0.16);
    ctx.lineTo(L * 0.05, W * 0.40);
    ctx.lineTo(-L * 0.42, W * 0.38);
    ctx.lineTo(-L * 0.42, -W * 0.38);
    ctx.lineTo(L * 0.05, -W * 0.40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Matte black center canopy & nose stripe
    ctx.fillStyle = def.secondary;
    ctx.beginPath();
    ctx.moveTo(L * 0.36, -W * 0.10);
    ctx.lineTo(L * 0.36, W * 0.10);
    ctx.lineTo(-L * 0.36, W * 0.25);
    ctx.lineTo(-L * 0.36, -W * 0.25);
    ctx.closePath();
    ctx.fill();

    // Side metallic exhaust pipes
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-L * 0.12, -W * 0.42, 12, 3);
    ctx.fillRect(-L * 0.12, W * 0.42 - 3, 12, 3);

    // Big rear wing
    ctx.fillStyle = "#18181b";
    ctx.fillRect(-L * 0.52, -W * 0.46, 7, W * 0.92);
  } else if (def.bodyType === "van") {
    // SLEDGE: steel-blue armored short-course van with twin yellow stripes & roof rack
    ctx.fillStyle = def.primary;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-L * 0.48, -W * 0.42, L * 0.96, W * 0.84, 7);
    ctx.fill();
    ctx.stroke();

    // Twin bold yellow racing stripes
    ctx.fillStyle = def.secondary;
    ctx.fillRect(-L * 0.45, -5.5, L * 0.90, 3.8);
    ctx.fillRect(-L * 0.45, 1.7, L * 0.90, 3.8);

    // Windshield
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath(); ctx.roundRect(L * 0.12, -W * 0.32, L * 0.14, W * 0.64, 3); ctx.fill();

    // Full tubular roof rack
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(-L * 0.36, -W * 0.32, L * 0.44, W * 0.64);
  } else if (def.bodyType === "coupe") {
    // APEX: carbon-fiber & bright cyan widebody drift coupe with GT wing
    ctx.fillStyle = def.secondary;
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-L * 0.47, -W * 0.43, L * 0.94, W * 0.86, 9);
    ctx.fill();
    ctx.stroke();

    // Electric cyan side swooshes & front lip
    ctx.fillStyle = def.primary;
    ctx.beginPath();
    ctx.roundRect(L * 0.24, -W * 0.42, L * 0.22, W * 0.84, 5);
    ctx.fill();
    ctx.fillRect(-L * 0.35, -W * 0.43, L * 0.62, 5.5);
    ctx.fillRect(-L * 0.35, W * 0.43 - 5.5, L * 0.62, 5.5);

    // Carbon center hood & roof
    ctx.fillStyle = "#1e293b";
    ctx.beginPath(); ctx.roundRect(-L * 0.24, -W * 0.26, L * 0.56, W * 0.52, 6); ctx.fill();

    // Tinted windshield
    ctx.fillStyle = "#38bdf8";
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.roundRect(L * 0.04, -W * 0.24, L * 0.14, W * 0.48, 3); ctx.fill();
    ctx.globalAlpha = 1;

    // GT Wing
    ctx.fillStyle = "#0ea5e9";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.4;
    ctx.fillRect(-L * 0.50, -W * 0.48, 6.5, W * 0.96);
    ctx.strokeRect(-L * 0.50, -W * 0.48, 6.5, W * 0.96);
  } else {
    // VOLT: violet & gold brushless pro trophy beast with reinforced gold roll cage
    ctx.fillStyle = def.primary;
    ctx.strokeStyle = "#1e1b4b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(L * 0.48, -W * 0.20);
    ctx.lineTo(L * 0.48, W * 0.20);
    ctx.lineTo(L * 0.10, W * 0.40);
    ctx.lineTo(-L * 0.46, W * 0.36);
    ctx.lineTo(-L * 0.46, -W * 0.36);
    ctx.lineTo(L * 0.10, -W * 0.40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic gold hood & roll cage roof
    ctx.fillStyle = def.secondary;
    ctx.beginPath(); ctx.roundRect(-L * 0.22, -W * 0.26, L * 0.44, W * 0.52, 5); ctx.fill();
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2;
    ctx.strokeRect(-L * 0.22, -W * 0.26, L * 0.44, W * 0.52);
  }

  // 7. Sunlit specular highlight along top-left body edge
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.roundRect(-L * 0.30, -W * 0.30, L * 0.62, W * 0.16, 4);
  ctx.fill();

  // 8. Headlights & Brake lights
  ctx.fillStyle = "#fef9c3";
  ctx.fillRect(L * 0.44, -W * 0.26, 3, 5);
  ctx.fillRect(L * 0.44, W * 0.26 - 5, 3, 5);

  if (car.braking || car.drifting) {
    ctx.fillStyle = "#ef4444";
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 8;
    ctx.fillRect(-L * 0.49, -W * 0.28, 3.5, 6);
    ctx.fillRect(-L * 0.49, W * 0.28 - 6, 3.5, 6);
    ctx.shadowBlur = 0;
  }

  // 9. Roof Weapon Mount (shows active weapon!)
  const wId = car.weapon;
  ctx.save();
  ctx.translate(-2, 0);
  if (wId === "rockets") {
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(5, -6, 5, 4);
    ctx.fillRect(5, 2, 5, 4);
  } else if (wId === "oil") {
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (wId === "mines") {
    ctx.fillStyle = "#475569";
    ctx.fillRect(-6, -7, 12, 14);
    ctx.fillStyle = "#ef4444";
    ctx.beginPath(); ctx.arc(0, -3.5, 2.5, 0, Math.PI * 2); ctx.arc(0, 3.5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (wId === "shockwave") {
    ctx.fillStyle = "#0284c7";
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (wId === "turboram") {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    // Empty compact RC roof rack / turret base
    ctx.fillStyle = "rgba(15,23,42,0.75)";
    ctx.fillRect(-5, -5, 10, 10);
  }
  ctx.restore();

  // 10. Swaying RC Whip Antenna
  const sway = Math.max(-14, Math.min(14, -(car.angVel || 0) * 6));
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-L * 0.25, -W * 0.12);
  ctx.quadraticCurveTo(-L * 0.44, -W * 0.12 + sway * 0.5, -L * 0.62, -W * 0.12 + sway);
  ctx.stroke();
  ctx.fillStyle = car.isPlayer ? "#facc15" : "#ef4444";
  ctx.beginPath();
  ctx.arc(-L * 0.62, -W * 0.12 + sway, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // 11. Active Turbo Ram Golden Shield Bubble
  if (car.ramTimer > 0) {
    const pulse = 0.7 + Math.sin(time * 22) * 0.2;
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
    ctx.fillStyle = "rgba(250, 204, 21, 0.18)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(2, 0, L * 0.72, W * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // 12. Player subtle floating golden arrow indicator (non-rotated)
  if (car.isPlayer && !car.hideIndicator) {
    ctx.save();
    ctx.translate(car.x, car.y - 34 - z * 0.4);
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.lineTo(-6, -3);
    ctx.lineTo(6, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function renderCarPreview(canvas, carDef, time) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Sunlit backyard concrete turntable backdrop
  const bg = ctx.createRadialGradient(w * 0.42, h * 0.35, 16, w * 0.5, h * 0.5, w * 0.65);
  bg.addColorStop(0, "#d6cbb4");
  bg.addColorStop(0.65, "#a69b84");
  bg.addColorStop(1, "#5c5548");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle patio grid lines
  ctx.strokeStyle = "rgba(65,58,46,0.22)";
  ctx.lineWidth = 1.5;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Chalk turntable ring
  ctx.strokeStyle = "rgba(255,252,240,0.65)";
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 8]);
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.52, 118, 68, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Rotating oversized RC car preview
  ctx.save();
  ctx.translate(w / 2, h * 0.48);
  ctx.scale(2.5, 2.5);
  drawRCCar(ctx, {
    id: 0,
    x: 0,
    y: 0,
    z: 0,
    angle: time * 0.65,
    angVel: 0.45,
    steerVisual: Math.sin(time * 1.8) * 0.55,
    nitroActive: Math.sin(time * 2.2) > 0.65,
    drifting: false,
    braking: false,
    weapon: "rockets",
    ramTimer: 0,
    stunTimer: 0,
    isPlayer: false,
    hideIndicator: true,
    def: carDef,
  }, time);
  ctx.restore();
}
