// 01-02 Entrance: a dense brass wire-lattice passage cut into a granite facade, gold wordmark above, brick pavers, warm LED at the base.
import * as THREE from 'three';
import { PAL, std, glow, box, block, plane, floorPlane, group, canvasTex, text } from '../kit';
import { pbr, type Ctx } from '../assets';

const Z0 = 0.6, Z1 = 16, IN = 1.6, OUT = 3.6, H = 4.2, TOP = 5.4;

/** Grid lines filling an axis-aligned box: long segments, no per-cell duplication. */
function grid(out: number[], col: number[], x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: number, bright: (x: number, y: number, z: number) => number) {
  const nx = Math.max(1, Math.round((x1 - x0) / s)), ny = Math.max(1, Math.round((y1 - y0) / s)), nz = Math.max(1, Math.round((z1 - z0) / s));
  const X = (i: number) => x0 + (x1 - x0) * i / nx, Y = (i: number) => y0 + (y1 - y0) * i / ny, Zf = (i: number) => z0 + (z1 - z0) * i / nz;
  const seg = (a: number[], b: number[]) => { out.push(...a, ...b); for (const v of [a, b]) { const k = bright(v[0], v[1], v[2]); col.push(1.0 * k, 0.56 * k, 0.14 * k); } };
  for (let j = 0; j <= ny; j++) for (let k = 0; k <= nz; k++) seg([x0, Y(j), Zf(k)], [x1, Y(j), Zf(k)]);
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) seg([X(i), y0, Zf(k)], [X(i), y1, Zf(k)]);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) seg([X(i), Y(j), z0], [X(i), Y(j), z1]);
}

export async function buildEntrance(ctx: Ctx) {
  const { scene, mobile } = ctx;
  const root = group(scene);
  const [granite, pavers] = await Promise.all([
    pbr('granite_wall', { repeat: [4, 2], color: '#b9b4ad', roughness: 0.9 }),
    pbr('rectangular_paving', { repeat: [3, 12], color: '#9a958f', roughness: 1 }),
  ]);
  // facade: granite with the passage opening
  const fw = (x0: number, x1: number, y0: number, y1: number) => block(root, x1 - x0, y1 - y0, 0.6, granite, (x0 + x1) / 2, y0, Z1 + 0.3);
  fw(-15, -OUT, 0, 11); fw(OUT, 15, 0, 11); fw(-OUT, OUT, TOP + 0.4, 11);
  // the lattice face: a dark band at the top where the gold letters sit (ref 01)
  block(root, OUT * 2, 0.4, 0.3, std('#1a1712', 0.6, 0.4), 0, TOP, Z1 + 0.15);
  const sign = canvasTex(2048, 360, (g, w, h) => { g.shadowColor = 'rgba(255,190,90,.55)'; g.shadowBlur = 14; text(g, 'MESA NIGHTS', w / 2, h / 2 + 8, '400 250px Cinzel', '#f6cf86', 22); });
  const sm = new THREE.MeshStandardMaterial({ map: sign, transparent: true, metalness: 0.9, roughness: 0.25, emissive: new THREE.Color('#f5c56b'), emissiveMap: sign, emissiveIntensity: 1.6 });
  plane(root, 6.6, 1.16, sm, -0.2, TOP + 1.25, Z1 + 0.62);
  // ground: pavers outside and through the passage
  floorPlane(root, 7.2, 40, pavers, 0, 0.005, 0);
  floorPlane(root, 30, 22, await pbr('rectangular_paving', { repeat: [9, 7], color: '#6f6b66', roughness: 1 }), 0, 0.0, 27);

  // brass wire lattice (one LineSegments)
  const s = mobile ? 0.3 : 0.18, pos: number[] = [], col: number[] = [];
  const bright = (x: number, y: number) => { const inner = 1 - Math.min(1, (Math.abs(x) - IN) / (OUT - IN)); return 0.3 + 0.75 * Math.exp(-y * 0.9) + 0.25 * inner + 0.15 * Math.exp(-Math.abs(y - H) * 1.5); };
  const chunk = 1.8;
  for (let z = Z0, k = 0; z < Z1 - 0.01; z += chunk, k++) {
    const z1 = Math.min(Z1, z + chunk);
    for (const sx of [-1, 1]) { const h = H + [0, 0.5, 0.25, 0.75][(k + (sx > 0 ? 1 : 0)) % 4]; grid(pos, col, sx > 0 ? IN : -OUT, sx > 0 ? OUT : -IN, 0, Math.min(h, TOP), z, z1, s, bright); }
    const drop = [0.6, 1.0, 0.3, 0.8][k % 4];
    grid(pos, col, -IN, IN, TOP - drop - 0.2, TOP, z, z1, s, bright);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  root.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: mobile ? 1 : 0.85 })));
  // warm backing behind the lattice so it reads as a gold volume, as in the photos
  const back = canvasTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#c07a26'); gr.addColorStop(0.25, '#7a4a16'); gr.addColorStop(1, '#2a1708'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const backMat = new THREE.MeshBasicMaterial({ map: back });
  for (const sx of [-1, 1]) plane(root, Z1 - Z0, TOP, backMat, sx * (OUT + 0.02), TOP / 2, (Z0 + Z1) / 2, -sx * Math.PI / 2);
  const ceilBack = plane(root, OUT * 2, Z1 - Z0, new THREE.MeshBasicMaterial({ color: '#3a2610' }), 0, TOP + 0.02, (Z0 + Z1) / 2); ceilBack.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) box(root, 0.05, 0.04, Z1 - Z0, glow('#ffb35c', 4), sx * (IN + 0.03), 0.06, (Z0 + Z1) / 2);
  for (const sx of [-1, 1]) box(root, 0.04, 0.04, Z1 - Z0, glow('#ffcf8a', 2.2), sx * (IN - 0.02), H - 0.05, (Z0 + Z1) / 2);

  // glass doors with brass frames at the end of the passage (z = 0)
  const brassM = std('#c9a061', 0.3, 1);
  block(root, 30, 11, 0.4, std('#16131a', 0.9), 0, 0, -0.2).visible = false;
  for (const sx of [-1, 1]) block(root, OUT - 1.65, TOP, 0.3, std('#1b1715', 0.8), sx * (1.65 + (OUT - 1.65) / 2), 0, 0);
  block(root, 3.3, TOP - 3.5, 0.3, std('#1b1715', 0.8), 0, 3.5, 0);
  const glass = new THREE.MeshStandardMaterial({ color: '#d9c7a8', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.16, envMapIntensity: 2 });
  const doors: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const hinge = group(root, sx * 1.62, 0, 0.05); doors.push(hinge);
    for (const [w, h, x, y] of [[1.6, 0.06, 0.8, 3.44], [1.6, 0.08, 0.8, 0.04], [0.06, 3.48, 0.03, 1.74], [0.06, 3.48, 1.57, 1.74]] as const) box(hinge, w, h, 0.06, brassM, -sx * x, y, 0);
    box(hinge, 1.52, 3.36, 0.02, glass, -sx * 0.8, 1.74, 0);
    box(hinge, 0.03, 0.9, 0.08, brassM, -sx * 1.4, 1.2, 0.05);
  }
  return {
    update(p: number) { const open = THREE.MathUtils.smoothstep(p, 0.035, 0.08) * 1.65; doors[0].rotation.y = open; doors[1].rotation.y = -open; },
  };
}
export const ENTRANCE_PAL = PAL;
