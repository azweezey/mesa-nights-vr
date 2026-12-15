// Building kit: palette, PBR helpers, geometry helpers, canvas textures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const PAL = {
  night: '#050814', panel: '#0a1020', cream: '#f5f0e8', creamWarm: '#e1d4bd', stone: '#a8a29a',
  gold: '#f5c56b', goldDeep: '#e8a848', ember: '#39281d', warm: '#705132', sage: '#426356', red: '#5e2a24',
  indigo: '#262a6b', teal: '#2fb7b0', blue: '#3d5bff',
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const ramp = (p: number, a: number, b: number) => THREE.MathUtils.smoothstep(p, a, b);
export type V3 = [number, number, number];

const mats = new Map<string, THREE.Material>();
export function std(color: string, roughness = 0.8, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const k = 's' + color + roughness + metalness + JSON.stringify(extra);
  let m = mats.get(k) as THREE.MeshStandardMaterial | undefined;
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }); mats.set(k, m); }
  return m;
}
/** Emissive "light source" material; boost > 1 feeds the bloom. */
export function glow(color: string, boost = 1): THREE.MeshBasicMaterial {
  const k = 'g' + color + boost; let m = mats.get(k) as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(boost) }); mats.set(k, m); }
  return m;
}
export const brass = () => std('#c9a061', 0.32, 1);
export const blackGloss = () => std('#07070a', 0.12, 0.1);

const geos = new Map<string, THREE.BufferGeometry>();
export function boxGeo(w: number, h: number, d: number) { const k = 'b' + w + ',' + h + ',' + d; let g = geos.get(k); if (!g) { g = new THREE.BoxGeometry(w, h, d); geos.set(k, g); } return g; }
export function roundGeo(w: number, h: number, d: number, r: number, seg = 3) { const k = 'r' + w + ',' + h + ',' + d + ',' + r + ',' + seg; let g = geos.get(k); if (!g) { g = new RoundedBoxGeometry(w, h, d, seg, r); geos.set(k, g); } return g; }

export function put<T extends THREE.Object3D>(parent: THREE.Object3D, o: T, x = 0, y = 0, z = 0, ry = 0): T { o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o; }
function mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true) { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; return o; }
export function box(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) { return put(p, mesh(boxGeo(w, h, d), m), x, y, z, ry); }
export function block(p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y0: number, z: number, ry = 0) { return box(p, w, h, d, m, x, y0 + h / 2, z, ry); }
export function rbox(p: THREE.Object3D, w: number, h: number, d: number, r: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) { return put(p, mesh(roundGeo(w, h, d, r), m), x, y, z, ry); }
export function cyl(p: THREE.Object3D, rt: number, rb: number, h: number, seg: number, m: THREE.Material, x: number, y: number, z: number) { return put(p, mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z); }
export function plane(p: THREE.Object3D, w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) { return put(p, mesh(new THREE.PlaneGeometry(w, h), m, false), x, y, z, ry); }
export function floorPlane(p: THREE.Object3D, w: number, d: number, m: THREE.Material, x: number, y: number, z: number) { const f = put(p, mesh(new THREE.PlaneGeometry(w, d), m, false), x, y, z); f.rotation.x = -Math.PI / 2; return f; }
export function group(p: THREE.Object3D, x = 0, y = 0, z = 0, ry = 0) { return put(p, new THREE.Group(), x, y, z, ry); }

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, spacing = 0, align: CanvasTextAlign = 'center') {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.letterSpacing = spacing + 'px'; g.fillText(s, x, y);
}
export function imageTex(img: HTMLImageElement): THREE.Texture { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }
/** Shape with an arched top (width w, spring height h0, radius w/2), optional thickness ring. */
export function archShape(w: number, h0: number, inset = 0): THREE.Shape {
  const r = w / 2 - inset, s = new THREE.Shape();
  s.moveTo(-r, 0); s.lineTo(-r, h0); s.absarc(0, h0, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return s;
}
