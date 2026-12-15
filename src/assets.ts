// Asset loading: Poly Haven PBR textures (webp, 1k desktop / 512 mobile), GLB models (meshopt), HDRIs, Quaternius humans.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface Ctx {
  scene: THREE.Scene; renderer: THREE.WebGLRenderer; mobile: boolean;
  covers: { single: HTMLImageElement; album: HTMLImageElement; bree: HTMLImageElement };
}
const texLoader = new THREE.TextureLoader();
const gltfLoader = new GLTFLoader(); gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const texCache = new Map<string, Promise<THREE.Texture>>();
let SIZE = '1k';
export function setMobileAssets(m: boolean) { SIZE = m ? '512' : '1k'; }

function tex(file: string, srgb: boolean): Promise<THREE.Texture> {
  const url = import.meta.env.BASE_URL + 'assets/tex/' + SIZE + '/' + file + '.webp';
  let p = texCache.get(url);
  if (!p) {
    p = texLoader.loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
    texCache.set(url, p);
  }
  return p;
}
export interface PbrOpts { repeat?: [number, number]; color?: THREE.ColorRepresentation; roughness?: number; metalness?: number; normalScale?: number; noRough?: boolean; envMapIntensity?: number }
/** A MeshStandardMaterial from a Poly Haven texture set (diff / nor / rough). */
export async function pbr(name: string, o: PbrOpts = {}): Promise<THREE.MeshStandardMaterial> {
  // Quest build: diffuse map only (normal / roughness maps dropped; materials become Lambert at load).
  const [map, normalMap, roughMap] = [await tex(name + '_diff', true), null as THREE.Texture | null, null as THREE.Texture | null];
  const rep = o.repeat ?? [1, 1];
  const c = (t: THREE.Texture) => { const k = t.clone(); k.repeat.set(rep[0], rep[1]); k.needsUpdate = true; return k; };
  const m = new THREE.MeshStandardMaterial({ map: c(map), normalMap: normalMap ? c(normalMap) : null, roughnessMap: roughMap ? c(roughMap) : null, color: o.color ?? '#ffffff', roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, envMapIntensity: o.envMapIntensity ?? 1 });
  m.normalScale.setScalar(o.normalScale ?? 1);
  return m;
}
const glbCache = new Map<string, Promise<GLTF>>();
export function glb(name: string): Promise<GLTF> {
  let p = glbCache.get(name);
  if (!p) { p = gltfLoader.loadAsync(import.meta.env.BASE_URL + 'assets/models/' + name + '.glb'); glbCache.set(name, p); }
  return p;
}
/** A static Poly Haven model, scaled to a target height (m) if given; casts/receives shadows. */
export async function model(name: string, height?: number): Promise<THREE.Object3D> {
  const g = await glb(name); const o = g.scene.clone(true);
  o.traverse(n => { const m = n as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  if (height) { const b = new THREE.Box3().setFromObject(o); const s = height / (b.max.y - b.min.y); o.scale.setScalar(s); }
  return o;
}

// ---------- Quaternius humans (CC0) ----------
export type HumanKind = 'man-a' | 'man-b' | 'man-longsleeves' | 'woman';
const HEIGHT = 1.72;
/** An animated character playing one clip (matched by suffix, e.g. 'Idle', 'Sitting'). */
export async function human(kind: HumanKind, clip: string, phase = 0): Promise<{ root: THREE.Object3D; mixer: THREE.AnimationMixer }> {
  const g = await glb('human-' + kind);
  const root = cloneSkinned(g.scene);
  const box = new THREE.Box3().setFromObject(g.scene); const s = HEIGHT / (box.max.y - box.min.y);
  root.scale.setScalar(s);
  root.traverse(n => { const m = n as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(root);
  const a = g.animations.find(c => c.name.endsWith(clip)) ?? g.animations[0];
  const act = mixer.clipAction(a); act.play(); mixer.setTime(phase);
  return { root, mixer };
}
/** Bake one animation frame of a character into a single static geometry with vertex colours (for instanced crowds). */
export async function bakePose(kind: HumanKind, clip: string, time: number): Promise<THREE.BufferGeometry> {
  const g = await glb('human-' + kind);
  const root = cloneSkinned(g.scene);
  const mixer = new THREE.AnimationMixer(root);
  const a = g.animations.find(c => c.name.endsWith(clip)) ?? g.animations[0];
  mixer.clipAction(a).play(); mixer.setTime(time); root.updateMatrixWorld(true);
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3();
  root.traverse(n => {
    const m = n as THREE.SkinnedMesh; if (!m.isMesh) return;
    const geo = m.geometry, n0 = pos.length / 3, c = new THREE.Color((m.material as THREE.MeshStandardMaterial).color ?? '#888');
    for (let i = 0; i < geo.attributes.position.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(geo.index.getX(i) + n0);
    else for (let i = 0; i < geo.attributes.position.count; i++) idx.push(i + n0);
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx);
  out.computeBoundingBox(); const b = out.boundingBox!; const s = HEIGHT / (b.max.y - b.min.y);
  out.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); out.scale(s, s, s);
  out.computeVertexNormals();
  return out;
}
