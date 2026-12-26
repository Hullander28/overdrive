// Overdrive 3D — Sunlit Miniature RC Diorama WebGL Renderer (Three.js)
import * as THREE from "../lib/three.module.min.js?v=20261226a";
import {
  getGrassTexture,
  getPatioConcreteTexture,
  getDirtSandTexture,
  getAsphaltTexture,
  getGarageConcreteTexture,
  getCedarDeckTexture,
  getPlywoodTexture,
  getHazardStripeTexture,
  getCheckeredChalkTexture,
} from "./textures3d.js?v=20261226a";
import { createRCCarMesh } from "./cars3d.js?v=20261226a";

import { WORLD_W, WORLD_H } from "./data.js?v=20261226a";

const sharedGeo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14),
  cone: new THREE.ConeGeometry(0.5, 1, 12),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  torus: new THREE.TorusGeometry(1, 0.09, 10, 28),
  plane: new THREE.PlaneGeometry(1, 1),
};

function makeStd(color, roughness = 0.7, metalness = 0.1, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

// Build closed road ribbon BufferGeometry from spline samples
function buildRoadRibbonGeo(samples, halfWidth, yHeight = 0.8, uvScale = 0.008) {
  const n = samples.length;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  let dist = 0;
  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    if (i > 0) {
      const prev = samples[(i - 1) % n];
      dist += Math.hypot(s.x - prev.x, s.y - prev.y);
    }
    const lx = s.x - s.nx * halfWidth;
    const lz = s.y - s.ny * halfWidth;
    const rx = s.x + s.nx * halfWidth;
    const rz = s.y + s.ny * halfWidth;

    positions.push(lx, yHeight, lz, rx, yHeight, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, dist * uvScale, 1, dist * uvScale);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// Build crisp white chalk border strip along either side of road
function buildChalkBorderGeo(samples, offset, stripWidth = 5.5, yHeight = 1.25) {
  const n = samples.length;
  const positions = [];
  const normals = [];
  const indices = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const inOff = offset - stripWidth * 0.5;
    const outOff = offset + stripWidth * 0.5;
    positions.push(
      s.x + s.nx * inOff, yHeight, s.y + s.ny * inOff,
      s.x + s.nx * outOff, yHeight, s.y + s.ny * outOff
    );
    normals.push(0, 1, 0, 0, 1, 0);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

// Build raised 3D curb along track edge (Driveway Derby & Cul-de-Sac)
function buildCurbMesh(samples, offset, width = 16, height = 8, mat) {
  const n = samples.length;
  const pts = [];
  for (let i = 0; i < n; i += 2) {
    const s = samples[i];
    pts.push(new THREE.Vector3(s.x + s.nx * offset, height * 0.45, s.y + s.ny * offset));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const tubeGeo = new THREE.TubeGeometry(curve, 160, width * 0.38, 6, true);
  tubeGeo.scale(1, 0.55, 1);
  const mesh = new THREE.Mesh(tubeGeo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// =========================================================================
// 3D PROP BUILDERS (Matching concept_c_toy_rc.png & tracks_1_6_sheet.png)
// =========================================================================
function createConeMesh() {
  const g = new THREE.Group();
  const orangeMat = makeStd(0xf97316, 0.42, 0.05);
  const whiteMat = makeStd(0xf8fafc, 0.35, 0.05);
  const base = new THREE.Mesh(sharedGeo.box, orangeMat);
  base.position.y = 1.6;
  base.scale.set(16, 3.2, 16);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const body = new THREE.Mesh(sharedGeo.cone, orangeMat);
  body.position.y = 12;
  body.scale.set(12, 22, 12);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const band = new THREE.Mesh(sharedGeo.cyl, whiteMat);
  band.position.y = 13.5;
  band.scale.set(6.8, 4.2, 6.8);
  g.add(band);
  return g;
}

function createRampMesh(ramp) {
  const g = new THREE.Group();
  g.position.set(ramp.x, 0.8, ramp.y);
  g.rotation.y = -ramp.angle;

  const w = ramp.width;
  const len = ramp.length;

  if (ramp.style === "speedbump") {
    // Chunky yellow-and-black speed bump (Driveway Derby)
    const mat = new THREE.MeshStandardMaterial({
      map: getHazardStripeTexture(4, 1),
      roughness: 0.72,
      metalness: 0.08,
    });
    const bumpGeo = new THREE.CylinderGeometry(7.5, 9.5, w * 1.06, 12, 1, false, 0, Math.PI);
    bumpGeo.rotateX(Math.PI / 2);
    bumpGeo.rotateY(Math.PI / 2);
    const mesh = new THREE.Mesh(bumpGeo, mat);
    mesh.scale.set(1.6, 1.0, 1.0);
    mesh.position.y = 0.5;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  } else if (ramp.style === "bridge") {
    // Weathered wooden plank bridge over a glossy reflective water puddle (Sandbox Scramble)
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x1e2b33,
      roughness: 0.06,
      metalness: 0.55,
      transparent: true,
      opacity: 0.9,
    });
    const puddle = new THREE.Mesh(sharedGeo.cyl, puddleMat);
    puddle.position.y = 0.5;
    puddle.scale.set(len * 1.25, 0.6, w * 1.48);
    puddle.receiveShadow = true;
    g.add(puddle);

    const woodMat = new THREE.MeshStandardMaterial({ map: getPlywoodTexture(), roughness: 0.82 });
    const postMat = makeStd(0x5c3a1e, 0.88);
    // Deck planks
    const deck = new THREE.Mesh(sharedGeo.box, woodMat);
    deck.position.y = 5.5;
    deck.scale.set(len * 1.08, 3.2, w * 0.92);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Side rails & posts
    for (const sz of [-1, 1]) {
      const rail = new THREE.Mesh(sharedGeo.box, postMat);
      rail.position.set(0, 9.5, sz * (w * 0.46));
      rail.scale.set(len * 1.04, 3.0, 4.2);
      rail.castShadow = true;
      g.add(rail);
      for (const sx of [-0.42, 0, 0.42]) {
        const post = new THREE.Mesh(sharedGeo.box, postMat);
        post.position.set(sx * len, 7.2, sz * (w * 0.46));
        post.scale.set(5.5, 13.5, 5.5);
        post.castShadow = true;
        g.add(post);
      }
    }
  } else {
    // Weathered wooden plywood jump ramp with hazard-striped side struts (Patio, Garage, Deck, Cul-de-Sac)
    const plyMat = new THREE.MeshStandardMaterial({ map: getPlywoodTexture(), roughness: 0.8, metalness: 0.04 });
    const hazardMat = new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(2, 1), roughness: 0.65 });
    const strutMat = makeStd(0x6b4423, 0.88);

    const rampH = 22;
    const slope = Math.atan2(rampH, len);
    const hyp = Math.hypot(len, rampH);

    // Sloped top deck
    const deck = new THREE.Mesh(sharedGeo.box, plyMat);
    deck.position.set(0, rampH * 0.5, 0);
    deck.rotation.z = slope;
    deck.scale.set(hyp, 2.8, w);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Hazard-striped side cheeks & rear support struts
    for (const sz of [-1, 1]) {
      const cheek = new THREE.Mesh(sharedGeo.box, hazardMat);
      cheek.position.set(len * 0.16, rampH * 0.36, sz * (w * 0.48));
      cheek.scale.set(len * 0.65, rampH * 0.72, 3.6);
      cheek.castShadow = true;
      g.add(cheek);

      const post = new THREE.Mesh(sharedGeo.box, strutMat);
      post.position.set(len * 0.46, rampH * 0.5, sz * (w * 0.46));
      post.scale.set(5.5, rampH, 5.5);
      post.castShadow = true;
      g.add(post);
    }
    // Cross brace at high end
    const brace = new THREE.Mesh(sharedGeo.box, strutMat);
    brace.position.set(len * 0.46, rampH * 0.55, 0);
    brace.scale.set(4.5, 5.0, w * 0.94);
    brace.castShadow = true;
    g.add(brace);
  }
  return g;
}

function createPropMesh(prop) {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.y);

  if (prop.type === "bush") {
    const foliage1 = makeStd(0x3f7a26, 0.85);
    const foliage2 = makeStd(0x5b9b34, 0.82);
    const offsets = [[0, 18, 0, 38], [-16, 13, 12, 28], [16, 14, -10, 30], [8, 22, 12, 24]];
    offsets.forEach(([x, y, z, s], idx) => {
      const m = new THREE.Mesh(sharedGeo.sphere, idx % 2 === 0 ? foliage1 : foliage2);
      m.position.set(x, y, z);
      m.scale.set(s, s * 0.82, s);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });
  } else if (prop.type === "planter") {
    const potMat = makeStd(0xb85c38, 0.78);
    const dirtMat = makeStd(0x4a3420, 0.95);
    const leafMat = makeStd(0x4d8c2c, 0.8);
    const pot = new THREE.Mesh(sharedGeo.cyl, potMat);
    pot.position.y = 14;
    pot.scale.set(32, 28, 32);
    pot.castShadow = true;
    pot.receiveShadow = true;
    g.add(pot);
    const rim = new THREE.Mesh(sharedGeo.cyl, potMat);
    rim.position.y = 27;
    rim.scale.set(36, 4.5, 36);
    rim.castShadow = true;
    g.add(rim);
    const dirt = new THREE.Mesh(sharedGeo.cyl, dirtMat);
    dirt.position.y = 27.5;
    dirt.scale.set(30, 2, 30);
    g.add(dirt);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const lf = new THREE.Mesh(sharedGeo.sphere, leafMat);
      lf.position.set(Math.cos(a) * 9, 36 + (i % 2) * 5, Math.sin(a) * 9);
      lf.scale.set(22, 18, 22);
      lf.castShadow = true;
      g.add(lf);
    }
  } else if (prop.type === "hose") {
    const hoseMat = makeStd(0x1f8a4c, 0.36, 0.12);
    for (let r = 0; r < 3; r++) {
      const coil = new THREE.Mesh(sharedGeo.torus, hoseMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 4.5 + r * 6.2;
      coil.scale.set(24 - r * 2.2, 24 - r * 2.2, 34);
      coil.castShadow = true;
      coil.receiveShadow = true;
      g.add(coil);
    }
  } else if (prop.type === "bucket") {
    // Giant toy blue sand bucket + yellow shovel (Sandbox Scramble)
    const blueMat = makeStd(0x2563eb, 0.32, 0.08);
    const yellowMat = makeStd(0xfacc15, 0.35, 0.08);
    const sandMat = makeStd(0xd4ad76, 0.92);
    const bGeo = new THREE.CylinderGeometry(24, 18, 38, 16);
    const bucket = new THREE.Mesh(bGeo, blueMat);
    bucket.position.y = 19;
    bucket.castShadow = true;
    bucket.receiveShadow = true;
    g.add(bucket);
    const sand = new THREE.Mesh(sharedGeo.cyl, sandMat);
    sand.position.y = 35;
    sand.scale.set(42, 4, 42);
    g.add(sand);
    // Yellow toy shovel leaning against bucket
    const handle = new THREE.Mesh(sharedGeo.cyl, yellowMat);
    handle.position.set(24, 22, 12);
    handle.rotation.z = -0.45;
    handle.scale.set(4.5, 42, 4.5);
    handle.castShadow = true;
    g.add(handle);
    const scoop = new THREE.Mesh(sharedGeo.box, yellowMat);
    scoop.position.set(34, 4, 12);
    scoop.rotation.z = -0.25;
    scoop.scale.set(16, 4, 13);
    scoop.castShadow = true;
    g.add(scoop);
  } else if (prop.type === "crateStack") {
    const woodMat = new THREE.MeshStandardMaterial({ map: getPlywoodTexture(), roughness: 0.85 });
    const c1 = new THREE.Mesh(sharedGeo.box, woodMat);
    c1.position.set(-14, 16, 0);
    c1.scale.set(32, 32, 32);
    c1.castShadow = true; c1.receiveShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(sharedGeo.box, woodMat);
    c2.position.set(18, 13, 10);
    c2.rotation.y = 0.3;
    c2.scale.set(26, 26, 26);
    c2.castShadow = true; c2.receiveShadow = true;
    g.add(c2);
    const c3 = new THREE.Mesh(sharedGeo.box, woodMat);
    c3.position.set(-6, 44, 2);
    c3.rotation.y = -0.2;
    c3.scale.set(24, 24, 24);
    c3.castShadow = true; c3.receiveShadow = true;
    g.add(c3);
  } else if (prop.type === "hoop") {
    // Backyard basketball hoop casting crisp shadow across Driveway Derby!
    const poleMat = makeStd(0x1f2937, 0.4, 0.7);
    const boardMat = makeStd(0xf8fafc, 0.25, 0.1, { transparent: true, opacity: 0.88 });
    const rimMat = makeStd(0xea580c, 0.35, 0.4);
    const netMat = makeStd(0xe2e8f0, 0.9, 0.0, { wireframe: true });

    const base = new THREE.Mesh(sharedGeo.box, poleMat);
    base.position.y = 10;
    base.scale.set(36, 20, 44);
    base.castShadow = true; base.receiveShadow = true;
    g.add(base);

    const pole = new THREE.Mesh(sharedGeo.box, poleMat);
    pole.position.set(0, 78, 0);
    pole.scale.set(9, 145, 9);
    pole.castShadow = true;
    g.add(pole);

    const arm = new THREE.Mesh(sharedGeo.box, poleMat);
    arm.position.set(0, 142, 14);
    arm.scale.set(7, 7, 30);
    arm.castShadow = true;
    g.add(arm);

    const board = new THREE.Mesh(sharedGeo.box, boardMat);
    board.position.set(0, 150, 28);
    board.scale.set(64, 42, 3.5);
    board.castShadow = true;
    g.add(board);

    const rim = new THREE.Mesh(sharedGeo.torus, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 136, 40);
    rim.scale.set(11, 11, 11);
    rim.castShadow = true;
    g.add(rim);

    const net = new THREE.Mesh(sharedGeo.cyl, netMat);
    net.position.set(0, 126, 40);
    net.scale.set(18, 18, 18);
    g.add(net);
  } else if (prop.type === "toolbox") {
    // Glossy red metal mechanic toolbox (Garage Gauntlet)
    const redMat = makeStd(0xc81e1e, 0.32, 0.55);
    const chromeMat = makeStd(0xdbe2ea, 0.2, 0.9);
    const body = new THREE.Mesh(sharedGeo.box, redMat);
    body.position.y = 14;
    body.scale.set(52, 26, 26);
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    const handle = new THREE.Mesh(sharedGeo.box, chromeMat);
    handle.position.y = 29;
    handle.scale.set(20, 3.5, 4);
    g.add(handle);
    for (const sx of [-16, 16]) {
      const latch = new THREE.Mesh(sharedGeo.box, chromeMat);
      latch.position.set(sx, 17, 13.5);
      latch.scale.set(5, 6, 1.5);
      g.add(latch);
    }
  } else if (prop.type === "floorjack") {
    // Heavy grey hydraulic floor jack at hairpin apex (Garage Gauntlet)
    const ironMat = makeStd(0x475569, 0.38, 0.72);
    const darkMat = makeStd(0x1e293b, 0.5, 0.65);
    const body = new THREE.Mesh(sharedGeo.box, ironMat);
    body.position.y = 10;
    body.scale.set(78, 16, 30);
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    const arm = new THREE.Mesh(sharedGeo.box, ironMat);
    arm.position.set(12, 24, 0);
    arm.rotation.z = 0.28;
    arm.scale.set(52, 8, 12);
    arm.castShadow = true;
    g.add(arm);
    const pad = new THREE.Mesh(sharedGeo.cyl, darkMat);
    pad.position.set(34, 34, 0);
    pad.scale.set(16, 5, 16);
    pad.castShadow = true;
    g.add(pad);
    const handle = new THREE.Mesh(sharedGeo.cyl, ironMat);
    handle.position.set(-46, 48, 0);
    handle.rotation.z = 0.28;
    handle.scale.set(4.5, 86, 4.5);
    handle.castShadow = true;
    g.add(handle);
  } else if (prop.type === "drainpipe") {
    // Black corrugated drainage pipe (Deck & Drain)
    const pipeMat = makeStd(0x1e2228, 0.55, 0.22);
    const pipe = new THREE.Mesh(sharedGeo.cyl, pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = 22;
    pipe.scale.set(44, 130, 44);
    pipe.castShadow = true; pipe.receiveShadow = true;
    g.add(pipe);
    // Corrugated ribs
    for (let x = -56; x <= 56; x += 14) {
      const rib = new THREE.Mesh(sharedGeo.torus, pipeMat);
      rib.rotation.y = Math.PI / 2;
      rib.position.set(x, 22, 0);
      rib.scale.set(22.5, 22.5, 18);
      g.add(rib);
    }
  } else if (prop.type === "bench") {
    const woodMat = new THREE.MeshStandardMaterial({ map: getPlywoodTexture(), roughness: 0.8 });
    const legMat = makeStd(0x4a2f18, 0.85);
    const seat = new THREE.Mesh(sharedGeo.box, woodMat);
    seat.position.y = 18;
    seat.scale.set(105, 5, 30);
    seat.castShadow = true; seat.receiveShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(sharedGeo.box, woodMat);
    back.position.set(0, 34, -12);
    back.rotation.x = -0.18;
    back.scale.set(105, 18, 4.5);
    back.castShadow = true;
    g.add(back);
    for (const sx of [-40, 40]) {
      const leg = new THREE.Mesh(sharedGeo.box, legMat);
      leg.position.set(sx, 9, 0);
      leg.scale.set(7, 18, 26);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  return g;
}

// Wooden backyard perimeter fence & corner shed/workbench (gives authentic miniature diorama framing!)
function buildDioramaPerimeter(theme) {
  const group = new THREE.Group();
  const woodMat = makeStd(theme === "garage" ? 0x64748b : 0x8b5e3c, 0.86);
  const postMat = makeStd(theme === "garage" ? 0x334155 : 0x6b4423, 0.9);

  // Fence rails & posts around the expanded yard perimeter
  const minX = 70, maxX = WORLD_W - 70, minZ = 70, maxZ = WORLD_H - 70;
  const h = theme === "garage" ? 58 : 42;

  const addFenceEdge = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group();
    g.position.set(mx, 0, mz);
    g.rotation.y = -ang;

    for (const ry of [h * 0.35, h * 0.78]) {
      const rail = new THREE.Mesh(sharedGeo.box, woodMat);
      rail.position.y = ry;
      rail.scale.set(len, 5, 4);
      rail.castShadow = true;
      g.add(rail);
    }
    const postCount = Math.max(4, Math.floor(len / 165));
    for (let i = 0; i <= postCount; i++) {
      const px = -len / 2 + (i / postCount) * len;
      const post = new THREE.Mesh(sharedGeo.box, postMat);
      post.position.set(px, h * 0.52, 0);
      post.scale.set(8, h * 1.08, 8);
      post.castShadow = true;
      g.add(post);
    }
    group.add(g);
  };

  addFenceEdge(minX, minZ, maxX, minZ);
  addFenceEdge(minX, maxZ, maxX, maxZ);
  addFenceEdge(minX, minZ, minX, maxZ);
  addFenceEdge(maxX, minZ, maxX, maxZ);

  // Corner backyard shed / garage facade / workbench (like concept_c_toy_rc.png & Garage Gauntlet!)
  const shed = new THREE.Group();
  shed.position.set(220, 0, 180);
  const shedWallMat = makeStd(theme === "garage" ? 0x7c6f64 : 0x7a5230, 0.88);
  const roofMat = makeStd(0x475569, 0.85);
  const body = new THREE.Mesh(sharedGeo.box, shedWallMat);
  body.position.y = 52;
  body.scale.set(170, 104, 120);
  body.castShadow = true; body.receiveShadow = true;
  shed.add(body);
  const roof = new THREE.Mesh(sharedGeo.box, roofMat);
  roof.position.set(0, 112, 0);
  roof.rotation.x = 0.14;
  roof.scale.set(192, 14, 142);
  roof.castShadow = true;
  shed.add(roof);
  // Warm open doorway glow
  const glowMat = new THREE.MeshBasicMaterial({ color: theme === "garage" ? 0xfbbf24 : 0x451a03 });
  const door = new THREE.Mesh(sharedGeo.box, glowMat);
  door.position.set(0, 38, 61);
  door.scale.set(84, 72, 3);
  shed.add(door);
  group.add(shed);

  // Backyard workbench with blue toolbox in opposite top-right corner (concept_c_toy_rc.png!)
  const bench = new THREE.Group();
  bench.position.set(WORLD_W - 280, 0, 155);
  const top = new THREE.Mesh(sharedGeo.box, woodMat);
  top.position.y = 34;
  top.scale.set(140, 8, 56);
  top.castShadow = true; top.receiveShadow = true;
  bench.add(top);
  const blueBox = new THREE.Mesh(sharedGeo.box, makeStd(0x1d4ed8, 0.35, 0.45));
  blueBox.position.set(-12, 52, 0);
  blueBox.scale.set(66, 28, 32);
  blueBox.castShadow = true;
  bench.add(blueBox);
  group.add(bench);

  return group;
}

// Glowing beveled 3D weapon crate (orange, blue, green, gold — matching tracks_1_6_sheet.png!)
function createWeaponCrateMesh(colorHex) {
  const g = new THREE.Group();
  const frameMat = makeStd(0x272b33, 0.45, 0.72);
  const coreMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.2,
  });

  const core = new THREE.Mesh(sharedGeo.box, coreMat);
  core.scale.set(22, 22, 22);
  core.castShadow = true;
  g.add(core);

  // Industrial corner frame straps
  const frameX = new THREE.Mesh(sharedGeo.box, frameMat);
  frameX.scale.set(24.5, 5, 24.5);
  g.add(frameX);

  const frameY = new THREE.Mesh(sharedGeo.box, frameMat);
  frameY.scale.set(5, 24.5, 24.5);
  g.add(frameY);

  const frameZ = new THREE.Mesh(sharedGeo.box, frameMat);
  frameZ.scale.set(24.5, 24.5, 5);
  g.add(frameZ);

  return g;
}

function createRocketMesh() {
  const g = new THREE.Group();
  const bodyMat = makeStd(0xdbe2ea, 0.3, 0.8);
  const tipMat = makeStd(0xef4444, 0.25, 0.3, { emissive: 0x7f1d1d, emissiveIntensity: 0.5 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

  const body = new THREE.Mesh(sharedGeo.cyl, bodyMat);
  body.rotation.z = Math.PI / 2;
  body.scale.set(5.2, 18, 5.2);
  body.castShadow = true;
  g.add(body);

  const tip = new THREE.Mesh(sharedGeo.cone, tipMat);
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = 12;
  tip.scale.set(5.4, 8, 5.4);
  g.add(tip);

  const flame = new THREE.Mesh(sharedGeo.cone, flameMat);
  flame.rotation.z = Math.PI / 2;
  flame.position.x = -13;
  flame.scale.set(6.5, 14, 6.5);
  g.add(flame);

  return g;
}

function createMineMesh() {
  const g = new THREE.Group();
  const metalMat = makeStd(0x334155, 0.4, 0.75);
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  const disc = new THREE.Mesh(sharedGeo.cyl, metalMat);
  disc.position.y = 3;
  disc.scale.set(20, 6, 20);
  disc.castShadow = true; disc.receiveShadow = true;
  g.add(disc);

  const led = new THREE.Mesh(sharedGeo.sphere, ledMat);
  led.position.y = 6.5;
  led.scale.set(7, 5, 7);
  g.add(led);
  g.userData.ledMat = ledMat;
  return g;
}

// =========================================================================
// MAIN 3D DIORAMA RENDERER CLASS
// =========================================================================
export class Renderer3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc7f0);
    this.scene.fog = new THREE.Fog(0xd8e8f5, 1500, 4200);

    // Elevated 3/4 miniature diorama camera (FOV ~39 deg, pitch ~47 deg)
    this.camera = new THREE.PerspectiveCamera(39, 16 / 9, 20, 7000);

    // Warm sunlit lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x8f7758, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d2, 2.65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 80;
    this.sunLight.shadow.camera.far = 1750;
    // Widened from 560 so the pulled-back view (incl. nitro FOV 43 on wide phone landscape) stays inside the shadow frustum
    const d = 1100;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xffedd5, 0.42);
    this.fillLight.position.set(400, 300, 500);
    this.scene.add(this.fillLight);

    // Scene containers
    this.trackGroup = new THREE.Group();
    this.scene.add(this.trackGroup);

    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);

    this.carMeshes = new Map();
    this.crateMeshes = [];
    this.rocketMeshes = [];
    this.oilMeshes = [];
    this.mineMeshes = [];
    this.shockwaveMeshes = [];

    // Instanced 3D Particle Pool (fireballs, smoke puffs, dust clouds, sparks!)
    this.maxParticles = 380;
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    this.particleInst = new THREE.InstancedMesh(sharedGeo.sphere, pMat, this.maxParticles);
    this.particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInst.frustumCulled = false;
    this.particleInst.count = 0;
    this.scene.add(this.particleInst);

    // Instanced 3D Skid Mark Pool
    this.maxSkids = 340;
    const sMat = new THREE.MeshBasicMaterial({ color: 0x1a1816, transparent: true, opacity: 0.34, depthWrite: false });
    this.skidInst = new THREE.InstancedMesh(sharedGeo.plane, sMat, this.maxSkids);
    this.skidInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.skidInst.frustumCulled = false;
    this.skidInst.count = 0;
    this.scene.add(this.skidInst);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._projVec = new THREE.Vector3();

    // Crisp projected DOM floating callout pool
    this._initCalloutOverlay();
    this.resize();
  }

  _initCalloutOverlay() {
    let layer = document.getElementById("callout-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "callout-layer";
      layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:12;overflow:hidden;";
      document.getElementById("app").appendChild(layer);
    }
    this.calloutLayer = layer;
    this.calloutPool = [];
    for (let i = 0; i < 8; i++) {
      const el = document.createElement("div");
      el.style.cssText =
        "position:absolute;left:0;top:0;font-weight:900;font-size:18px;letter-spacing:0.04em;" +
        "text-shadow:0 2px 6px rgba(0,0,0,0.85),0 0 2px #000;transform:translate(-50%,-50%);display:none;white-space:nowrap;";
      layer.appendChild(el);
      this.calloutPool.push(el);
    }
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  buildTrack(trackDef, geo, crates) {
    // Clear previous track group
    while (this.trackGroup.children.length > 0) {
      this.trackGroup.remove(this.trackGroup.children[0]);
    }
    // Clear previous dynamic pools
    for (const m of this.carMeshes.values()) this.dynamicGroup.remove(m);
    this.carMeshes.clear();
    for (const m of this.crateMeshes) this.dynamicGroup.remove(m);
    this.crateMeshes = [];

    const theme = trackDef.theme;
    const samples = geo.samples;
    const rw = trackDef.roadWidth;

    // Theme-specific sunlit atmosphere
    if (theme === "culdesac") {
      this.sunLight.color.setHex(0xffd296); // Warm golden-hour sunset!
      this.sunLight.intensity = 2.85;
      this.scene.background.setHex(0xe8b47c);
      this.scene.fog.color.setHex(0xe8c49a);
    } else if (theme === "garage") {
      this.sunLight.color.setHex(0xfff5e0);
      this.sunLight.intensity = 2.4;
      this.scene.background.setHex(0x8fa3b8);
      this.scene.fog.color.setHex(0xa8b8c8);
    } else {
      this.sunLight.color.setHex(0xfff1d2);
      this.sunLight.intensity = 2.65;
      this.scene.background.setHex(0x9bc7f0);
      this.scene.fog.color.setHex(0xd8e8f5);
    }

    // 1. Large Sunlit Ground Plane (never shows empty void at 3/4 angles)
    let groundTex;
    if (theme === "sandbox") groundTex = getDirtSandTexture(32, 26, true);
    else if (theme === "garage") groundTex = getGarageConcreteTexture(27, 23);
    else groundTex = getGrassTexture(48, 40);

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: 1.6,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 12000), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(WORLD_W / 2, 0, WORLD_H / 2);
    ground.receiveShadow = true;
    this.trackGroup.add(ground);

    // 2. Sculpted 3D Track Surface Ribbon
    let roadTex;
    if (theme === "patio") roadTex = getPatioConcreteTexture(1, 1);
    else if (theme === "sandbox") roadTex = getDirtSandTexture(1, 1, false);
    else if (theme === "driveway") roadTex = getAsphaltTexture(1, 1, false);
    else if (theme === "garage") roadTex = getGarageConcreteTexture(1, 1);
    else if (theme === "deck") roadTex = getCedarDeckTexture(1, 1);
    else roadTex = getAsphaltTexture(1, 1, true);

    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex.map,
      bumpMap: roadTex.bumpMap,
      bumpScale: theme === "deck" ? 2.2 : 1.4,
      roughness: theme === "garage" ? 0.45 : theme === "asphalt" ? 0.85 : 0.82,
      metalness: theme === "garage" ? 0.16 : 0.03,
      side: THREE.DoubleSide,
    });
    const roadMesh = new THREE.Mesh(buildRoadRibbonGeo(samples, rw * 0.54, 0.9, 0.0052), roadMat);
    roadMesh.receiveShadow = true;
    this.trackGroup.add(roadMesh);

    // 3. Hand-Drawn White Chalk Borders (Patio, Sandbox, Cul-de-Sac, Driveway)
    const chalkMat = new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.95,
      transparent: true,
      opacity: theme === "deck" ? 0.32 : 0.82,
      side: THREE.DoubleSide,
    });
    this.trackGroup.add(new THREE.Mesh(buildChalkBorderGeo(samples, -rw * 0.48, 6.5, 1.3), chalkMat));
    this.trackGroup.add(new THREE.Mesh(buildChalkBorderGeo(samples, rw * 0.48, 6.5, 1.3), chalkMat));

    // 4. Checkered Chalk Start / Finish Line
    const s0 = samples[0];
    const finishMat = new THREE.MeshStandardMaterial({
      map: getCheckeredChalkTexture(),
      transparent: true,
      roughness: 0.9,
      depthWrite: false,
    });
    const finishMesh = new THREE.Mesh(new THREE.PlaneGeometry(44, rw * 0.94), finishMat);
    finishMesh.rotation.x = -Math.PI / 2;
    finishMesh.rotation.z = -s0.angle;
    finishMesh.position.set(s0.x, 1.45, s0.y);
    finishMesh.receiveShadow = true;
    this.trackGroup.add(finishMesh);

    // 5. Track-Specific Edge Barriers!
    if (theme === "patio") {
      // Thick glossy 3D green garden-hose tubes along the patio edges (Patio Hairpin!)
      const hoseMat = makeStd(0x1f8a4c, 0.34, 0.12);
      this.trackGroup.add(buildCurbMesh(samples, rw * 0.59, 14, 10, hoseMat));
      this.trackGroup.add(buildCurbMesh(samples, -rw * 0.59, 14, 10, hoseMat));
    } else if (theme === "driveway" || theme === "culdesac") {
      // Raised suburban concrete curbs
      const curbMat = makeStd(0xc5c0b5, 0.86, 0.02);
      this.trackGroup.add(buildCurbMesh(samples, rw * 0.58, 18, 12, curbMat));
      this.trackGroup.add(buildCurbMesh(samples, -rw * 0.58, 18, 12, curbMat));
    } else if (theme === "garage") {
      // Chrome steel rails + red metal toolboxes lining the curves (Garage Gauntlet!)
      const railMat = makeStd(0x94a3b8, 0.25, 0.85);
      this.trackGroup.add(buildCurbMesh(samples, rw * 0.58, 8, 9, railMat));
      this.trackGroup.add(buildCurbMesh(samples, -rw * 0.58, 8, 9, railMat));
      for (let i = 4; i < samples.length; i += 14) {
        const s = samples[i];
        const side = (i % 28 === 4) ? 1 : -1;
        const tb = createPropMesh({ type: "toolbox", x: s.x + s.nx * (rw * 0.64 * side), y: s.y + s.ny * (rw * 0.64 * side) });
        tb.rotation.y = -s.angle;
        tb.scale.setScalar(0.75);
        this.trackGroup.add(tb);
      }
    } else if (theme === "deck") {
      // Warm cedar deck curb timbers
      const timberMat = makeStd(0x6b3e1e, 0.85, 0.04);
      this.trackGroup.add(buildCurbMesh(samples, rw * 0.58, 15, 11, timberMat));
      this.trackGroup.add(buildCurbMesh(samples, -rw * 0.58, 15, 11, timberMat));
    }

    // 6. Upright 3D Orange Safety Cones around corners (Patio, Sandbox, Cul-de-Sac, Driveway)
    if (theme !== "garage") {
      for (let i = 5; i < samples.length; i += 11) {
        const s = samples[i];
        const side = (i % 22 === 5) ? 1 : -1;
        const cone = createConeMesh();
        cone.position.set(s.x + s.nx * (rw * 0.54 * side), 0.9, s.y + s.ny * (rw * 0.54 * side));
        this.trackGroup.add(cone);
      }
    }

    // 7. 3D Wooden Jump Ramps / Plank Bridges / Speed Bumps
    for (const r of geo.ramps) {
      this.trackGroup.add(createRampMesh(r));
    }

    // 8. Static Track Hazards (Sandbox water puddles & Garage rainbow oil slicks)
    for (const h of geo.staticHazards) {
      const hazMat = h.type === "puddle"
        ? new THREE.MeshStandardMaterial({ color: 0x1e3a4c, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.86 })
        : new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.06, metalness: 0.85, emissive: 0x2e1065, emissiveIntensity: 0.25 });
      const disc = new THREE.Mesh(sharedGeo.cyl, hazMat);
      disc.position.set(h.x, 1.35, h.y);
      disc.scale.set(h.radius * 2.1, 0.5, h.radius * 1.75);
      disc.receiveShadow = true;
      this.trackGroup.add(disc);
    }

    // 9. Theme Signature 3D Props (Basketball hoop, sand bucket & shovel, floor jack, drain pipes, planters, bushes)
    for (const p of (trackDef.props || [])) {
      this.trackGroup.add(createPropMesh(p));
    }

    // 10. Backyard Diorama Perimeter Fence, Shed & Workbench
    this.trackGroup.add(buildDioramaPerimeter(theme));

    // 11. Glowing 3D Weapon Crates
    const crateColors = [0xf97316, 0x3b82f6, 0x22c55e, 0xeab308];
    crates.forEach((c, idx) => {
      const mesh = createWeaponCrateMesh(crateColors[idx % crateColors.length]);
      mesh.position.set(c.x, 13, c.y);
      this.dynamicGroup.add(mesh);
      this.crateMeshes.push(mesh);
    });
  }

  syncAndRender(game) {
    const t = game.time || 0;

    // 1. Sync Cars
    for (const car of game.cars) {
      let mesh = this.carMeshes.get(car.id);
      if (!mesh) {
        mesh = createRCCarMesh(car.def);
        this.dynamicGroup.add(mesh);
        this.carMeshes.set(car.id, mesh);
      }
      mesh.position.set(car.x, 0.9 + car.z * 0.65, car.y);
      mesh.rotation.y = -car.angle;

      // Subtle dynamic body pitch on jumps & roll on drifts!
      const ud = mesh.userData;
      const spd = Math.hypot(car.vx, car.vy);
      const targetRoll = car.drifting ? (car.steerVisual || 0) * 0.14 : (car.steerVisual || 0) * 0.05;
      const targetPitch = car.z > 2 ? Math.max(-0.28, Math.min(0.28, -car.vz * 0.0014)) : (car.nitroActive ? -0.05 : 0);
      ud.bodyGroup.rotation.x += (targetRoll - ud.bodyGroup.rotation.x) * 0.2;
      ud.bodyGroup.rotation.z += (targetPitch - ud.bodyGroup.rotation.z) * 0.2;

      // Spin & steer knobby wheels
      ud.wheelSpin -= spd * 0.0042;
      for (const w of ud.wheels) w.rotation.z = ud.wheelSpin;
      for (const fp of ud.frontPivots) fp.rotation.y = -(car.steerVisual || 0) * 0.5;

      // Whip antenna sway
      if (ud.antennaGroup) {
        ud.antennaGroup.rotation.z = -Math.min(0.35, spd * 0.0006) + Math.sin(t * 11 + car.id) * 0.06;
        ud.antennaGroup.rotation.x = (car.steerVisual || 0) * 0.22;
      }

      // Brake lights
      ud.brakeMat.emissiveIntensity = (car.braking || car.drifting) ? 2.2 : 0.45;

      // Volumetric blue Nitro exhaust flames
      ud.nitroGroup.visible = !!car.nitroActive;
      if (car.nitroActive) {
        const flick = 0.85 + Math.sin(t * 48 + car.id) * 0.28;
        ud.nitroGroup.scale.set(flick, 0.9 + Math.random() * 0.25, 0.9 + Math.random() * 0.25);
      }

      // Golden Turbo Ram Shield Dome
      ud.ramShield.visible = car.ramTimer > 0;
      if (car.ramTimer > 0) {
        ud.ramShield.rotation.y = t * 2.5;
      }
    }

    // 2. Sync Crates (hover bob + gentle spin)
    for (let i = 0; i < game.crates.length; i++) {
      const c = game.crates[i];
      const m = this.crateMeshes[i];
      if (!m) continue;
      m.visible = c.active;
      if (c.active) {
        m.position.set(c.x, 14 + Math.sin(t * 3.5 + i) * 3.2, c.y);
        m.rotation.y = t * 1.4 + i;
      }
    }

    // 3. Sync 3D Rockets
    while (this.rocketMeshes.length < game.projectiles.length) {
      const rm = createRocketMesh();
      this.dynamicGroup.add(rm);
      this.rocketMeshes.push(rm);
    }
    for (let i = 0; i < this.rocketMeshes.length; i++) {
      const rm = this.rocketMeshes[i];
      const r = game.projectiles[i];
      if (r) {
        rm.visible = true;
        rm.position.set(r.x, 18, r.y);
        rm.rotation.y = -r.angle;
      } else {
        rm.visible = false;
      }
    }

    // 4. Sync 3D Oil Slicks
    while (this.oilMeshes.length < game.oils.length) {
      const om = new THREE.Mesh(
        sharedGeo.cyl,
        new THREE.MeshStandardMaterial({ color: 0x0f1118, roughness: 0.05, metalness: 0.55, transparent: true, opacity: 0.92 })
      );
      om.receiveShadow = true;
      this.dynamicGroup.add(om);
      this.oilMeshes.push(om);
    }
    for (let i = 0; i < this.oilMeshes.length; i++) {
      const om = this.oilMeshes[i];
      const o = game.oils[i];
      if (o) {
        om.visible = true;
        om.position.set(o.x, 1.35, o.y);
        om.scale.set(o.radius * 2.1, 0.55, o.radius * 1.8);
      } else {
        om.visible = false;
      }
    }

    // 5. Sync 3D Bumper Mines
    while (this.mineMeshes.length < game.mines.length) {
      const mm = createMineMesh();
      this.dynamicGroup.add(mm);
      this.mineMeshes.push(mm);
    }
    for (let i = 0; i < this.mineMeshes.length; i++) {
      const mm = this.mineMeshes[i];
      const m = game.mines[i];
      if (m) {
        mm.visible = true;
        mm.position.set(m.x, 1.2, m.y);
        mm.userData.ledMat.emissiveIntensity = Math.sin(t * 14 + i) > 0 ? 2.6 : 0.25;
      } else {
        mm.visible = false;
      }
    }

    // 6. Sync 3D Shockwaves
    while (this.shockwaveMeshes.length < game.shockwaves.length) {
      const sm = new THREE.Mesh(
        sharedGeo.torus,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      sm.rotation.x = Math.PI / 2;
      this.dynamicGroup.add(sm);
      this.shockwaveMeshes.push(sm);
    }
    for (let i = 0; i < this.shockwaveMeshes.length; i++) {
      const sm = this.shockwaveMeshes[i];
      const sw = game.shockwaves[i];
      if (sw) {
        sm.visible = true;
        sm.position.set(sw.x, 14, sw.y);
        sm.scale.set(sw.r, sw.r, sw.r * 0.5);
        sm.material.opacity = Math.max(0, 1 - sw.r / sw.maxR) * 0.9;
      } else {
        sm.visible = false;
      }
    }

    // 7. Sync Instanced 3D Skid Marks
    const skidCount = Math.min(game.skids.length, this.maxSkids);
    this.skidInst.count = skidCount;
    for (let i = 0; i < skidCount; i++) {
      const sk = game.skids[i];
      this._dummy.position.set(sk.x, 1.32, sk.y);
      this._dummy.rotation.set(-Math.PI / 2, 0, 0);
      this._dummy.scale.set(7.5, 7.5, 1);
      this._dummy.updateMatrix();
      this.skidInst.setMatrixAt(i, this._dummy.matrix);
    }
    if (skidCount > 0) this.skidInst.instanceMatrix.needsUpdate = true;

    // 8. Sync Instanced 3D Particles (billowing smoke, explosions, dirt clouds, drift sparks)
    const pCount = Math.min(game.particles.length, this.maxParticles);
    this.particleInst.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const p = game.particles[i];
      const alpha = Math.max(0.05, p.life / p.maxLife);
      const sz = ((p.r || 5) * 2.1) * (0.85 + (1 - alpha) * 1.15);
      const py = p.y3d !== undefined ? p.y3d : (8 + (1 - alpha) * 26);
      this._dummy.position.set(p.x, py, p.y);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(sz, sz, sz);
      this._dummy.updateMatrix();
      this.particleInst.setMatrixAt(i, this._dummy.matrix);
      this._color.set(p.color || "#ffffff");
      this.particleInst.setColorAt(i, this._color);
    }
    if (pCount > 0) {
      this.particleInst.instanceMatrix.needsUpdate = true;
      if (this.particleInst.instanceColor) this.particleInst.instanceColor.needsUpdate = true;
    }

    // 9. Elevated 3/4 Miniature Diorama Camera (~47 deg pitch, FOV ~39 deg)
    const targetX = game.cam.x;
    const targetZ = game.cam.y;
    const shakeX = game.shake > 0.3 ? (Math.random() - 0.5) * game.shake * 1.6 : 0;
    const shakeZ = game.shake > 0.3 ? (Math.random() - 0.5) * game.shake * 1.6 : 0;

    // Slightly wider pull-back on narrow mobile landscape so player sees turns clearly
    const isShortPhone = window.innerHeight < 460;
    // Pulled back ~24% (same 3/4 pitch) so more track and upcoming corners are visible, esp. phone landscape
    const camDistY = isShortPhone ? 384 : 403;
    const camDistZ = isShortPhone ? 409 : 434;

    // Centered laterally (no X skew) so left/right steering reads true on screen; look-ahead comes from game.cam velocity lead.
    this.camera.position.set(targetX + shakeX, camDistY, targetZ + camDistZ + shakeZ);
    this.camera.lookAt(targetX, 10, targetZ - 12);

    const targetFov = (game.player && game.player.nitroActive) ? 43 : 39;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * 0.14;
      this.camera.updateProjectionMatrix();
    }

    // Keep sun shadow frustum centered around active play area for crisp shadows!
    this.sunLight.position.set(targetX - 360, 620, targetZ - 260);
    this.sunLight.target.position.set(targetX, 0, targetZ);
    this.sunLight.target.updateMatrixWorld();

    // 10. Render 3D Scene!
    this.renderer.render(this.scene, this.camera);

    // 11. Project Floating World Callouts onto Screen
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = 0; i < this.calloutPool.length; i++) {
      const el = this.calloutPool[i];
      const c = game.callouts[i];
      if (!c) {
        el.style.display = "none";
        continue;
      }
      this._projVec.set(c.x, 38 + (1 - c.life / c.maxLife) * 34, c.y);
      this._projVec.project(this.camera);
      if (this._projVec.z > 1) {
        el.style.display = "none";
        continue;
      }
      const sx = (this._projVec.x * 0.5 + 0.5) * w;
      const sy = (-this._projVec.y * 0.5 + 0.5) * h;
      el.style.display = "block";
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
      el.style.color = c.color || "#fbbf24";
      el.style.opacity = Math.min(1, (c.life / c.maxLife) * 1.6).toFixed(2);
      el.textContent = c.text;
    }
  }

  getStats() {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }
}
