// Quest 2 pass over each built room: drop god-ray cones, swap PBR materials for Lambert, turn shadows off,
// and merge every static mesh that shares a material into one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Pair = { src: THREE.MeshStandardMaterial; dst: THREE.MeshLambertMaterial; k: number };
const pairs: Pair[] = [];
const converted = new Map<THREE.Material, THREE.Material>();

function convert(m: THREE.Material): THREE.Material {
  const hit = converted.get(m); if (hit) return hit;
  let out = m;
  const s = m as THREE.MeshStandardMaterial;
  if (s.isMeshStandardMaterial) {
    const k = s.metalness > 0.5 ? 0.7 : 1; // metals read chalky without an env map; darken a touch
    const dst = new THREE.MeshLambertMaterial({
      color: s.color.clone().multiplyScalar(k), map: s.map, emissive: s.emissive.clone(), emissiveMap: s.emissiveMap,
      emissiveIntensity: s.emissiveIntensity, transparent: s.transparent, opacity: s.opacity, side: s.side,
      vertexColors: s.vertexColors, alphaTest: s.alphaTest, alphaMap: s.alphaMap, depthWrite: s.depthWrite, fog: s.fog, flatShading: s.flatShading,
    });
    pairs.push({ src: s, dst, k }); out = dst;
  }
  converted.set(m, out); return out;
}

/** Room code still animates the original materials; mirror the animated fields onto the Lambert copies. */
export function syncMaterials() {
  for (const { src, dst, k } of pairs) {
    dst.color.copy(src.color).multiplyScalar(k); dst.emissive.copy(src.emissive);
    dst.emissiveIntensity = src.emissiveIntensity; dst.opacity = src.opacity; dst.visible = src.visible;
  }
}


const ATTRS: [string, number][] = [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]];
function bake(m: THREE.Mesh, toRoot: THREE.Matrix4, names: string[]): THREE.BufferGeometry {
  const src = m.geometry, g = new THREE.BufferGeometry();
  for (const [name, size] of ATTRS) {
    if (!names.includes(name)) continue;
    const a = src.getAttribute(name); const n = a.count, arr = new Float32Array(n * size);
    for (let i = 0; i < n; i++) {
      arr[i * size] = a.getX(i); arr[i * size + 1] = a.getY(i);
      if (size > 2) arr[i * size + 2] = a.itemSize > 2 ? a.getZ(i) : 1;
    }
    g.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const n = src.getAttribute('position').count;
  const idx = src.index ? Uint32Array.from({ length: src.index.count }, (_, i) => src.index!.getX(i)) : Uint32Array.from({ length: n }, (_, i) => i);
  const mtx = new THREE.Matrix4().multiplyMatrices(toRoot, m.matrixWorld);
  if (mtx.determinant() < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.applyMatrix4(mtx);
  return g;
}

export interface OptStats { meshesBefore: number; merged: number; drawablesAfter: number; dynamic: number }

export function optimizeRoom(root: THREE.Object3D, update?: (p: number, t: number, dt: number) => void, o: { dropGodRays?: boolean } = {}): OptStats {
  if (o.dropGodRays) {
    const kill: THREE.Object3D[] = [];
    root.traverse(n => { const m = n as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.Material & { map?: THREE.Texture | null };
      if ((mat as THREE.ShaderMaterial).isShaderMaterial || (mat.blending === THREE.AdditiveBlending && mat.map)) kill.push(m); });
    kill.forEach(k => k.removeFromParent());
  }
  const cands: THREE.Mesh[] = [];
  let meshesBefore = 0;
  root.traverse(n => {
    n.castShadow = false; n.receiveShadow = false;
    const m = n as THREE.Mesh; if (!m.isMesh) return; meshesBefore++;
    m.material = Array.isArray(m.material) ? m.material.map(convert) : convert(m.material);
    if (!(m as THREE.InstancedMesh).isInstancedMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && !Array.isArray(m.material) && m.children.length === 0 && !m.morphTargetInfluences) cands.push(m);
  });
  // find objects the room's update() moves, scales or hides (compare LOCAL matrices + visibility along the journey).
  // A static mesh is merged into the frame of its nearest animated ancestor, so a popping truss still becomes one draw call.
  root.updateMatrixWorld(true);
  const all: THREE.Object3D[] = []; root.traverse(n => { if (n !== root) all.push(n); });
  const snapM = all.map(n => n.matrix.clone()), snapV = all.map(n => n.visible);
  const animated = new Set<THREE.Object3D>();
  if (update) for (let i = 0; i <= 120; i++) {
    update(i / 120, i * 0.37, 0.016); root.updateMatrixWorld(true);
    all.forEach((n, k) => { if (!animated.has(n) && (!n.matrix.equals(snapM[k]) || n.visible !== snapV[k])) animated.add(n); });
  }
  // restore the build-time state before baking (the per-frame update sets the real values again)
  all.forEach((n, k) => { n.matrix.copy(snapM[k]); n.matrix.decompose(n.position, n.quaternion, n.scale); n.visible = snapV[k]; });
  root.updateMatrixWorld(true);
  const anchorOf = (m: THREE.Object3D): THREE.Object3D | null => {
    for (let n = m.parent; n; n = n.parent) { if (n === root || animated.has(n)) return n; if (!n.visible) return null; }
    return null;
  };
  const buckets = new Map<string, { anchor: THREE.Object3D; list: THREE.Mesh[] }>();
  for (const m of cands) {
    if (animated.has(m) || !m.visible) continue;
    const anchor = anchorOf(m); if (!anchor) continue;
    const g = m.geometry; if (!g.getAttribute('position') || !g.getAttribute('normal')) continue;
    const names = ATTRS.map(x => x[0]).filter(nm => g.getAttribute(nm));
    const key = anchor.uuid + '|' + (m.material as THREE.Material).uuid + '|' + names.join(',') + '|' + m.renderOrder + '|' + m.frustumCulled;
    let bk = buckets.get(key); if (!bk) buckets.set(key, (bk = { anchor, list: [] })); bk.list.push(m);
  }
  let merged = 0;
  for (const { anchor, list } of buckets.values()) {
    if (list.length < 2) continue;
    const names = ATTRS.map(x => x[0]).filter(nm => list[0].geometry.getAttribute(nm));
    const toAnchor = anchor.matrixWorld.clone().invert();
    const geo = mergeGeometries(list.map(m => bake(m, toAnchor, names)), false);
    if (!geo) continue;
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, list[0].material); mesh.renderOrder = list[0].renderOrder; mesh.frustumCulled = list[0].frustumCulled;
    anchor.add(mesh); merged += list.length;
    for (const m of list) m.removeFromParent();
  }
  root.updateMatrixWorld(true);
  let drawablesAfter = 0; root.traverse(n => { if ((n as THREE.Mesh).isMesh || (n as THREE.Points).isPoints || (n as THREE.Line).isLine) drawablesAfter++; });
  return { meshesBefore, merged, drawablesAfter, dynamic: animated.size };
}
