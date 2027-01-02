// Overdrive 3D — Sculpted Miniature RC Combat Vehicles & Sunlit Garage Turntable
import * as THREE from "../lib/three.module.min.js?v=20270101a";
import { getCarbonFiberTexture, getTurntableConcreteTexture } from "./textures3d.js?v=20270101a";
import { mergeStaticMeshes, markDynamic } from "./merge3d.js?v=20270101a";
import { prepareCustomization, applyCarCustomization } from "./custom3d.js?v=20270101a";

export { applyCarCustomization };

// Shared geometries for low draw calls & smooth mobile/desktop FPS
const sharedGeo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  cylLow: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  sphere: new THREE.SphereGeometry(0.5, 14, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 12),
  torus: new THREE.TorusGeometry(0.5, 0.12, 8, 18),
};

const matCache = new Map();
function stdMat(key, opts) {
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial(opts);
  matCache.set(key, m);
  return m;
}

function addPart(parent, geo, mat, pos, scale, rot = null, cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

const wheelMergedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.32 });

const sharedCarGeometries = new Set(Object.values(sharedGeo));

/**
 * Dispose per-car geometries and materials of a removed RC car mesh.
 * Shared geometries, cached materials (matCache, wheelMergedMat) and cached textures are kept.
 */
export function disposeCarMesh(root) {
  if (!root) return;
  const sharedMats = new Set(matCache.values());
  sharedMats.add(wheelMergedMat);
  const geos = new Set();
  const mats = new Set();
  root.traverse((o) => {
    if (o.geometry && !sharedCarGeometries.has(o.geometry)) geos.add(o.geometry);
    const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of list) if (!sharedMats.has(m)) mats.add(m);
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

// Sculpted knobby RC rubber wheel with tread lugs & rim accent
function createKnobbyWheel(radius, width, rimColor, knobby = true) {
  const wheelGroup = new THREE.Group();
  const rubberMat = stdMat("rubber_tire", { color: 0x1b1e23, roughness: 0.92, metalness: 0.05 });
  const treadMat = stdMat("rubber_tread", { color: 0x14171b, roughness: 0.96, metalness: 0.04 });
  const rimDarkMat = stdMat("rim_dark", { color: 0x262b33, roughness: 0.35, metalness: 0.7 });
  const rimAccentMat = stdMat(`rim_${rimColor}`, { color: rimColor, roughness: 0.28, metalness: 0.75 });
  const hubMat = stdMat("hub_silver", { color: 0xd4dae2, roughness: 0.25, metalness: 0.9 });

  // Main tire cylinder (axis along Z)
  const tire = new THREE.Mesh(sharedGeo.cyl, rubberMat);
  tire.rotation.x = Math.PI / 2;
  tire.scale.set(radius * 2, width, radius * 2);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheelGroup.add(tire);

  // Molded knobby tread blocks around circumference
  const lugCount = knobby ? 6 : 0;
  const lugH = knobby ? radius * 0.14 : radius * 0.05;
  const lugW = knobby ? radius * 0.28 : radius * 0.22;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    const lug = new THREE.Mesh(sharedGeo.box, treadMat);
    const r = radius + lugH * 0.35;
    lug.position.set(Math.cos(a) * r, Math.sin(a) * r, (i % 2 === 0 ? 1 : -1) * width * 0.16);
    lug.rotation.z = a;
    lug.scale.set(lugH * 1.1, lugW, width * 0.56);
    lug.castShadow = true;
    wheelGroup.add(lug);
  }

  // Rim outer ring & recessed spokes
  const rim = new THREE.Mesh(sharedGeo.cylLow, rimDarkMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(radius * 1.24, width * 1.03, radius * 1.24);
  wheelGroup.add(rim);

  const ring = new THREE.Mesh(sharedGeo.torus, rimAccentMat);
  ring.position.z = width * 0.5;
  ring.scale.set(radius * 1.12, radius * 1.12, radius * 0.85);
  wheelGroup.add(ring);

  const ringIn = ring.clone();
  ringIn.position.z = -width * 0.5;
  wheelGroup.add(ringIn);

  // Center wheel nut
  const nut = new THREE.Mesh(sharedGeo.cylLow, hubMat);
  nut.rotation.x = Math.PI / 2;
  nut.scale.set(radius * 0.38, width * 1.12, radius * 0.38);
  wheelGroup.add(nut);

  // Batch tire, tread lugs, rim, rings & nut into ONE vertex-colored mesh (still spins as a unit)
  wheelGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeStaticMeshes(wheelGroup, { collapseAll: true, material: wheelMergedMat });
  return wheelGroup;
}

// Roof-mounted combat rocket pod (Stinger / Volt)
function createRocketPod(twinCyl = false) {
  const g = new THREE.Group();
  const housingMat = stdMat("pod_gunmetal", { color: 0x22262e, roughness: 0.42, metalness: 0.65 });
  const tipMat = stdMat("rocket_tip_red", { color: 0xef4444, roughness: 0.25, metalness: 0.3, emissive: 0x450a0a, emissiveIntensity: 0.4 });
  const railMat = stdMat("pod_steel", { color: 0x64748b, roughness: 0.3, metalness: 0.8 });

  // Swivel mount base
  addPart(g, sharedGeo.cylLow, railMat, [0, 0.8, 0], [5.5, 1.8, 5.5]);

  if (twinCyl) {
    // Volt: twin cylindrical rocket pods side-by-side
    for (const s of [-1, 1]) {
      addPart(g, sharedGeo.cyl, housingMat, [0, 4.2, s * 3.6], [4.8, 12.5, 4.8], [0, 0, Math.PI / 2]);
      addPart(g, sharedGeo.cone, tipMat, [6.8, 4.2, s * 3.6], [3.6, 3.2, 3.6], [0, 0, -Math.PI / 2]);
      addPart(g, sharedGeo.cylLow, railMat, [-6.5, 4.2, s * 3.6], [3.6, 1.2, 3.6], [0, 0, Math.PI / 2]);
    }
  } else {
    // Stinger: rectangular 6-tube micro-rocket box with bright red warheads
    addPart(g, sharedGeo.box, housingMat, [0, 4.2, 0], [12.5, 5.2, 9.6]);
    addPart(g, sharedGeo.box, railMat, [0, 6.9, 0], [10.5, 0.8, 7.6]);
    for (const row of [-1.2, 1.2]) {
      for (const col of [-2.8, 0, 2.8]) {
        addPart(g, sharedGeo.cone, tipMat, [6.8, 4.2 + row, col], [1.9, 2.2, 1.9], [0, 0, -Math.PI / 2]);
      }
    }
  }
  return g;
}

// Roof-mounted armored combat turret (Brawler / Sledge)
function createTurretPod() {
  const g = new THREE.Group();
  const housingMat = stdMat("pod_gunmetal", { color: 0x262b33, roughness: 0.4, metalness: 0.72 });
  const barrelMat = stdMat("turret_barrel", { color: 0x475569, roughness: 0.25, metalness: 0.88 });
  const sightMat = stdMat("turret_sight", { color: 0xf59e0b, emissive: 0x92400e, emissiveIntensity: 0.5, roughness: 0.2 });

  addPart(g, sharedGeo.cylLow, housingMat, [0, 1.2, 0], [6.8, 2.4, 6.8]);
  addPart(g, sharedGeo.box, housingMat, [-0.5, 4.4, 0], [11.5, 4.8, 9.2]);
  // Twin heavy barrels
  addPart(g, sharedGeo.cylLow, barrelMat, [9.2, 4.6, -2.0], [1.7, 11.5, 1.7], [0, 0, Math.PI / 2]);
  addPart(g, sharedGeo.cylLow, barrelMat, [9.2, 4.6, 2.0], [1.7, 11.5, 1.7], [0, 0, Math.PI / 2]);
  // Muzzle brakes
  addPart(g, sharedGeo.cylLow, housingMat, [14.8, 4.6, -2.0], [2.4, 2.0, 2.4], [0, 0, Math.PI / 2]);
  addPart(g, sharedGeo.cylLow, housingMat, [14.8, 4.6, 2.0], [2.4, 2.0, 2.4], [0, 0, Math.PI / 2]);
  // Target optic lens
  addPart(g, sharedGeo.box, sightMat, [5.4, 5.4, 0], [1.0, 1.4, 2.0]);
  return g;
}

// Build complete sculpted 3D RC Car mesh matching cars_roster_sheet.png
// Car faces +X, Y is up, Z is right/left
export function createRCCarMesh(carDef, custom = null) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  const paintMats = []; // body materials recolored by Custom Paint & Liveries

  const primaryMat = new THREE.MeshStandardMaterial({
    color: carDef.primary,
    roughness: carDef.bodyType === "monster" ? 0.42 : 0.24,
    metalness: carDef.bodyType === "trophy" ? 0.48 : 0.28,
  });
  paintMats.push(primaryMat);
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: carDef.secondary,
    roughness: 0.3,
    metalness: 0.35,
  });
  const chassisMat = stdMat("rc_chassis", { color: 0x1a1d22, roughness: 0.65, metalness: 0.45 });
  const cageMat = stdMat("rc_cage", { color: 0x1e222a, roughness: 0.45, metalness: 0.55 });
  const glassMat = stdMat("rc_glass", { color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
  const chromeMat = stdMat("rc_chrome", { color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const headlightMat = stdMat("rc_headlight", { color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 1.4, roughness: 0.1 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.6, roughness: 0.2 });

  const type = carDef.bodyType;
  let wheelR = 8.6, wheelW = 6.8, wheelX = 16.8, wheelZ = 14.8, knobby = true;
  let podY = 17.5, podX = -2;

  if (type === "monster") {
    wheelR = 11.0; wheelW = 9.2; wheelX = 17.5; wheelZ = 17.2; knobby = true;
  } else if (type === "truggy") {
    wheelR = 7.6; wheelW = 6.4; wheelX = 17.6; wheelZ = 14.4; knobby = true;
  } else if (type === "van") {
    wheelR = 8.8; wheelW = 7.0; wheelX = 17.4; wheelZ = 14.8; knobby = true;
  } else if (type === "coupe") {
    wheelR = 7.0; wheelW = 5.8; wheelX = 17.2; wheelZ = 13.6; knobby = false;
  } else if (type === "trophy") {
    wheelR = 9.2; wheelW = 7.4; wheelX = 17.2; wheelZ = 15.4; knobby = true;
  } else if (type === "viper") {
    wheelR = 6.8; wheelW = 6.2; wheelX = 17.4; wheelZ = 13.8; knobby = false;
  } else if (type === "kodiak") {
    wheelR = 11.4; wheelW = 8.6; wheelX = 17.8; wheelZ = 17.6; knobby = true;
  } else if (type === "hornet") {
    wheelR = 7.4; wheelW = 6.0; wheelX = 18.2; wheelZ = 17.4; knobby = false;
  } else if (type === "phantom") {
    wheelR = 7.2; wheelW = 6.4; wheelX = 17.4; wheelZ = 14.2; knobby = false;
  }

  // Lower RC chassis tub & suspension A-arms
  const rideY = wheelR * 0.88;
  addPart(bodyGroup, sharedGeo.box, chassisMat, [0, rideY - 1.5, 0], [38, 4.2, 16]);

  // Suspension A-arms & coilover shocks
  const shockColor = type === "trophy" ? 0xeab308 : type === "buggy" ? 0xef4444 : 0x64748b;
  const shockMat = stdMat(`shock_${shockColor}`, { color: shockColor, roughness: 0.35, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, chassisMat, [sx * wheelX * 0.85, rideY - 1.2, sz * wheelZ * 0.52], [4.5, 1.8, wheelZ * 0.68]);
      // Angled coilover strut
      addPart(bodyGroup, sharedGeo.cylLow, shockMat, [sx * wheelX * 0.78, rideY + 3.4, sz * wheelZ * 0.55], [2.2, 8.2, 2.2], [sz * 0.48, 0, 0]);
    }
  }

  // === BODY SCULPTING PER CAR ===
  if (type === "buggy") {
    // STINGER: Yellow & red dune buggy, open roll cage, red-tipped roof rocket pod
    addPart(bodyGroup, sharedGeo.box, primaryMat, [7, rideY + 3.2, 0], [22, 4.8, 17.5], [0, 0, -0.14]);
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [-7, rideY + 4.4, 0], [20, 6.2, 19.5]);
    // Side red/yellow angled flank panels
    addPart(bodyGroup, sharedGeo.box, primaryMat, [2, rideY + 3.5, 9.2], [20, 4.2, 2.2], [0, 0.08, -0.05]);
    addPart(bodyGroup, sharedGeo.box, primaryMat, [2, rideY + 3.5, -9.2], [20, 4.2, 2.2], [0, -0.08, -0.05]);
    // Front bumper & skid
    addPart(bodyGroup, sharedGeo.box, cageMat, [22, rideY + 0.8, 0], [4.5, 3.2, 16]);
    // Yellow roof plate & tubular black roll cage
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-3, rideY + 13.5, 0], [16, 1.8, 14.5]);
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [7, rideY + 9.2, sz * 6.8], [1.6, 11.5, 1.6], [0, 0, 0.46]);
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [-12, rideY + 9.2, sz * 6.8], [1.6, 11.0, 1.6], [0, 0, -0.35]);
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [-2.5, rideY + 13.2, sz * 7.2], [1.6, 18.0, 1.6], [0, 0, Math.PI / 2]);
    }
    // Cockpit seat
    addPart(bodyGroup, sharedGeo.box, glassMat, [-4, rideY + 7.2, 0], [7, 5.5, 10]);
    podY = rideY + 14.4; podX = -3;
    const pod = createRocketPod(false);
    pod.position.set(podX, podY, 0);
    bodyGroup.add(pod);
  } else if (type === "monster") {
    // BRAWLER: Lifted olive-green monster pickup, black hood stripe, bullbar, roof turret
    addPart(bodyGroup, sharedGeo.box, primaryMat, [2, rideY + 5.6, 0], [46, 7.6, 23]);
    // Matte-black center hood stripe
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [16, rideY + 9.6, 0], [15, 0.7, 9.5]);
    // Pickup cab
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-2, rideY + 13.2, 0], [20, 8.2, 20.5]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [7.8, rideY + 13.0, 0], [1.8, 6.2, 18.2], [0, 0, 0.25]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [-2, rideY + 13.0, 0], [16.5, 5.6, 21.0]);
    // Pickup bed interior
    addPart(bodyGroup, sharedGeo.box, chassisMat, [-16, rideY + 9.2, 0], [11.5, 2.2, 18.2]);
    // Heavy front grille & tubular bullbar
    addPart(bodyGroup, sharedGeo.box, chassisMat, [25.2, rideY + 5.2, 0], [1.4, 5.4, 17]);
    addPart(bodyGroup, sharedGeo.box, cageMat, [26.8, rideY + 3.2, 0], [3.5, 4.2, 21]);
    addPart(bodyGroup, sharedGeo.cylLow, cageMat, [27.5, rideY + 6.4, 0], [1.6, 17, 1.6], [Math.PI / 2, 0, 0]);
    const pod = createTurretPod();
    pod.position.set(-2, rideY + 17.4, 0);
    bodyGroup.add(pod);
  } else if (type === "truggy") {
    // WASP: Sleek low-slung orange & matte-black street truggy, wide splitter, chrome side exhausts, GT wing
    addPart(bodyGroup, sharedGeo.box, primaryMat, [4, rideY + 3.2, 0], [42, 4.6, 17.5], [0, 0, -0.04]);
    addPart(bodyGroup, sharedGeo.box, primaryMat, [19, rideY + 2.2, 0], [12, 3.2, 13.5], [0, 0, -0.14]);
    // Wide black F1-style front splitter
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [25.5, rideY + 0.6, 0], [7.5, 1.8, 30]);
    // Matte-black canopy & side pods
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [-5, rideY + 5.8, 0], [28, 4.2, 19.5]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [-1, rideY + 8.6, 0], [17, 4.6, 13.8]);
    // Twin chrome side exhaust pipes
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.cylLow, chromeMat, [-7, rideY + 4.4, sz * 10.6], [1.9, 13.5, 1.9], [0, 0, Math.PI / 2]);
      addPart(bodyGroup, sharedGeo.cylLow, chromeMat, [-7, rideY + 2.6, sz * 10.6], [1.6, 11.5, 1.6], [0, 0, Math.PI / 2]);
    }
    // Wide rear GT wing
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [-22.5, rideY + 12.2, 0], [6.5, 1.2, 27]);
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, secondaryMat, [-22.5, rideY + 12.0, sz * 13.8], [7.8, 4.8, 1.0]);
      addPart(bodyGroup, sharedGeo.box, cageMat, [-21, rideY + 8.6, sz * 6.5], [2.2, 6.8, 1.2]);
    }
  } else if (type === "van") {
    // SLEDGE: Heavy steel-blue & yellow-stripe armored short-course SUV/van with roof rack + heavy turret
    addPart(bodyGroup, sharedGeo.box, primaryMat, [0, rideY + 5.6, 0], [49, 7.8, 22.5]);
    // Full SUV greenhouse
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-5, rideY + 12.8, 0], [34, 7.8, 20.6]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [11.6, rideY + 12.6, 0], [1.8, 5.8, 18.4], [0, 0, 0.22]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [-5, rideY + 12.6, 0], [29, 5.2, 21.1]);
    // Bold yellow racing stripes on hood & sides
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [17.5, rideY + 9.7, -2.6], [13, 0.6, 2.6]);
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [17.5, rideY + 9.7, 2.6], [13, 0.6, 2.6]);
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, secondaryMat, [-2, rideY + 6.0, sz * 11.4], [38, 2.2, 0.6]);
    }
    // Front armored push bar
    addPart(bodyGroup, sharedGeo.box, cageMat, [25.6, rideY + 3.4, 0], [3.6, 4.4, 21]);
    // Black tubular roof rack
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [-5, rideY + 18.0, sz * 8.6], [1.2, 30, 1.2], [0, 0, Math.PI / 2]);
    }
    for (const sx of [-19, -5, 9]) {
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [sx, rideY + 18.0, 0], [1.2, 17.5, 1.2], [Math.PI / 2, 0, 0]);
    }
    const pod = createTurretPod();
    pod.position.set(-4, rideY + 17.2, 0);
    bodyGroup.add(pod);
  } else if (type === "coupe") {
    // APEX: Matte carbon-fiber & electric-cyan low drift coupe with wide GT wing & cyan accents
    const carbonMat = new THREE.MeshStandardMaterial({
      map: getCarbonFiberTexture(),
      roughness: 0.28,
      metalness: 0.42,
    });
    paintMats.push(carbonMat); // Apex upper body is carbon; paint recolors it too
    // Lower cyan aero body & side skirts
    addPart(bodyGroup, sharedGeo.box, primaryMat, [0, rideY + 2.4, 0], [49, 4.0, 23.5]);
    // Sculpted carbon hood & upper body
    addPart(bodyGroup, sharedGeo.box, carbonMat, [1, rideY + 5.2, 0], [45, 3.8, 21.6]);
    // Sleek coupe cabin
    addPart(bodyGroup, sharedGeo.box, carbonMat, [-4, rideY + 9.8, 0], [22, 5.4, 17.6]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [6.5, rideY + 9.5, 0], [2.4, 4.8, 16.0], [0, 0, 0.48]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [-4, rideY + 9.5, 0], [17, 4.2, 18.1]);
    // Cyan front splitter & rear diffuser
    addPart(bodyGroup, sharedGeo.box, primaryMat, [25.2, rideY + 1.0, 0], [4.2, 1.4, 24.5]);
    // Wide GT wing with cyan endplates
    addPart(bodyGroup, sharedGeo.box, carbonMat, [-22.5, rideY + 11.4, 0], [5.8, 1.0, 25]);
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, primaryMat, [-22.5, rideY + 11.2, sz * 12.8], [6.8, 4.2, 1.0]);
      addPart(bodyGroup, sharedGeo.box, cageMat, [-21, rideY + 8.0, sz * 6.5], [2.0, 6.2, 1.0]);
    }
  } else if (type === "viper") {
    // VIPER: Lime-green & carbon-fiber low-slung RC touring coupe, wide arches, swan-neck GT wing
    const carbonMat = new THREE.MeshStandardMaterial({ map: getCarbonFiberTexture(), roughness: 0.3, metalness: 0.42 });
    const limeGlass = stdMat("viper_glass", { color: 0x0b1a12, roughness: 0.1, metalness: 0.85 });
    // Low wide floor pan & side skirts
    addPart(bodyGroup, sharedGeo.box, carbonMat, [0, rideY + 1.2, 0], [52, 2.2, 25.5]);
    // Sculpted lime lower body with tapered nose
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-1, rideY + 3.4, 0], [48, 3.6, 23.2]);
    addPart(bodyGroup, sharedGeo.box, primaryMat, [19, rideY + 2.8, 0], [12, 2.8, 19.5], [0, 0, -0.16]);
    addPart(bodyGroup, sharedGeo.sphere, primaryMat, [24.5, rideY + 2.6, 0], [6, 3.2, 17]);
    // Carbon hood with twin vents & roof
    addPart(bodyGroup, sharedGeo.box, carbonMat, [14, rideY + 5.2, 0], [17, 0.9, 15.5], [0, 0, -0.1]);
    for (const sz of [-1, 1]) addPart(bodyGroup, sharedGeo.box, chassisMat, [13, rideY + 5.7, sz * 4.2], [6, 0.4, 2.2]);
    // Fastback cabin
    addPart(bodyGroup, sharedGeo.sphere, primaryMat, [-3, rideY + 6.2, 0], [25, 8.4, 18.4]);
    addPart(bodyGroup, sharedGeo.box, limeGlass, [5.2, rideY + 7.0, 0], [5.5, 3.6, 15.6], [0, 0, 0.62]);
    addPart(bodyGroup, sharedGeo.box, limeGlass, [-11, rideY + 7.2, 0], [5.5, 3.2, 15.2], [0, 0, -0.55]);
    for (const sz of [-1, 1]) addPart(bodyGroup, sharedGeo.box, limeGlass, [-3, rideY + 7.4, sz * 8.6], [13, 3.0, 0.8]);
    // Flared wheel arches
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.sphere, primaryMat, [sx * wheelX, rideY + 3.6, sz * 11.4], [17, 6.2, 4.2]);
    }
    // Lime front splitter with carbon lip & canards
    addPart(bodyGroup, sharedGeo.box, carbonMat, [26.2, rideY + 0.4, 0], [5.5, 1.2, 26.5]);
    // Rear diffuser
    addPart(bodyGroup, sharedGeo.box, carbonMat, [-25.5, rideY + 1.4, 0], [3.5, 2.6, 22]);
    // Swan-neck GT wing on carbon pylons
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-23, rideY + 12.4, 0], [6.2, 1.1, 27], [0, 0, 0.08]);
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, carbonMat, [-23, rideY + 12.2, sz * 13.6], [7.4, 4.6, 1.0]);
      addPart(bodyGroup, sharedGeo.box, carbonMat, [-20.5, rideY + 9.4, sz * 5.5], [1.6, 6.4, 1.2], [0, 0, -0.5]);
    }
    // Side exhaust tips
    for (const sz of [-1, 1]) addPart(bodyGroup, sharedGeo.cylLow, chromeMat, [-22, rideY + 3.0, sz * 7.5], [2.2, 4, 2.2], [0, 0, Math.PI / 2]);
  } else if (type === "kodiak") {
    // KODIAK: Lifted burnt-orange & matte-black RC desert trophy truck, long-travel shocks, roof light bar
    const matteBlack = stdMat("kodiak_matte", { color: 0x1c1c1f, roughness: 0.82, metalness: 0.18 });
    const lampMat = stdMat("kodiak_lamp", { color: 0xfff7d6, emissive: 0xfde68a, emissiveIntensity: 1.2, roughness: 0.15 });
    // High chassis tub
    addPart(bodyGroup, sharedGeo.box, primaryMat, [0, rideY + 4.6, 0], [50, 6.4, 22.5]);
    // Bulging fenders over big tires
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.sphere, primaryMat, [sx * wheelX, rideY + 6.2, sz * 11.6], [22, 9.5, 7.5]);
    }
    // Long hood with matte-black power bulge
    addPart(bodyGroup, sharedGeo.box, primaryMat, [15, rideY + 8.6, 0], [20, 2.6, 18.5], [0, 0, -0.06]);
    addPart(bodyGroup, sharedGeo.box, matteBlack, [15, rideY + 10.0, 0], [13, 1.6, 8.5], [0, 0, -0.06]);
    // Cab with black roof
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-3, rideY + 12.4, 0], [18, 8.4, 19.5]);
    addPart(bodyGroup, sharedGeo.box, matteBlack, [-3.5, rideY + 16.8, 0], [17, 1.4, 19.8]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [5.8, rideY + 12.8, 0], [1.6, 5.8, 17.2], [0, 0, 0.28]);
    addPart(bodyGroup, sharedGeo.box, glassMat, [-3, rideY + 12.8, 0], [14, 5.2, 20.0]);
    // Open truck bed with black bed liner & spare tire
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-18, rideY + 8.4, 0], [13, 4.2, 21.5]);
    addPart(bodyGroup, sharedGeo.box, matteBlack, [-18, rideY + 10.2, 0], [11, 1.0, 17.5]);
    const spare = new THREE.Mesh(sharedGeo.cyl, stdMat("rubber_tire", { color: 0x1b1e23, roughness: 0.92, metalness: 0.05 }));
    spare.position.set(-18, rideY + 12.6, 0);
    spare.scale.set(9.5, 3.4, 9.5);
    spare.castShadow = true;
    bodyGroup.add(spare);
    // Heavy front bumper with skid plate & winch
    addPart(bodyGroup, sharedGeo.box, matteBlack, [26.5, rideY + 3.6, 0], [4.2, 4.6, 23]);
    addPart(bodyGroup, sharedGeo.box, chromeMat, [27.2, rideY + 1.0, 0], [6, 1.2, 16], [0, 0, 0.25]);
    addPart(bodyGroup, sharedGeo.cylLow, chromeMat, [28.4, rideY + 5.0, 0], [3.2, 6, 3.2], [Math.PI / 2, 0, 0]);
    // Roof light bar with four round lamps
    addPart(bodyGroup, sharedGeo.box, matteBlack, [4.5, rideY + 18.6, 0], [3.2, 2.2, 17]);
    for (const sz of [-6.3, -2.1, 2.1, 6.3]) addPart(bodyGroup, sharedGeo.cylLow, lampMat, [6.2, rideY + 18.6, sz], [3.2, 0.8, 3.2], [0, 0, Math.PI / 2], false, false);
    // Exposed long-travel rear bypass shocks
    for (const sz of [-1, 1]) addPart(bodyGroup, sharedGeo.cylLow, chromeMat, [-19, rideY + 6.5, sz * 9.2], [1.8, 14, 1.8], [sz * 0.35, 0, 0.3]);
  } else if (type === "hornet") {
    // HORNET: Cobalt-blue & gold open-wheel RC formula buggy, pointed nose, halo, exposed suspension
    const goldMat = secondaryMat;
    const haloMat = stdMat("hornet_halo", { color: 0x111827, roughness: 0.4, metalness: 0.6 });
    // Flat floor & narrow monocoque tub
    addPart(bodyGroup, sharedGeo.box, haloMat, [0, rideY - 0.2, 0], [46, 1.4, 14]);
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-2, rideY + 3.0, 0], [34, 5.2, 12.5]);
    // Pointed nose cone with gold tip
    addPart(bodyGroup, sharedGeo.box, primaryMat, [17, rideY + 2.4, 0], [12, 3.6, 8.5], [0, 0, -0.08]);
    addPart(bodyGroup, sharedGeo.cone, goldMat, [26.5, rideY + 2.0, 0], [5.2, 9, 5.2], [0, 0, -Math.PI / 2]);
    // Front wing with gold endplates
    addPart(bodyGroup, sharedGeo.box, goldMat, [24.5, rideY + 0.6, 0], [6.5, 1.0, 33]);
    addPart(bodyGroup, sharedGeo.box, primaryMat, [22.8, rideY + 1.8, 0], [2.4, 1.2, 31]);
    for (const sz of [-1, 1]) addPart(bodyGroup, sharedGeo.box, primaryMat, [24.5, rideY + 1.8, sz * 16.6], [7.5, 3.6, 1.0]);
    // Sculpted side pods with gold intakes
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.sphere, primaryMat, [-5, rideY + 3.2, sz * 7.6], [20, 5.4, 5.6]);
      addPart(bodyGroup, sharedGeo.box, goldMat, [4.6, rideY + 3.2, sz * 7.8], [0.8, 3.4, 4.2]);
      addPart(bodyGroup, sharedGeo.box, goldMat, [-4, rideY + 5.9, sz * 7.6], [14, 0.5, 1.6]);
    }
    // Gold engine spine / airbox behind cockpit
    addPart(bodyGroup, sharedGeo.sphere, goldMat, [-11, rideY + 6.6, 0], [14, 6.5, 7.5]);
    addPart(bodyGroup, sharedGeo.cylLow, haloMat, [-6.5, rideY + 9.4, 0], [4.2, 3.2, 4.2]);
    // Open cockpit & driver helmet
    addPart(bodyGroup, sharedGeo.box, haloMat, [-1, rideY + 5.6, 0], [9, 1.2, 7.5]);
    addPart(bodyGroup, sharedGeo.sphere, goldMat, [-2.5, rideY + 7.4, 0], [5.2, 5.0, 5.0]);
    // Protective halo hoop
    const halo = new THREE.Mesh(sharedGeo.torus, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(-1.5, rideY + 9.6, 0);
    halo.scale.set(11, 8.5, 6);
    halo.castShadow = true;
    bodyGroup.add(halo);
    addPart(bodyGroup, sharedGeo.cylLow, haloMat, [4.2, rideY + 7.6, 0], [1.3, 4.6, 1.3], [0, 0, -0.3]);
    // Exposed suspension wishbones to the open wheels
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.cylLow, chromeMat, [sx * wheelX, rideY + 1.6, sz * 11.2], [1.1, 9.5, 1.1], [Math.PI / 2, 0, 0]);
      addPart(bodyGroup, sharedGeo.cylLow, haloMat, [sx * (wheelX - 2.5), rideY + 3.6, sz * 11.0], [1.0, 9.0, 1.0], [Math.PI / 2, 0, sx * 0.25]);
    }
    // Rear wing on twin gold pylons
    addPart(bodyGroup, sharedGeo.box, primaryMat, [-23.5, rideY + 11.2, 0], [5.6, 1.0, 25]);
    addPart(bodyGroup, sharedGeo.box, goldMat, [-23.5, rideY + 13.2, 0], [3.2, 0.8, 25]);
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, goldMat, [-23.5, rideY + 11.4, sz * 12.6], [7.2, 5.4, 1.0]);
      addPart(bodyGroup, sharedGeo.box, haloMat, [-22.5, rideY + 6.6, sz * 3.2], [1.6, 8.4, 1.2]);
    }
  } else if (type === "phantom") {
    // PHANTOM: Pearl-white & crimson twin-fin RC prototype, closed canopy, sculpted diffuser
    const pearlMat = new THREE.MeshPhysicalMaterial({ color: carDef.primary, roughness: 0.18, metalness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12 });
    paintMats.push(pearlMat);
    const crimsonMat = secondaryMat;
    const canopyMat = stdMat("phantom_canopy", { color: 0x3b0a14, roughness: 0.08, metalness: 0.9 });
    // Low wide prototype floor with crimson splitter
    addPart(bodyGroup, sharedGeo.box, chassisMat, [0, rideY + 0.6, 0], [52, 1.8, 26]);
    addPart(bodyGroup, sharedGeo.box, crimsonMat, [25.5, rideY + 0.8, 0], [5.5, 1.2, 27.5]);
    // Pearl body, rounded nose
    addPart(bodyGroup, sharedGeo.box, pearlMat, [-1, rideY + 3.2, 0], [48, 4.2, 23.5]);
    addPart(bodyGroup, sharedGeo.sphere, pearlMat, [20, rideY + 3.0, 0], [14, 4.6, 19]);
    // Crimson center stripe running nose to tail
    addPart(bodyGroup, sharedGeo.box, crimsonMat, [8, rideY + 5.4, 0], [32, 0.5, 4.2], [0, 0, -0.03]);
    // Teardrop closed canopy
    addPart(bodyGroup, sharedGeo.sphere, canopyMat, [-3, rideY + 6.4, 0], [24, 8.2, 15.5]);
    addPart(bodyGroup, sharedGeo.sphere, pearlMat, [-12.5, rideY + 6.2, 0], [12, 5.6, 12]);
    // Sculpted side channels / pontoons with crimson blades
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.sphere, pearlMat, [-2, rideY + 3.4, sz * 11.2], [30, 5.2, 4.6]);
      addPart(bodyGroup, sharedGeo.box, crimsonMat, [-3, rideY + 5.2, sz * 12.6], [20, 1.0, 1.0]);
      // Wheel arch covers
      for (const sx of [-1, 1]) addPart(bodyGroup, sharedGeo.sphere, pearlMat, [sx * wheelX, rideY + 3.8, sz * 11.8], [16, 6.0, 3.6]);
    }
    // Twin tall crimson fins
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.box, crimsonMat, [-19, rideY + 9.0, sz * 6.2], [13, 8.5, 1.1], [sz * 0.12, 0, -0.22]);
      addPart(bodyGroup, sharedGeo.box, pearlMat, [-22.5, rideY + 12.4, sz * 6.6], [5, 1.2, 1.3], [sz * 0.12, 0, -0.22]);
    }
    // Rear deck bridge between fins & diffuser strakes
    addPart(bodyGroup, sharedGeo.box, pearlMat, [-20, rideY + 5.6, 0], [10, 1.4, 12]);
    for (const sz of [-8, -3, 3, 8]) addPart(bodyGroup, sharedGeo.box, crimsonMat, [-25.6, rideY + 1.8, sz], [3.2, 3.0, 0.8]);
    // Roof scoop
    addPart(bodyGroup, sharedGeo.box, crimsonMat, [-6, rideY + 10.4, 0], [5, 1.6, 3.4]);
  } else {
    // VOLT (trophy): Electric-violet & metallic-gold pro trophy buggy, exposed roll cage, twin roof rocket pods
    addPart(bodyGroup, sharedGeo.box, primaryMat, [4, rideY + 3.8, 0], [38, 5.4, 19.5], [0, 0, -0.05]);
    // Metallic gold hood & side accents
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [13, rideY + 5.8, 0], [15, 2.2, 14.5], [0, 0, -0.14]);
    addPart(bodyGroup, sharedGeo.box, secondaryMat, [-4, rideY + 13.8, 0], [17, 2.0, 15.2]);
    // Exposed black desert-buggy tubular roll cage
    for (const sz of [-1, 1]) {
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [7, rideY + 9.5, sz * 7.2], [1.6, 11.5, 1.6], [0, 0, 0.44]);
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [-14, rideY + 9.5, sz * 7.2], [1.6, 11.5, 1.6], [0, 0, -0.36]);
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [-3.5, rideY + 13.5, sz * 7.5], [1.6, 20.5, 1.6], [0, 0, Math.PI / 2]);
      addPart(bodyGroup, sharedGeo.cylLow, cageMat, [-16, rideY + 8.5, sz * 6.8], [1.4, 9.5, 1.4], [0, 0, 0.65]);
    }
    addPart(bodyGroup, sharedGeo.box, glassMat, [-3, rideY + 7.4, 0], [8, 5.5, 10.5]);
    const pod = createRocketPod(true);
    pod.position.set(-4, rideY + 14.8, 0);
    bodyGroup.add(pod);
  }

  // Headlights (front) & Brake lights (rear)
  const frontX = type === "monster" || type === "van" ? 25.0 : 23.5;
  const rearX = -23.5;
  const brakeLights = [];
  for (const sz of [-1, 1]) {
    addPart(bodyGroup, sharedGeo.box, headlightMat, [frontX, rideY + 4.4, sz * 6.8], [1.4, 2.4, 3.6], null, false, false);
    const bl = addPart(bodyGroup, sharedGeo.box, brakeMat, [rearX, rideY + 4.8, sz * 6.8], [1.4, 2.2, 3.8], null, false, false);
    brakeLights.push(bl);
  }

  // Flexible RC Whip Antenna with neon tip
  const antennaGroup = new THREE.Group();
  antennaGroup.position.set(-16, rideY + 8.5, -6.5);
  addPart(antennaGroup, sharedGeo.cylLow, cageMat, [0, 9.5, 0], [0.65, 19, 0.65], null, false, false);
  const tipBallMat = stdMat(`ant_${carDef.primary}`, { color: carDef.primary, emissive: carDef.primary, emissiveIntensity: 0.4 });
  addPart(antennaGroup, sharedGeo.sphere, tipBallMat, [0, 19.2, 0], [1.9, 1.9, 1.9], null, false, false);
  markDynamic(antennaGroup);
  bodyGroup.add(antennaGroup);

  // 4 Steerable / Spinning Knobby Wheels
  const wheels = [];
  const frontPivots = [];
  const wheelPositions = [
    { x: wheelX, z: -wheelZ, front: true },
    { x: wheelX, z: wheelZ, front: true },
    { x: -wheelX, z: -wheelZ, front: false },
    { x: -wheelX, z: wheelZ, front: false },
  ];
  for (const wp of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wheelR, wp.z);
    const wMesh = createKnobbyWheel(wheelR, wheelW, carDef.rim, knobby);
    pivot.add(wMesh);
    root.add(markDynamic(pivot));
    wheels.push(wMesh);
    if (wp.front) frontPivots.push(pivot);
  }

  // Volumetric Blue Nitro Exhaust Flame Cones (hidden unless nitroActive)
  const nitroGroup = new THREE.Group();
  nitroGroup.position.set(rearX - 1.5, rideY + 3.2, 0);
  const outerFlameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sz of [-1, 1]) {
    const fo = new THREE.Mesh(sharedGeo.cone, outerFlameMat);
    fo.rotation.z = Math.PI / 2;
    fo.position.set(-13, 0, sz * 4.5);
    fo.scale.set(6.2, 26, 6.2);
    nitroGroup.add(fo);

    const fi = new THREE.Mesh(sharedGeo.cone, innerFlameMat);
    fi.rotation.z = Math.PI / 2;
    fi.position.set(-9, 0, sz * 4.5);
    fi.scale.set(3.2, 16, 3.2);
    nitroGroup.add(fi);
  }
  nitroGroup.visible = false;
  markDynamic(nitroGroup);
  bodyGroup.add(nitroGroup);

  // Golden Translucent Turbo Ram Shield Dome (hidden unless ramTimer > 0)
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.34,
    roughness: 0.15,
    depthWrite: false,
  });
  const ramShield = new THREE.Mesh(sharedGeo.sphere, shieldMat);
  ramShield.position.set(0, rideY + 7, 0);
  ramShield.scale.set(66, 36, 46);
  ramShield.visible = false;
  markDynamic(ramShield);
  bodyGroup.add(ramShield);

  // Merge static body/chassis/cage/pod parts by material (brake lights keep their own animated material)
  mergeStaticMeshes(bodyGroup);
  prepareCustomization(bodyGroup, paintMats);

  root.userData = {
    bodyGroup,
    wheels,
    frontPivots,
    brakeMat,
    brakeLights,
    antennaGroup,
    nitroGroup,
    ramShield,
    wheelSpin: 0,
    carDef,
    paintMats,
    customKey: "stock|stock",
    custom: { paintId: "stock", liveryId: "stock" },
  };

  if (custom) applyCarCustomization(root, carDef, custom);
  return root;
}

// =========================================================================
// SUNLIT 3D GARAGE TURNTABLE PREVIEW (Matches cars_roster_sheet.png!)
// =========================================================================
let garageRenderer = null;
let garageScene = null;
let garageCamera = null;
let garageTurntable = null;
let garageCarMesh = null;
let garageCurrentCarId = null;
let garageContextLost = false;

function initGarage3D(canvas) {
  if (garageRenderer && garageRenderer.domElement === canvas) return;
  garageRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  garageContextLost = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    garageContextLost = true;
  }, false);
  canvas.addEventListener("webglcontextrestored", () => {
    garageContextLost = false;
  }, false);
  garageRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  garageRenderer.setSize(canvas.width, canvas.height, false);
  garageRenderer.shadowMap.enabled = true;
  garageRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  garageRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  garageRenderer.toneMappingExposure = 1.15;

  garageScene = new THREE.Scene();
  garageScene.background = new THREE.Color(0xdfd3bf);

  garageCamera = new THREE.PerspectiveCamera(34, canvas.width / canvas.height, 1, 600);
  garageCamera.position.set(70, 44, 66);
  garageCamera.lookAt(0, 12, 0);

  // Warm afternoon sunlit lighting matching cars_roster_sheet.png
  const hemi = new THREE.HemisphereLight(0xeef6ff, 0x9a8466, 1.05);
  garageScene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d0, 2.75);
  sun.position.set(70, 120, 45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 320;
  sun.shadow.camera.left = -75;
  sun.shadow.camera.right = 75;
  sun.shadow.camera.top = 75;
  sun.shadow.camera.bottom = -75;
  sun.shadow.bias = -0.0005;
  garageScene.add(sun);

  const rimFill = new THREE.DirectionalLight(0xbae6fd, 0.55);
  rimFill.position.set(-70, 50, -60);
  garageScene.add(rimFill);

  // Sunlit patio concrete floor with subtle dappled leaf shadows
  const floorMat = new THREE.MeshStandardMaterial({
    map: getTurntableConcreteTexture(),
    roughness: 0.88,
    metalness: 0.02,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  garageScene.add(floor);

  garageTurntable = new THREE.Group();
  garageScene.add(garageTurntable);
}

export function renderCarPreview3D(canvas, carDef, timeSec = 0, custom = null) {
  initGarage3D(canvas);
  if (garageCurrentCarId !== carDef.id) {
    if (garageCarMesh) {
      garageTurntable.remove(garageCarMesh);
      disposeCarMesh(garageCarMesh);
      garageCarMesh = null;
    }
    garageCarMesh = createRCCarMesh(carDef);
    garageTurntable.add(garageCarMesh);
    garageCurrentCarId = carDef.id;
  }
  if (custom && garageCarMesh) applyCarCustomization(garageCarMesh, carDef, custom);
  garageTurntable.rotation.y = -0.65 + timeSec * 0.42;
  if (garageCarMesh?.userData?.antennaGroup) {
    garageCarMesh.userData.antennaGroup.rotation.z = Math.sin(timeSec * 3.5) * 0.08;
  }
  if (garageContextLost) return;
  garageRenderer.render(garageScene, garageCamera);
}

// QA helper: inspect the turntable car's current customization
export function getGaragePreviewDebug() {
  if (!garageCarMesh) return null;
  const m = garageCarMesh.userData.paintMats && garageCarMesh.userData.paintMats[0];
  return {
    carId: garageCurrentCarId,
    custom: garageCarMesh.userData.custom,
    color: m ? "#" + m.color.getHexString() : null,
    roughness: m ? m.roughness : null,
    metalness: m ? m.metalness : null,
    liveryMode: m && m.userData.liveryUniforms ? m.userData.liveryUniforms.uLiveryMode.value : null,
  };
}
