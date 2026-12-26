// Visual upgrade pass for the Mesa Nights label walk-through:
// warm studio PMREM environment (amber key softboxes + cool desert-night rim), darker honed floors,
// dark ceilings with warm recessed light coves, soft contact shadows, and Sculta-built studio props.
// Props are merged by material and drawn once per room, and every cove / shadow set is one merged mesh,
// so the pass adds only a handful of draw calls per stop.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// ---------- studio environment (PMREM) ----------
// Warm tungsten softbox strips overhead, a cool blue desert-night fill from one side, amber bounce from the other.
export function studioEnvironment(): THREE.Scene {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(24, 12, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.10, 0.075, 0.06), side: THREE.BackSide })));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.04, 0.025) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -5.99; env.add(floor);
  const panel = (w: number, h: number, color: [number, number, number], intensity: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, Math.min(pos[1], 1), 0); env.add(m);
  };
  for (let i = -2; i <= 2; i++) panel(1.6, 16, i % 2 === 0 ? [1.0, 0.78, 0.5] : [1.0, 0.9, 0.72], i % 2 === 0 ? 6 : 3.5, [i * 4.2, 5.9, 0]);
  panel(20, 1.2, [1.0, 0.72, 0.4], 4, [0, 5.2, -11.6]);          // amber cove strips
  panel(20, 1.2, [1.0, 0.72, 0.4], 4, [0, 5.2, 11.6]);
  panel(14, 5, [0.35, 0.5, 1.0], 1.3, [-11.8, 0.5, 0]);          // cool desert-night rim
  panel(14, 5, [1.0, 0.62, 0.32], 1.1, [11.8, 0.5, 0]);          // warm amber fill
  panel(16, 4, [1.0, 0.8, 0.55], 0.7, [0, 0.8, 11.8]);
  panel(16, 4, [0.02, 0.015, 0.02], 1, [0, 0.8, -11.8]);         // dark panel: contrast lines in reflections
  return env;
}

// ---------- procedural textures ----------
function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void, srgb: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

// dark honed walnut boards: 0.2 m planks running along the texture's x axis, staggered joints, fine grain. One tile = 2.4 m.
function woodFloorTexture() {
  return canvasTexture(512, (ctx, size) => {
    const rand = rng(11), rows = 12, h = size / rows;
    for (let r = 0; r < rows; r++) {
      const tone = 150 + Math.floor(rand() * 50);
      ctx.fillStyle = 'rgb(' + tone + ',' + Math.floor(tone * 0.97) + ',' + Math.floor(tone * 0.93) + ')';
      ctx.fillRect(0, r * h, size, h);
      for (let k = 0; k < 40; k++) { // grain
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,235,210,0.05)' : 'rgba(0,0,0,0.08)';
        const y = r * h + rand() * h; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y + (rand() - 0.5) * 3); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, Math.round(r * h), size, 1.5);       // plank seam
      const joints = 2, off = rand();
      for (let j = 0; j < joints; j++) { const x = ((j + off) / joints) * size; ctx.fillRect(Math.round(x), r * h, 1.5, h); }
    }
  }, true);
}

// honed concrete / stone: cloudy mottling + faint 1.2 m tile seams. One tile = 4.8 m.
function stoneFloorTexture() {
  return canvasTexture(512, (ctx, size) => {
    const rand = rng(7);
    ctx.fillStyle = '#a6a29c'; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 260; i++) {
      const x = rand() * size, y = rand() * size, r = 12 + rand() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.32)'; ctx.lineWidth = 1.5;
    for (let i = 0; i <= 4; i++) { const p = Math.round(i * size / 4) + 0.5; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke(); }
  }, true);
}

// warm acoustic wood slats: vertical walnut slats with dark gaps. One tile = 1.6 m (8 slats).
function slatWallTexture() {
  return canvasTexture(256, (ctx, size) => {
    const rand = rng(3), n = 8, w = size / n;
    ctx.fillStyle = '#1a120c'; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < n; i++) {
      const tone = 170 + Math.floor(rand() * 40);
      ctx.fillStyle = 'rgb(' + tone + ',' + Math.floor(tone * 0.72) + ',' + Math.floor(tone * 0.48) + ')';
      ctx.fillRect(i * w + w * 0.18, 0, w * 0.8, size);
      ctx.fillStyle = 'rgba(255,220,170,0.10)'; ctx.fillRect(i * w + w * 0.18, 0, 2, size);
    }
  }, true);
}

// soft round contact shadow
function shadowTexture(): THREE.CanvasTexture {
  const t = canvasTexture(128, (ctx, size) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.5);
    g.addColorStop(0, 'rgba(255,255,255,0.8)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(0.8, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  }, false);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// world-space planar UVs (x/z for floors, along-wall/height for walls)
function planarUv(m: THREE.Mesh, metresPerTile: number, wall: boolean) {
  const g = m.geometry = m.geometry.clone();
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), v = new THREE.Vector3();
  const n = g.attributes.normal, nv = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
    if (!wall) { uv[i * 2] = v.x / metresPerTile; uv[i * 2 + 1] = v.z / metresPerTile; }
    else {
      nv.fromBufferAttribute(n, i).transformDirection(m.matrixWorld);
      uv[i * 2] = (Math.abs(nv.x) > Math.abs(nv.z) ? v.z : v.x) / metresPerTile; uv[i * 2 + 1] = v.y / metresPerTile;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ---------- room surfaces ----------
interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
const boxOf = (o: THREE.Object3D): Box => { const b = new THREE.Box3().setFromObject(o); return { x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z }; };

interface RoomLook {
  floor?: { kind: 'wood' | 'stone'; color: number; rough: number };
  ceiling?: number;          // dark ceiling colour
  walls?: { color: number; slats?: boolean };
  cove?: { y: number; x0: number; x1: number; z0: number; z1: number; inset?: number };  // rectangle of warm cove strips just under the ceiling
}
// Keyed by room group name (rooms/*.ts). Venue / stage stay as they are (show lighting).
const LOOKS: Record<string, RoomLook> = {
  entrance: {},
  reception: { floor: { kind: 'stone', color: 0x6e675f, rough: 0.38 }, ceiling: 0x2a2522, cove: { y: 5.6, x0: -7, x1: 7, z0: -16, z1: 0 } },
  hall: { floor: { kind: 'stone', color: 0x5c5852, rough: 0.4 } },
  control: { floor: { kind: 'wood', color: 0x6a4a34, rough: 0.34 }, cove: { y: 3.4, x0: -6, x1: 6, z0: -52, z1: -40 } },
  marketing: { floor: { kind: 'stone', color: 0x6a6660, rough: 0.4 } },
  green: { floor: { kind: 'wood', color: 0x6e4a30, rough: 0.36 }, cove: { y: 3.4, x0: -6, x1: 6, z0: -141, z1: -127 } },
  rights: { floor: { kind: 'wood', color: 0x8a6a52, rough: 0.36 }, cove: { y: 3.35, x0: 35.8, x1: 44.2, z0: -63.6, z1: -56.4 } },
  'room-mix': { cove: { y: 4.4, x0: 73.9, x1: 86.1, z0: -66.1, z1: -53.9, inset: 0.35 } },
};

let woodTex: THREE.Texture | null = null, stoneTex: THREE.Texture | null = null, slatTex: THREE.Texture | null = null;

function coveMesh(c: NonNullable<RoomLook['cove']>): THREE.Mesh {
  const inset = c.inset ?? 0.22, w = 0.09, t = 0.025, y = c.y - 0.07;
  const x0 = c.x0 + inset, x1 = c.x1 - inset, z0 = c.z0 + inset, z1 = c.z1 - inset;
  const geos: THREE.BufferGeometry[] = [];
  const add = (sx: number, sy: number, sz: number, x: number, z: number) => { const g = new THREE.BoxGeometry(sx, sy, sz); g.translate(x, y, z); geos.push(g); };
  add(x1 - x0, t, w, (x0 + x1) / 2, z0); add(x1 - x0, t, w, (x0 + x1) / 2, z1);
  add(w, t, z1 - z0, x0, (z0 + z1) / 2); add(w, t, z1 - z0, x1, (z0 + z1) / 2);
  // a dark recess lip above each strip makes the cove read as recessed
  const m = new THREE.Mesh(mergeGeometries(geos, false)!, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.74, 0.42).multiplyScalar(1.6), toneMapped: false, fog: true }));
  m.name = 'upgrade-coves';
  return m;
}

/** Restyle one built + optimized room. Returns how many draw calls it adds (coves). */
export function restyleRoom(room: THREE.Group): number {
  const look = LOOKS[room.name]; if (!look) return 0;
  room.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  room.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(m); });
  for (const m of meshes) {
    const mat = m.material as THREE.MeshLambertMaterial;
    if (Array.isArray(m.material) || !mat.color) continue;
    const b = boxOf(m), dx = b.x1 - b.x0, dy = b.y1 - b.y0, dz = b.z1 - b.z0;
    const flat = dy < 0.05 && dx > 3 && dz > 3;
    if (flat && b.y1 < 0.06 && look.floor && mat.map) {
      // main floor: keep nothing of the old bright tint; new honed texture, PBR so it catches the studio environment
      planarUv(m, look.floor.kind === 'wood' ? 2.4 : 4.8, false);
      m.material = new THREE.MeshStandardMaterial({ map: look.floor.kind === 'wood' ? (woodTex ??= woodFloorTexture()) : (stoneTex ??= stoneFloorTexture()), color: look.floor.color, roughness: look.floor.rough, metalness: 0.0, envMapIntensity: 0.7 });
    } else if (flat && look.ceiling !== undefined && b.y0 > 3 && !mat.map && mat.type === 'MeshLambertMaterial') {
      m.material = new THREE.MeshLambertMaterial({ color: look.ceiling });
    } else if (look.walls && dy > 2.5 && ((dx < 0.5 && dz > 3) || (dz < 0.5 && dx > 3) || (dx > 3 && dz > 3 && b.z1 - b.z0 < 0.5))) {
      planarUv(m, 1.6, true);
      m.material = new THREE.MeshStandardMaterial({ map: look.walls.slats ? (slatTex ??= slatWallTexture()) : null, color: look.walls.color, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 });
    }
  }
  // rights office walls are boxes: front/back span x, sides span z; the combined check above catches the side walls only if thin.
  // rights office walls were merged into boxes spanning the whole room, so pick them (and the floor) by colour
  if (room.name === 'rights') {
    for (const m of meshes) {
      const mat = m.material as THREE.MeshLambertMaterial;
      const hex = mat.color?.getHexString();
      if (hex === '3b2c20' && mat.type === 'MeshLambertMaterial') {
        planarUv(m, 2.4, false);
        m.material = new THREE.MeshStandardMaterial({ map: (woodTex ??= woodFloorTexture()), color: 0x8a6a52, roughness: 0.36, envMapIntensity: 0.7 });
      } else if ((hex === '111626' || hex === '192138') && mat.type === 'MeshLambertMaterial') {
        planarUv(m, 1.6, true);
        m.material = new THREE.MeshStandardMaterial({ map: (slatTex ??= slatWallTexture()), color: 0x6a5646, roughness: 0.6, envMapIntensity: 0.4 });
      }
    }
  }
  if (look.cove) { room.add(coveMesh(look.cove)); return 1; }
  return 0;
}

// ---------- props ----------
interface Part { geo: THREE.BufferGeometry; mat: THREE.Material }
function parts(root: THREE.Object3D): Part[] {
  root.updateMatrixWorld(true);
  const out: Part[] = [];
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
    out.push({ geo: geo.index ? geo.toNonIndexed() : geo, mat: m.material as THREE.Material });
  });
  return out;
}
/** One shared PBR material for every prop. Colour, roughness, metalness and glow are baked per vertex,
 *  so all props in a room merge into a single draw call. */
function propMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.0 });
  m.name = 'upgrade-props';
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurf; attribute vec3 aEmit; varying vec2 vSurf; varying vec3 vEmit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = aSurf; vEmit = aEmit;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurf; varying vec3 vEmit;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vEmit;');
  };
  m.customProgramCacheKey = () => 'upgrade-props';
  return m;
}

/** Bake each part's material into vertex attributes and merge the whole prop into one geometry. */
function bakeProp(list: Part[]): THREE.BufferGeometry {
  const geos = list.map(({ geo, mat }) => {
    const s = mat as THREE.MeshStandardMaterial;
    const n = geo.attributes.position.count;
    const col = new Float32Array(n * 3), surf = new Float32Array(n * 2), emit = new Float32Array(n * 3);
    const glow = s.emissive && s.emissive.getHex() !== 0 ? (s.emissiveIntensity ?? 1) * 1.8 : 0;
    for (let i = 0; i < n; i++) {
      col[i * 3] = s.color.r; col[i * 3 + 1] = s.color.g; col[i * 3 + 2] = s.color.b;
      surf[i * 2] = s.roughness ?? 0.5; surf[i * 2 + 1] = s.metalness ?? 0;
      if (glow) { emit[i * 3] = s.emissive.r * glow; emit[i * 3 + 1] = s.emissive.g * glow; emit[i * 3 + 2] = s.emissive.b * glow; }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSurf', new THREE.BufferAttribute(surf, 2));
    geo.setAttribute('aEmit', new THREE.BufferAttribute(emit, 3));
    return geo;
  });
  return geos.length === 1 ? geos[0] : mergeGeometries(geos, false)!;
}

type Place = { x: number; y?: number; z: number; ry?: number; s?: number };
interface Shadow { x: number; z: number; w: number; d: number; y?: number; ry?: number }

// Where each prop goes (world metres). Kept against walls / behind furniture, clear of walkways, panels and teleport spots.
const PLACES: Record<string, Partial<Record<PropName, Place[]>>> = {
  reception: {
    lamp: [{ x: -6.2, z: -1.4 }, { x: 6.2, z: -14.6 }],
    panel: [{ x: -6.93, y: 2.0, z: -12.6, ry: Math.PI / 2 }, { x: -6.93, y: 2.0, z: -2.2, ry: Math.PI / 2 }],
  },
  hall: {
    panel: [{ x: -5.93, y: 2.0, z: -22.5, ry: Math.PI / 2 }, { x: -5.93, y: 2.0, z: -30.5, ry: Math.PI / 2 }],
    lamp: [{ x: 5.3, z: -37.8 }],
  },
  control: {
    monitor: [{ x: -4.05, z: -47.0, ry: 0.62 }, { x: 2.75, z: -47.3, ry: -0.5 }],
    panel: [{ x: 5.93, y: 2.05, z: -49.6, ry: -Math.PI / 2 }],
    lamp: [{ x: -5.35, z: -50.6 }],
  },
  rights: {
    panel: [{ x: 35.98, y: 1.95, z: -60.0, ry: Math.PI / 2 }, { x: 44.02, y: 1.95, z: -60.0, ry: -Math.PI / 2 }],
    console: [{ x: 42.75, z: -63.2, ry: 0 }],
    lamp: [{ x: 36.6, z: -62.8 }],
  },
  'room-mix': {
    monitor: [{ x: 76.3, z: -64.4, ry: 0.7 }, { x: 83.7, z: -64.4, ry: -0.7 }],
    lamp: [{ x: 74.9, z: -57.2 }, { x: 85.1, z: -57.2 }],
  },
};
const SHADOWS: Record<string, Shadow[]> = {
  reception: [{ x: 4.4, z: -13.2, w: 4.0, d: 2.3, ry: -0.25 }, { x: -6.55, z: -7, w: 1.3, d: 6.1 }, { x: -6.2, z: -1.4, w: 0.8, d: 0.8 }, { x: 6.2, z: -14.6, w: 0.8, d: 0.8 }],
  hall: [{ x: -0.9, z: -26.6, w: 4.6, d: 5.2 }, { x: 5.3, z: -37.8, w: 0.8, d: 0.8 }],
  control: [{ x: -0.6, z: -46.4, w: 5.0, d: 1.7 }, { x: -0.2, z: -44.3, w: 1.1, d: 1.1 }, { x: -3.75, z: -47.7, w: 0.8, d: 0.8 }, { x: 2.55, z: -47.7, w: 0.8, d: 0.8 }, { x: -5.35, z: -50.6, w: 0.8, d: 0.8 }, { x: -4.0, z: -43.0, w: 2.3, d: 1.2 }],
  rights: [{ x: 41.8, z: -60.68, w: 2.3, d: 1.5, ry: -0.52 }, { x: 37.55, z: -61.1, w: 2.0, d: 1.0, ry: 0.52 }, { x: 42.75, z: -63.2, w: 2.3, d: 0.9 }, { x: 36.6, z: -62.8, w: 0.8, d: 0.8 }],
  'room-mix': [{ x: 80, z: -61.26, w: 0.9, d: 0.9 }, { x: 76.3, z: -64.4, w: 0.8, d: 0.8 }, { x: 83.7, z: -64.4, w: 0.8, d: 0.8 }, { x: 74.9, z: -57.2, w: 0.8, d: 0.8 }, { x: 85.1, z: -57.2, w: 0.8, d: 0.8 }],
  marketing: [{ x: -4.8, z: -74.8, w: 2.0, d: 1.2 }, { x: 5.4, z: -73.6, w: 2.0, d: 1.2 }],
  green: [{ x: -1.6, z: -138.6, w: 5.6, d: 4.4 }],
};
type PropName = 'monitor' | 'panel' | 'lamp' | 'console';
const FILES: Record<PropName, string> = { monitor: 'studio-monitor', panel: 'gold-record-panel', lamp: 'lamp-pedestal', console: 'walnut-console' };

export interface UpgradeStats { calls: number; tris: number; props: Record<string, { bytes: number; tris: number }> }

export async function loadUpgrade(base: string) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const names = Object.keys(FILES) as PropName[];
  const stats: UpgradeStats = { calls: 0, tris: 0, props: {} };
  const lib = {} as Record<PropName, THREE.BufferGeometry>;
  const propMat = propMaterial();
  await Promise.all(names.map(async n => {
    const url = base + 'models/' + FILES[n] + '.glb';
    const [gltf, bytes] = await Promise.all([loader.loadAsync(url), fetch(url).then(r => r.arrayBuffer()).then(b => b.byteLength).catch(() => 0)]);
    lib[n] = bakeProp(parts(gltf.scene));
    stats.props[FILES[n]] = { bytes, tris: lib[n].attributes.position.count / 3 };
  }));
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);

  /** Add this room's props, coves and contact shadows. Safe to call once per room after it is optimized. */
  const decorate = (room: THREE.Group) => {
    stats.calls += restyleRoom(room);
    const count = (g: THREE.BufferGeometry) => { stats.tris += g.attributes.position.count / 3; };
    const place = PLACES[room.name] ?? {};
    const baked: THREE.BufferGeometry[] = [];
    for (const n of Object.keys(place) as PropName[]) {
      // bake every placement of every prop into one geometry: one draw call for all props in the room
      for (const p of place[n]!) {
        const g = lib[n].clone();
        m4.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(up, p.ry ?? 0), new THREE.Vector3(p.s ?? 1, p.s ?? 1, p.s ?? 1));
        baked.push(g.applyMatrix4(m4));
      }
    }
    if (baked.length) {
      const mesh = new THREE.Mesh(baked.length === 1 ? baked[0] : mergeGeometries(baked, false)! , propMat);
      mesh.name = 'upgrade-props'; room.add(mesh); stats.calls++; count(mesh.geometry);
    }
    const sh = SHADOWS[room.name];
    if (sh) {
      const geos = sh.map(s => { const g = shadowGeo.clone(); m4.compose(new THREE.Vector3(s.x, s.y ?? 0.016, s.z), q.setFromAxisAngle(up, s.ry ?? 0), new THREE.Vector3(s.w, 1, s.d)); return g.applyMatrix4(m4); });
      const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, shadowMat);
      mesh.name = 'upgrade-shadows'; mesh.renderOrder = 1; room.add(mesh); stats.calls++;
    }
  };
  return { decorate, stats };
}
