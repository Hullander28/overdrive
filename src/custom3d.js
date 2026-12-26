// Overdrive 3D — Custom Paint Finishes & Livery Stripes
// Recolors the car's existing body material(s) and blends a cached procedural
// CanvasTexture livery inside the body shader using body-space coordinates,
// so customization adds zero extra meshes and zero extra draw calls.
import * as THREE from "../lib/three.module.min.js?v=20261226f";
import { getPaintById, getLiveryById } from "./data.js?v=20261226f";

const liveryTexCache = new Map();

// Livery textures are masks: R = coverage, G = shade (0 = black .. 1 = white)
export function getLiveryTexture(liveryId) {
  if (liveryTexCache.has(liveryId)) return liveryTexCache.get(liveryId);
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const g = c.getContext("2d");
  g.clearRect(0, 0, S, S);
  if (liveryId === "twin_stripes") {
    // u axis = across the car width: two crisp stripes straddling the centerline
    g.fillStyle = "rgb(255,255,255)";
    for (const cx of [0.5 - 0.078, 0.5 + 0.078]) {
      g.fillRect(Math.round((cx - 0.045) * S), 0, Math.round(0.09 * S), S);
    }
  } else if (liveryId === "checkered") {
    // Checkered band: u = along length, v = across band height
    const n = 16, cell = S / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 === 0 ? "rgb(255,255,255)" : "rgb(255,0,0)";
        g.fillRect(i * cell, j * (S / 4), cell + 0.5, S / 4 + 0.5);
      }
    }
  } else if (liveryId === "carbon_hood") {
    // Carbon-fiber twill weave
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
  "    } else {",
  "      float hood = topFace * smoothstep(1.0, 5.0, vLiveryPos.x);",
  "      vec4 t = texture2D(uLiveryTex, vec2(vLiveryPos.x / 18.0, vLiveryPos.z / 18.0));",
  "      vec3 carbon = vec3(0.03, 0.033, 0.04) + vec3(0.17) * t.g;",
  "      diffuseColor.rgb = mix(diffuseColor.rgb, carbon, hood * t.r);",
  "    }",
  "  }",
  "}",
].join("\n");

function setLiveryUniforms(m, liveryId) {
  const mode = liveryId === "twin_stripes" ? 1 : liveryId === "checkered" ? 2 : liveryId === "carbon_hood" ? 3 : 0;
  m.userData.pendingLivery = liveryId;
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
      shader.uniforms.uLiveryBandY = { value: bandY };
      m.userData.liveryUniforms = shader.uniforms;
      if (m.userData.pendingLivery) setLiveryUniforms(m, m.userData.pendingLivery);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 liveryPos;\nattribute vec3 liveryNrm;\nvarying vec3 vLiveryPos;\nvarying vec3 vLiveryNrm;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLiveryPos = liveryPos;\nvLiveryNrm = liveryNrm;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uLiveryMode;\nuniform sampler2D uLiveryTex;\nuniform vec3 uStripeColor;\nuniform float uLiveryBandY;\nvarying vec3 vLiveryPos;\nvarying vec3 vLiveryNrm;")
        .replace("#include <color_fragment>", LIVERY_FRAG);
    };
    m.customProgramCacheKey = () => "overdrive-livery-v1";
    m.needsUpdate = true;
  }
}

export function applyCarCustomization(mesh, carDef, custom = {}) {
  if (!mesh || !mesh.userData || !mesh.userData.paintMats) return null;
  const paint = getPaintById(custom && custom.paintId);
  const livery = getLiveryById(custom && custom.liveryId);
  const key = paint.id + "|" + livery.id;
  if (mesh.userData.customKey === key) return mesh.userData.custom;
  mesh.userData.customKey = key;
  mesh.userData.custom = { paintId: paint.id, liveryId: livery.id };
  for (const m of mesh.userData.paintMats) {
    const st = m.userData.stock;
    if (!st) continue;
    if (paint.id === "stock" || !paint.color) {
      m.color.copy(st.color);
      m.roughness = st.roughness;
      m.metalness = st.metalness;
      m.map = st.map;
    } else {
      m.color.set(paint.color);
      m.roughness = paint.roughness;
      m.metalness = paint.metalness;
      m.map = null;
      if (st.clearcoat !== undefined && paint.clearcoat) m.clearcoat = Math.max(st.clearcoat, paint.clearcoat);
    }
    m.needsUpdate = true;
    setLiveryUniforms(m, livery.id);
  }
  return mesh.userData.custom;
}
