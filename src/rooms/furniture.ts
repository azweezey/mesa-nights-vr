// Shared furniture built from rounded boxes.
import * as THREE from 'three';
import { rbox, group, box, cyl, std } from '../kit';

/** Chunky low modular lounge (folded cushions), one module 0.95 wide; returns the group. */
export function chunky(parent: THREE.Object3D, m: THREE.Material, x: number, z: number, ry: number, modules: number, corner = false) {
  const g = group(parent, x, 0, z, ry);
  for (let i = 0; i < modules; i++) {
    const cx = (i - (modules - 1) / 2) * 0.95;
    for (let k = 0; k < 2; k++) rbox(g, 0.94, 0.2, 0.92 - k * 0.06, 0.09, m, cx, 0.1 + k * 0.17, 0.02 + k * 0.02);
    for (let k = 0; k < 3; k++) { const b = rbox(g, 0.94, 0.22, 0.26, 0.1, m, cx, 0.45 + k * 0.15, -0.36 + k * 0.035); b.rotation.x = -0.25; }
  }
  if (corner) for (let k = 0; k < 3; k++) { const b = rbox(g, 0.26, 0.22, 0.9, 0.1, m, (modules / 2) * 0.95 - 0.13, 0.45 + k * 0.15, 0); b.rotation.z = 0.2; }
  return g;
}
/** Simple record shelf with generic sleeves. */
export function recordShelf(parent: THREE.Object3D, x: number, z: number, ry: number, w: number, h: number, seed = 1) {
  const g = group(parent, x, 0, z, ry), wood = std('#6b4528', 0.55);
  box(g, w, h, 0.04, std('#1a1410', 0.8), 0, h / 2, -0.17);
  const rows = Math.floor(h / 0.42); let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const sleeves = ['#c9a061', '#283079', '#b2452f', '#e8dfcf', '#1d1d24', '#3d5b8c', '#d7a24b', '#6d2b3a', '#2f6f6a'].map(c => std(c, 0.7));
  for (let r = 0; r <= rows; r++) box(g, w, 0.03, 0.36, wood, 0, r * 0.42, 0);
  for (const sx of [-1, 1]) box(g, 0.04, h, 0.36, wood, sx * w / 2, h / 2, 0);
  for (let r = 0; r < rows; r++) { let px = -w / 2 + 0.06;
    while (px < w / 2 - 0.1) { const t = 0.008 + rnd() * 0.012; if (rnd() < 0.08) { px += 0.12; continue; }
      box(g, t, 0.32, 0.32, sleeves[Math.floor(rnd() * sleeves.length)], px, r * 0.42 + 0.18, 0); px += t + 0.002; } }
  return g;
}
/** Round side table. */
export function sideTable(parent: THREE.Object3D, x: number, z: number, m: THREE.Material) { cyl(parent, 0.28, 0.28, 0.03, 32, m, x, 0.45, z); cyl(parent, 0.03, 0.03, 0.44, 8, m, x, 0.22, z); cyl(parent, 0.18, 0.18, 0.02, 24, m, x, 0.01, z); }
