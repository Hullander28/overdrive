// Overdrive 3D — Custom Paint Finishes, Livery Stripes & Premium Pro Skins
// Recolors the car's existing body material(s) and blends a cached procedural
// CanvasTexture livery inside the body shader using body-space coordinates,
// so customization adds zero extra meshes and zero extra draw calls.
import * as THREE from "../lib/three.module.min.js?v=20270101a";
import { getPaintById, getLiveryById, getPremiumSkinById } from "./data.js?v=20270101a";

const liveryTexCache = new Map();

// Livery textures are masks: R = coverage, G = primary/secondary shade (0..1)
export function getLiveryTexture(liveryId) {
  if (liveryTexCache.has(liveryId)) return liveryTexCache.get(liveryId);
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const g = c.getContext("2d");
  g.clearRect(0, 0, S, S);
  if (liveryId === "twin_stripes") {
    g.fillStyle = "rgb(255,255,255)";
    for (const cx of [0.5 - 0.078, 0.5 + 0.078]) {
      g.fillRect(Math.round((cx - 0.045) * S), 0, Math.round(0.09 * S), S);
    }
  } else if (liveryId === "checkered") {
    const n = 16, cell = S / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 === 0 ? "rgb(255,255,255)" : "rgb(255,0,0)";
        g.fillRect(i * cell, j * (S / 4), cell + 0.5, S / 4 + 0.5);
      }
    }
  } else if (liveryId === "carbon_hood") {
    g.fillStyle = "rgb(255,30,30)";
    g.fillRect(0, 0, S, S);
    const cell = 16;
    for (let y = 0; y < S; y += cell) {
      for (let x = 0; x < S; x += cell) {
        const alt = ((x / cell) + (y / cell)) % 2 === 0;
        const grd = alt ? g.createLinearGradient(x, y, x + cell, y + cell) : g.createLinearGradient(x + cell, y, x, y + cell);
        grd.addColorStop(0, "rgb(255,100,100)");
        grd.addColorStop(0.5, "rgb(255,42,42)");
        grd.addColorStop(1, "rgb(255,12,12)");
        g.fillStyle = grd;
        g.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
  } else if (liveryId === "chrome_thunder") {
    // Crisp electric lightning bolts along length
    g.lineCap = "round";
    g.lineJoin = "miter";
    const drawBolt = (yOff, width, shade) => {
      g.strokeStyle = shade;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(0, yOff);
      g.lineTo(52, yOff - 22);
      g.lineTo(86, yOff + 14);
      g.lineTo(148, yOff - 28);
      g.lineTo(182, yOff + 16);
      g.lineTo(256, yOff - 12);
      g.stroke();
    };
    drawBolt(88, 22, "rgb(255,40,40)");
    drawBolt(88, 10, "rgb(255,255,255)");
    drawBolt(172, 22, "rgb(255,40,40)");
    drawBolt(172, 10, "rgb(255,255,255)");
  } else if (liveryId === "inferno_flame") {
    // Hot-rod swept flame tongues from front hood backward
    const drawFlame = (yCenter, amp, shade) => {
      g.fillStyle = shade;
      g.beginPath();
      g.moveTo(0, yCenter - amp);
      g.quadraticCurveTo(90, yCenter - amp * 1.4, 170, yCenter - amp * 0.45);
      g.quadraticCurveTo(220, yCenter - amp * 0.15, 256, yCenter);
      g.quadraticCurveTo(205, yCenter + amp * 0.35, 145, yCenter + amp * 0.65);
      g.quadraticCurveTo(75, yCenter + amp * 1.1, 0, yCenter + amp);
      g.closePath();
      g.fill();
    };
    for (const yc of [44, 128, 212]) {
      drawFlame(yc, 36, "rgb(255,255,255)");
      drawFlame(yc, 17, "rgb(255,20,20)");
    }
  } else if (liveryId === "hazard_camo") {
    // Digital pixel camo blocks + diagonal caution stripes
    const blocks = [
      [8, 12, 56, 36, 255], [76, 48, 48, 32, 0], [140, 16, 64, 44, 255],
      [24, 96, 72, 40, 0], [116, 112, 56, 48, 255], [188, 88, 52, 44, 0],
      [16, 180, 64, 44, 255], [96, 196, 76, 36, 0], [184, 168, 60, 52, 255],
    ];
    for (const [x, y, w, h, s] of blocks) {
      g.fillStyle = s > 128 ? "rgb(255,255,255)" : "rgb(255,0,0)";
      g.fillRect(x, y, w, h);
    }
  } else if (liveryId === "cyber_pulse") {
    // Neon twin circuit lines + tech chevrons
    g.fillStyle = "rgb(255,255,255)";
    g.fillRect(92, 0, 14, S);
    g.fillRect(150, 0, 14, S);
    g.fillStyle = "rgb(255,20,20)";
    g.fillRect(72, 0, 8, S);
    g.fillRect(176, 0, 8, S);
    g.strokeStyle = "rgb(255,255,255)";
    g.lineWidth = 6;
    for (let y = 24; y < S; y += 64) {
      g.beginPath();
      g.moveTo(28, y); g.lineTo(72, y + 20);
      g.moveTo(228, y); g.lineTo(184, y + 20);
      g.stroke();
    }
  } else if (liveryId === "royal_gold") {
    // Championship gold apex chevrons + center pinstripe
    g.fillStyle = "rgb(255,255,255)";
    g.fillRect(122, 0, 12, S);
    g.strokeStyle = "rgb(255,255,255)";
    g.lineWidth = 18;
    for (let y = 36; y < S + 40; y += 84) {
      g.beginPath();
      g.moveTo(26, y + 40);
      g.lineTo(128, y - 10);
      g.lineTo(230, y + 40);
      g.stroke();
    }
    g.strokeStyle = "rgb(255,20,20)";
    g.lineWidth = 6;
    for (let y = 36; y < S + 40; y += 84) {
      g.beginPath();
      g.moveTo(36, y + 42);
      g.lineTo(128, y - 2);
      g.lineTo(220, y + 42);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  liveryTexCache.set(liveryId, tex);
  return tex;
}

const LIVERY_FRAG = [
  "#include <color_fragment>",
  "{",
  "  if (uLiveryMode > 0.5) {",
  "    float topFace = smoothstep(0.25, 0.65, vLiveryNrm.y);",
  "    float sideFace = smoothstep(0.35, 0.75, abs(vLiveryNrm.z)) * (1.0 - smoothstep(0.55, 0.9, abs(vLiveryNrm.y)));",
  "    if (uLiveryMode < 1.5) {",
  "      vec4 t = texture2D(uLiveryTex, vec2(vLiveryPos.z / 26.0 + 0.5, 0.5));",
  "      float cov = t.r * topFace;",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, uStripeColor, cov);",
  "    } else if (uLiveryMode < 2.5) {",
  "      float band = sideFace * (1.0 - smoothstep(2.2, 3.0, abs(vLiveryPos.y - uLiveryBandY)));",
  "      vec4 t = texture2D(uLiveryTex, vec2(vLiveryPos.x / 22.0, (vLiveryPos.y - uLiveryBandY) / 5.2 + 0.5));",
  "      vec3 chk = mix(vec3(0.025), vec3(0.96), step(0.5, t.g));",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, chk, band * t.r);",
  "    } else if (uLiveryMode < 3.5) {",
  "      float hood = topFace * smoothstep(1.0, 5.0, vLiveryPos.x);",
  "      vec4 t = texture2D(uLiveryTex, vec2(vLiveryPos.x / 18.0, vLiveryPos.z / 18.0));",
  "      vec3 carbon = vec3(0.03, 0.033, 0.04) + vec3(0.17) * t.g;",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, carbon, hood * t.r);",
  "    } else if (uLiveryMode < 5.5) {",
  "      // Chrome Thunder (4) & Inferno Flame (5): projected across top & sides along length",
  "      float mask = max(topFace, sideFace * 0.9);",
  "      vec4 t = texture2D(uLiveryTex, vec2((vLiveryPos.x + 22.0) / 44.0, (vLiveryPos.z + 16.0) / 32.0));",
  "      vec3 col = mix(uSecondaryColor, uStripeColor, smoothstep(0.25, 0.75, t.g));",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, col, mask * t.r);",
  "    } else if (uLiveryMode < 6.5) {",
  "      // Hazard Digital Camo (6): all-over camo + high-vis side accents",
  "      vec4 t = texture2D(uLiveryTex, vec2(vLiveryPos.x / 28.0, vLiveryPos.z / 28.0));",
  "      vec3 col = mix(uSecondaryColor, uStripeColor, step(0.5, t.g));",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, col, t.r * 0.85);",
  "    } else {",
  "      // Cyber Pulse (7) & Royal Gold Apex (8): top + hood symmetry",
  "      float mask = max(topFace, sideFace * 0.65);",
  "      vec4 t = texture2D(uLiveryTex, vec2(vLiveryPos.z / 28.0 + 0.5, (vLiveryPos.x + 22.0) / 38.0));",
  "      vec3 col = mix(uSecondaryColor, uStripeColor, smoothstep(0.25, 0.75, t.g));",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, col, mask * t.r);",
  "    }",
  "  }",
  "}",
].join("\n");

function setLiveryUniforms(m, liveryId, modeOverride) {
  const mode = typeof modeOverride === "number"
    ? modeOverride
    : (liveryId === "twin_stripes" ? 1 : liveryId === "checkered" ? 2 : liveryId === "carbon_hood" ? 3 : 0);
  m.userData.pendingLivery = liveryId;
  m.userData.pendingLiveryMode = mode;
  const u = m.userData.liveryUniforms;
  if (!u) return;
  u.uLiveryMode.value = mode;
  if (mode > 0) u.uLiveryTex.value = getLiveryTexture(liveryId);
}

// Bake body-space position + normal attributes so livery patterns project
// consistently across merged and unmerged body parts.
export function prepareCustomization(bodyGroup, paintMats) {
  bodyGroup.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(bodyGroup.matrixWorld).invert();
  const rel = new THREE.Matrix4();
  const nm = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const meshes = [];
  bodyGroup.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    if (paintMats.includes(o.material)) meshes.push(o);
  });
  let minY = Infinity, maxY = -Infinity;
  for (const o of meshes) {
    rel.multiplyMatrices(inv, o.matrixWorld);
    nm.getNormalMatrix(rel);
    const pos = o.geometry.getAttribute("position");
    const nor = o.geometry.getAttribute("normal");
    const lp = new Float32Array(pos.count * 3);
    const ln = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(rel);
      lp[i * 3] = v.x; lp[i * 3 + 1] = v.y; lp[i * 3 + 2] = v.z;
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      if (nor) {
        v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        ln[i * 3] = v.x; ln[i * 3 + 1] = v.y; ln[i * 3 + 2] = v.z;
      } else {
        ln[i * 3 + 1] = 1;
      }
    }
    o.geometry.setAttribute("liveryPos", new THREE.BufferAttribute(lp, 3));
    o.geometry.setAttribute("liveryNrm", new THREE.BufferAttribute(ln, 3));
  }
  const bandY = Number.isFinite(minY) ? minY + (maxY - minY) * 0.42 : 0;
  for (const m of paintMats) {
    m.userData.stock = {
      color: m.color.clone(),
      roughness: m.roughness,
      metalness: m.metalness,
      map: m.map || null,
      clearcoat: m.clearcoat,
    };
    m.userData.liveryUniforms = null;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uLiveryMode = { value: 0 };
      shader.uniforms.uLiveryTex = { value: getLiveryTexture("twin_stripes") };
      shader.uniforms.uStripeColor = { value: new THREE.Color("#f8fafc") };
      shader.uniforms.uSecondaryColor = { value: new THREE.Color("#0f172a") };
      shader.uniforms.uLiveryBandY = { value: bandY };
      m.userData.liveryUniforms = shader.uniforms;
      if (m.userData.pendingStripeColor) {
        shader.uniforms.uStripeColor.value.set(m.userData.pendingStripeColor);
      }
      if (m.userData.pendingSecondaryColor) {
        shader.uniforms.uSecondaryColor.value.set(m.userData.pendingSecondaryColor);
      }
      if (m.userData.pendingLivery) {
        setLiveryUniforms(m, m.userData.pendingLivery, m.userData.pendingLiveryMode);
      }
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 liveryPos;\nattribute vec3 liveryNrm;\nvarying vec3 vLiveryPos;\nvarying vec3 vLiveryNrm;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLiveryPos = liveryPos;\nvLiveryNrm = liveryNrm;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uLiveryMode;\nuniform sampler2D uLiveryTex;\nuniform vec3 uStripeColor;\nuniform vec3 uSecondaryColor;\nuniform float uLiveryBandY;\nvarying vec3 vLiveryPos;\nvarying vec3 vLiveryNrm;")
        .replace("#include <color_fragment>", LIVERY_FRAG);
    };
    m.customProgramCacheKey = () => "overdrive-livery-v2";
    m.needsUpdate = true;
  }
}

export function applyCarCustomization(mesh, carDef, custom = {}) {
  if (!mesh || !mesh.userData || !mesh.userData.paintMats) return null;
  const skin = custom && custom.skinId ? getPremiumSkinById(custom.skinId) : null;
  const paint = getPaintById(custom && custom.paintId);
  const livery = getLiveryById(custom && custom.liveryId);
  const key = skin ? ("skin:" + skin.id) : (paint.id + "|" + livery.id);
  if (mesh.userData.customKey === key) return mesh.userData.custom;
  mesh.userData.customKey = key;
  mesh.userData.custom = skin
    ? { paintId: "stock", liveryId: "stock", skinId: skin.id }
    : { paintId: paint.id, liveryId: livery.id, skinId: null };

  for (const m of mesh.userData.paintMats) {
    const st = m.userData.stock;
    if (!st) continue;
    if (skin) {
      m.color.set(skin.color);
      m.roughness = skin.roughness;
      m.metalness = skin.metalness;
      m.map = null;
      if ("clearcoat" in m) m.clearcoat = skin.clearcoat ?? 0;
      m.userData.pendingStripeColor = skin.accent;
      m.userData.pendingSecondaryColor = skin.secondary;
      if (m.userData.liveryUniforms) {
        m.userData.liveryUniforms.uStripeColor.value.set(skin.accent);
        m.userData.liveryUniforms.uSecondaryColor.value.set(skin.secondary);
      }
      setLiveryUniforms(m, skin.id, skin.liveryMode);
    } else {
      if (paint.id === "stock" || !paint.color) {
        m.color.copy(st.color);
        m.roughness = st.roughness;
        m.metalness = st.metalness;
        m.map = st.map;
        if ("clearcoat" in m) m.clearcoat = st.clearcoat ?? 0;
      } else {
        m.color.set(paint.color);
        m.roughness = paint.roughness;
        m.metalness = paint.metalness;
        m.map = null;
        if ("clearcoat" in m) m.clearcoat = paint.clearcoat ?? 0;
      }
      const isLight = paint.id === "pearl_white" || paint.id === "gold_24k";
      const stripeCol = isLight ? "#111827" : "#f8fafc";
      m.userData.pendingStripeColor = stripeCol;
      m.userData.pendingSecondaryColor = "#0f172a";
      if (m.userData.liveryUniforms) {
        m.userData.liveryUniforms.uStripeColor.value.set(stripeCol);
        m.userData.liveryUniforms.uSecondaryColor.value.set("#0f172a");
      }
      setLiveryUniforms(m, livery.id);
    }
    m.needsUpdate = true;
  }
  return mesh.userData.custom;
}
