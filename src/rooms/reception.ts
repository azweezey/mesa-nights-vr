// 03-04 Reception: bright plaster lobby, ribbed arch to the hall, gold neon rings reading MESA NIGHTS, indigo serpentine seating,
// a framed-records wall lit blue, white desk with embossed logo and a receptionist, giant floor type.
import * as THREE from 'three';
import { PAL, std, glow, box, block, rbox, plane, floorPlane, group, canvasTex, text, archShape } from '../kit';
import { pbr, model, human, type Ctx } from '../assets';

const W = 7, D0 = 0, D1 = -16, H = 5.6;

export async function buildReception(ctx: Ctx) {
  const { scene } = ctx; const root = group(scene);
  const [terrazzo, plaster, velvet] = await Promise.all([
    pbr('terrazzo_tiles', { repeat: [5, 6], color: '#efe9e0', roughness: 0.35 }),
    pbr('painted_plaster_wall', { repeat: [3, 2], color: '#f1ebe2', roughness: 0.95, normalScale: 0.5 }),
    pbr('velour_velvet', { repeat: [3, 1], color: '#3a3f9a', roughness: 1 }),
  ]);
  floorPlane(root, W * 2, D0 - D1, terrazzo, 0, 0.01, (D0 + D1) / 2);
  // giant floor type
  const ft = canvasTex(2048, 512, (g, w, h) => text(g, 'MESA NIGHTS', w / 2, h / 2 + 30, '700 300px Outfit', 'rgba(18,16,30,.9)', 30));
  const ftm = floorPlane(root, 9, 2.25, new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 1.4, 0.02, -4.2);
  ftm.rotation.z = Math.PI / 2 + 0.25; ftm.receiveShadow = true;
  // walls
  for (const s of [-1, 1]) plane(root, D0 - D1, H, plaster, s * W, H / 2, (D0 + D1) / 2, -s * Math.PI / 2);
  plane(root, W * 2, H, plaster, 0, H / 2, D0 - 0.01, Math.PI);
  // back wall with the ribbed arch cut out
  const shape = new THREE.Shape(); shape.moveTo(-W, 0); shape.lineTo(W, 0); shape.lineTo(W, H); shape.lineTo(-W, H); shape.lineTo(-W, 0);
  const hole = archShape(3.2, 2.9); shape.holes.push(hole);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), plaster); back.position.set(0, 0, D1); back.receiveShadow = true; root.add(back);
  // ribbed arch: nested arch rings stepping into the wall
  const ribM = std('#f4eee6', 0.85);
  for (let i = 0; i < 9; i++) {
    const w0 = 3.2 + i * 0.26, h0 = 2.9 + i * 0.12;
    const ring = archShape(w0 + 0.22, h0 + 0.1); ring.holes.push(archShape(w0, h0));
    const g = new THREE.ExtrudeGeometry(ring, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 32 });
    const m = new THREE.Mesh(g, ribM); m.position.set(0, 0, D1 + 0.05 + (8 - i) * 0.03 - 0.3 + (i % 2) * 0.06); m.castShadow = m.receiveShadow = true; root.add(m);
  }
  // ceiling with linear light slots
  const ceil = plane(root, W * 2, D0 - D1, std('#f6f2ec', 0.9), 0, H, (D0 + D1) / 2); ceil.rotation.x = Math.PI / 2;
  for (const x of [-4.5, -1.5, 1.5, 4.5]) box(root, 0.1, 0.03, 13, glow('#fff4e0', 2.2), x, H - 0.02, -8);
  for (const s of [-1, 1]) box(root, 0.05, 0.05, D0 - D1, glow('#fff0d8', 1.6), s * (W - 0.05), H - 0.12, (D0 + D1) / 2);

  // records wall on the right: navy wall, generic discs in frames, lit blue
  const rw = group(root, W - 0.02, 0, -8, -Math.PI / 2);
  block(rw, 11, H - 0.4, 0.06, std('#141838', 0.7), 0, 0.2, 0);
  box(rw, 11, 0.04, 0.05, glow('#4f6dff', 3), 0, 0.22, 0.06); box(rw, 11, 0.04, 0.05, glow('#4f6dff', 3), 0, H - 0.22, 0.06);
  const frameM = std('#d9d3c8', 0.4, 0.6), matM = std('#0c0e22', 0.9), discs = [std('#d7b56a', 0.18, 1), std('#c9ccd2', 0.15, 1), std('#e8c46e', 0.22, 1)];
  const discG = new THREE.CylinderGeometry(0.27, 0.27, 0.012, 48);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
    const x = -4.6 + c * 1.15, y = 0.95 + r * 1.1;
    box(rw, 0.86, 0.98, 0.05, frameM, x, y, 0.06); box(rw, 0.78, 0.9, 0.02, matM, x, y, 0.09);
    const d = new THREE.Mesh(discG, discs[(r * 3 + c) % 3]); d.rotation.x = Math.PI / 2; d.position.set(x, y + 0.08, 0.105); rw.add(d);
    box(rw, 0.4, 0.06, 0.01, std('#e9e4da', 0.6), x, y - 0.33, 0.105);
  }
  // indigo serpentine seating: segments along an S curve
  const seat = std('#2d3289', 1); seat.map = velvet.map; seat.normalMap = velvet.normalMap; seat.color.set('#3f4bd8'); seat.map = null; seat.roughness = 0.9;
  for (let i = 0; i < 22; i++) {
    const u = i / 21, x = 2.0 + Math.sin(u * Math.PI * 1.6) * 1.4, z = -4.8 - u * 6.6;
    const dx = Math.cos(u * Math.PI * 1.6) * 1.4 * Math.PI * 1.6, ang = Math.atan2(dx, -6.6);
    rbox(root, 0.95, 0.42, 0.34, 0.12, seat, x, 0.21, z, ang);
    if (i % 2 === 0) rbox(root, 0.18, 0.4, 0.34, 0.08, seat, x + Math.cos(ang) * 0.45, 0.6, z - Math.sin(ang) * 0.45, ang);
  }
  // gold neon rings with MESA NIGHTS
  const neon = glow('#ffc76a', 3.4);
  const rings = group(root, 1.9, 3.9, -8.8);
  for (const [r, x, y] of [[1.15, 0, 0], [0.75, 1.55, -0.35], [0.5, -1.3, 0.4]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 10, 96), neon); t.position.set(x, y, 0); rings.add(t); }
  const word = canvasTex(1024, 192, (g, w, h) => { g.shadowColor = '#ffb347'; g.shadowBlur = 18; text(g, 'MESA NIGHTS', w / 2, h / 2 + 10, 'italic 400 120px "Playfair Display"', '#ffe2a8', 6); });
  plane(rings, 2.3, 0.43, new THREE.MeshBasicMaterial({ map: word, transparent: true, toneMapped: false, depthWrite: false }), 0, 0, 0.02);
  for (const x of [-0.6, 0.6]) box(rings, 0.01, 1.6, 0.01, std('#888', 0.4, 1), x, 0.9, 0);
  // white desk with embossed logo, receptionist behind it
  const deskM = std('#f6f3ee', 0.25, 0, { envMapIntensity: 1.2 });
  const desk = group(root, 4.4, 0, -13.2, -0.25);
  rbox(desk, 3.2, 1.08, 0.8, 0.12, deskM, 0, 0.54, 0); rbox(desk, 3.3, 0.05, 0.9, 0.02, std('#e6dfd3', 0.3), 0, 1.1, 0);
  const emb = canvasTex(1024, 256, (g, w, h) => { text(g, 'MESA NIGHTS', w / 2, h / 2 + 18, '400 110px Cinzel', '#d8d2c6', 14); });
  plane(desk, 2.4, 0.6, new THREE.MeshStandardMaterial({ map: emb, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }), 0, 0.58, 0.405);
  box(desk, 3.2, 0.02, 0.02, glow('#ffe7bd', 2), 0, 0.03, 0.4);
  const logo = canvasTex(1024, 256, (g, w, h) => text(g, 'MESA NIGHTS', w / 2, h / 2 + 18, '400 120px Cinzel', '#c9a061', 16));
  plane(root, 3.6, 0.9, new THREE.MeshStandardMaterial({ map: logo, transparent: true, metalness: 1, roughness: 0.3 }), 4.6, 3.4, D1 + 0.02);
  const rec = await human('woman', 'Idle', 1.2); rec.root.position.set(4.5, 0, -14.2); rec.root.rotation.y = -0.25 + 0.0; root.add(rec.root);
  // plants
  for (const [x, z, s] of [[-5.8, -14.6, 2.1], [6.2, -1.2, 1.8], [-2.4, -15.1, 1.6]] as const) { const p = await model('potted_plant_02', s); p.position.set(x, 0, z); root.add(p); }
  // side benches on the left wall
  const bench = std('#e9e3d8', 0.6);
  rbox(root, 0.55, 0.45, 5.5, 0.1, bench, -W + 0.45, 0.225, -7);
  return { update(_p: number, _t: number, dt: number) { rec.mixer.update(dt); } };
}
export const RECEPTION_PAL = PAL;
