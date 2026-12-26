// Overdrive 3D — Static mesh batching (draw-call reduction for phone GPUs)
// Merges static Mesh descendants into one mesh per material, baking transforms
// relative to `root`. Subtrees flagged userData.dynamic (wheels, steering pivots,
// antenna, nitro flames, shields, animated crates) are left untouched.
import * as THREE from "../lib/three.module.min.js?v=20261226c";

const _rel = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _nm = new THREE.Matrix3();
const _v = new THREE.Vector3();

function isDynamic(o) {
  return !!(o.userData && o.userData.dynamic);
}

function collect(root, out) {
  for (const child of root.children) {
    if (isDynamic(child)) continue;
    if (child.isMesh && !child.isInstancedMesh && !Array.isArray(child.material) && child.visible) {
      out.push(child);
    }
    collect(child, out);
  }
}

function bakeGeometry(mesh, relMatrix, wantColor, wantUv) {
  let g = mesh.geometry;
  g = g.index ? g.toNonIndexed() : g.clone();
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  g.applyMatrix4(relMatrix);
  const n = g.getAttribute("position").count;
  if (wantUv && !g.getAttribute("uv")) {
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  }
  if (!wantUv) g.deleteAttribute("uv");
  if (wantColor) {
    const col = mesh.material.color || new THREE.Color(1, 1, 1);
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    g.setAttribute("color", new THREE.Float32BufferAttribute(arr, 3));
  }
  // Drop anything else (e.g. uv2) so attribute sets match
  for (const name of Object.keys(g.attributes)) {
    if (name !== "position" && name !== "normal" && !(wantUv && name === "uv") && !(wantColor && name === "color")) g.deleteAttribute(name);
  }
  g.clearGroups();
  return g;
}

function concatGeometries(geos) {
  const names = Object.keys(geos[0].attributes);
  const merged = new THREE.BufferGeometry();
  for (const name of names) {
    const size = geos[0].getAttribute(name).itemSize;
    let total = 0;
    for (const g of geos) total += g.getAttribute(name).count * size;
    const arr = new Float32Array(total);
    let off = 0;
    for (const g of geos) {
      const a = g.getAttribute(name).array;
      arr.set(a, off);
      off += a.length;
    }
    merged.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
  }
  for (const g of geos) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

function detach(mesh) {
  if (mesh.parent) mesh.parent.remove(mesh);
}

function pruneEmptyGroups(root) {
  for (const child of [...root.children]) {
    if (isDynamic(child)) continue;
    pruneEmptyGroups(child);
    if (child.isGroup && child.children.length === 0) root.remove(child);
  }
}

/**
 * Merge static meshes under root.
 * opts.byMaterialProps: group by material parameters instead of identity and bake
 *   each source material color into vertex colors (used for wheels).
 */
export function mergeStaticMeshes(root, opts = {}) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const meshes = [];
  collect(root, meshes);
  if (meshes.length < 2) return 0;

  const buckets = new Map();
  for (const mesh of meshes) {
    const m = mesh.material;
    let key;
    if (opts.collapseAll) {
      key = `${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    } else if (opts.byMaterialProps) {
      key = [m.type, m.roughness, m.metalness, m.emissive ? m.emissive.getHex() : 0, m.emissiveIntensity, !!m.map, m.transparent, m.opacity, m.side, mesh.castShadow, mesh.receiveShadow].join("|");
    } else {
      key = `${m.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder}`;
    }
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(mesh);
  }

  let mergedCount = 0;
  for (const list of buckets.values()) {
    if (list.length < 2 && !opts.byMaterialProps && !opts.collapseAll) continue;
    const first = list[0];
    let wantUv = false;
    for (const mesh of list) {
      if (mesh.material.map || mesh.geometry.getAttribute("uv")) { wantUv = true; break; }
    }
    if (opts.byMaterialProps || opts.collapseAll) wantUv = list.some((x) => x.material.map);
    const geos = [];
    for (const mesh of list) {
      _rel.multiplyMatrices(_inv, mesh.matrixWorld);
      geos.push(bakeGeometry(mesh, _rel, !!(opts.byMaterialProps || opts.collapseAll), wantUv));
    }
    // bakeGeometry wrote colors only for byMaterialProps; collapseAll needs them too
    const geo = concatGeometries(geos);
    let mat = first.material;
    if (opts.collapseAll && opts.material) {
      mat = opts.material;
    } else if (opts.byMaterialProps) {
      mat = first.material.clone();
      mat.vertexColors = true;
      mat.color.setRGB(1, 1, 1);
    }
    const merged = new THREE.Mesh(geo, mat);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.renderOrder = first.renderOrder;
    merged.name = "merged";
    for (const mesh of list) detach(mesh);
    root.add(merged);
    mergedCount += list.length;
  }
  pruneEmptyGroups(root);
  return mergedCount;
}

export function markDynamic(obj) {
  obj.userData.dynamic = true;
  return obj;
}

export function countMeshes(root) {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n++; });
  return n;
}
