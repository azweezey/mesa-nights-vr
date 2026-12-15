// 06 Control room (beige walls, black panels, wood-trim console, glossy amber wood floor, window into the live room),
// 08 live room in blue light with a black booth on a patterned rug, 07 felt-tile vocal booth with the mic.
import * as THREE from 'three';
import { std, glow, box, block, rbox, plane, floorPlane, group, cyl, canvasTex, text, put } from '../kit';
import { pbr, type Ctx } from '../assets';
import { buildConsole, headphoneStand, condenser, pencil } from './gear';

const W = 6, Z0 = -40, ZW = -52, Z2 = -64, H = 3.4;
const B = { x0: 2.2, x1: 6.4, z0: -56, z1: -63.8, h: 2.75 };

function wallWithHoles(w: number, h: number, holes: [number, number, number, number][], m: THREE.Material) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  for (const [x0, y0, x1, y1] of holes) { const p = new THREE.Path(); p.moveTo(x0, y0); p.lineTo(x0, y1); p.lineTo(x1, y1); p.lineTo(x1, y0); p.lineTo(x0, y0); s.holes.push(p); }
  const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
  const dm = m.clone(); dm.side = THREE.DoubleSide; const mesh = new THREE.Mesh(g, dm); mesh.receiveShadow = true; return mesh;
}
function inst(geo: THREE.BufferGeometry, m: THREE.Material, pts: THREE.Matrix4[], parent: THREE.Object3D) {
  const im = new THREE.InstancedMesh(geo, m, pts.length); pts.forEach((p, i) => im.setMatrixAt(i, p)); im.castShadow = false; im.receiveShadow = true; parent.add(im); return im;
}
const M = (x: number, y: number, z: number, rx = 0, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(1, 1, 1));

export async function buildStudio(ctx: Ctx) {
  const root = group(ctx.scene);
  const [wood, beige, oak, rugM, carpet] = await Promise.all([
    pbr('wood_floor', { repeat: [3, 6], color: '#e7a964', roughness: 0.5 }),
    pbr('beige_wall_001', { repeat: [3, 1], color: '#e6d3b5', roughness: 0.95, normalScale: 0.4 }),
    pbr('oak_veneer_01', { repeat: [3, 0.3], color: '#b97a45', roughness: 0.35 }),
    pbr('quatrefoil_jacquard_fabric', { repeat: [3, 3], color: '#b4473a', roughness: 1 }),
    pbr('dirty_carpet', { repeat: [2, 3], color: '#5d5f66', roughness: 1 }),
  ]);
  wood.roughness = 0.22; wood.envMapIntensity = 1.6;
  // ---------- control room ----------
  floorPlane(root, W * 2, Z0 - Z2, wood, 0, 0.01, (Z0 + Z2) / 2);
  for (const s of [-1, 1]) plane(root, ZW - Z0 < 0 ? Z0 - ZW : 12, H, beige, s * W, H / 2, (Z0 + ZW) / 2, -s * Math.PI / 2);
  const cc = plane(root, W * 2, Z0 - Z2, std('#17130f', 0.85), 0, H, (Z0 + Z2) / 2); cc.rotation.x = Math.PI / 2;
  for (const x of [-3, 0, 3]) cyl(root, 0.09, 0.09, 0.03, 20, glow('#fff0d0', 3), x, H - 0.02, -44);
  const back = wallWithHoles(W * 2, H, [[-2.4, 1.0, 1.6, 2.5], [3.6, 0, 5.0, 2.2]], beige); back.position.set(0, 0, ZW + 0.12); root.add(back);
  for (const [w, h, x, y] of [[4.1, 0.08, -0.4, 2.5], [4.1, 0.08, -0.4, 1.0], [0.08, 1.58, -2.42, 1.75], [0.08, 1.58, 1.62, 1.75]] as const) box(root, w, h, 0.28, std('#1b1612', 0.5), x, y, ZW);
  box(root, 4.0, 1.5, 0.02, new THREE.MeshStandardMaterial({ color: '#2a3550', roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.18 }), -0.4, 1.75, ZW);
  // black acoustic panels
  const pan = std('#0c0c0e', 0.95);
  for (const [x, y, w, h] of [[-5.0, 2.3, 0.9, 1.2], [-3.6, 2.6, 0.9, 0.9], [2.4, 2.7, 0.8, 0.8], [3.4, 2.7, 0.8, 0.8], [4.6, 2.7, 0.8, 0.8], [-1.6, 2.95, 0.7, 0.6], [0.2, 2.95, 0.7, 0.6]] as const) rbox(root, w, h, 0.08, 0.02, pan, x, y, ZW + 0.18);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) rbox(root, 0.08, 1.4, 0.95, 0.02, pan, s * (W - 0.06), 1.9, -41.6 - i * 2.4);
  // amp stacks + rack under the window (no logos)
  const ampM = std('#141210', 0.6), grille = std('#3a332b', 1), piping = std('#c9a061', 0.4, 1);
  for (const [x, w] of [[-1.7, 1.0], [0.9, 0.9]] as const) { rbox(root, w, 0.62, 0.42, 0.03, ampM, x, 0.31, ZW + 0.45); rbox(root, w, 0.52, 0.42, 0.03, ampM, x, 0.9, ZW + 0.45); box(root, w - 0.12, 0.42, 0.01, grille, x, 0.31, ZW + 0.67); box(root, w - 0.1, 0.12, 0.01, std('#1d1a17', 0.5), x, 1.05, ZW + 0.67); box(root, w - 0.12, 0.012, 0.012, piping, x, 0.55, ZW + 0.67); }
  rbox(root, 0.7, 0.9, 0.5, 0.02, ampM, -0.45, 0.45, ZW + 0.45);
  for (let i = 0; i < 6; i++) { box(root, 0.6, 0.11, 0.02, std('#222', 0.4, 0.6), -0.45, 0.2 + i * 0.13, ZW + 0.71); box(root, 0.02, 0.02, 0.01, glow(i % 2 ? '#ffb347' : '#5bff8a', 3), -0.65, 0.2 + i * 0.13, ZW + 0.725); }
  // console: hero asset (refs 15/17) + headphones on a stand at its left end (ref 15)
  buildConsole(root, oak, -0.6, -46.45, 0);
  headphoneStand(root, 0.1, -45.4, 1.2);
  const daw = dawTex();
  // cyan LED strips on the side walls (ref 16)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) box(root, 0.03, 2.4, 0.03, glow('#33e6ff', 3.2), s * (W - 0.03), 1.6, -42.4 - i * 3.6);
  // chair
  const chair = group(root, -0.2, 0, -44.3, 0.2); rbox(chair, 0.55, 0.1, 0.55, 0.04, std('#121212', 0.7), 0, 0.5, 0); rbox(chair, 0.5, 0.65, 0.1, 0.05, std('#121212', 0.7), 0, 0.9, 0.26); cyl(chair, 0.03, 0.03, 0.45, 8, std('#333', 0.3, 0.8), 0, 0.25, 0);

  // ---------- live room ----------
  for (const s of [-1, 1]) plane(root, ZW - Z2, H, std('#1b1d33', 0.9), s * W, H / 2, (ZW + Z2) / 2, -s * Math.PI / 2);
  const lb = wallWithHoles(W * 2, H, [[-0.8, 0, 0.8, 2.3]], std('#1b1d33', 0.9)); lb.position.set(0, 0, Z2); root.add(lb);
  // perforated ceiling look (dots)
  const dots = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8a8f9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#16161c'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + 16 + (y % 2) * 16, y * 32 + 16, 9, 0, 7); g.fill(); } });
  dots.wrapS = dots.wrapT = THREE.RepeatWrapping; dots.repeat.set(24, 24);
  const lc = plane(root, W * 2, ZW - Z2, std('#ffffff', 0.9, 0, { map: dots }), 0, H - 0.01, (ZW + Z2) / 2); lc.rotation.x = Math.PI / 2;
  floorPlane(root, 4.6, 5.2, rugM, 4.3, 0.015, -59.9);
  for (const s of [-1, 1]) box(root, 0.03, 0.03, 11.6, glow('#5a6bff', 3), s * (W - 0.05), H - 0.08, (ZW + Z2) / 2);
  // drums (generic), guitars on stands, amps
  const shellM = std('#7a1d24', 0.25, 0.2), chrome = std('#cfd2d6', 0.2, 1), head = std('#efece6', 0.6);
  const kit = group(root, -2.6, 0, -58.6, 0.4);
  const drum = (r: number, h: number, x: number, y: number, z: number, rx = 0) => { const g = group(kit, x, y, z); g.rotation.x = rx; cyl(g, r, r, h, 32, shellM, 0, 0, 0); cyl(g, r + 0.005, r + 0.005, 0.01, 32, head, 0, h / 2, 0); return g; };
  drum(0.28, 0.45, 0, 0.28, 0, Math.PI / 2); drum(0.2, 0.16, -0.5, 0.65, 0.35); drum(0.13, 0.2, -0.15, 0.8, 0.1, 0.25); drum(0.15, 0.22, 0.2, 0.8, 0.1, 0.25); drum(0.22, 0.4, 0.55, 0.32, 0.4);
  for (const [x, z, y] of [[-0.75, 0.0, 1.05], [0.7, -0.1, 1.25], [-0.2, -0.35, 1.3]] as const) { cyl(kit, 0.012, 0.012, y, 8, chrome, x, y / 2, z); cyl(kit, 0.22, 0.2, 0.01, 32, std('#c9a061', 0.3, 1), x, y, z); }
  const body = new THREE.Shape(); body.moveTo(0, 0); body.bezierCurveTo(0.22, 0, 0.24, 0.2, 0.15, 0.27); body.bezierCurveTo(0.22, 0.36, 0.18, 0.46, 0.06, 0.47); body.lineTo(-0.06, 0.47); body.bezierCurveTo(-0.18, 0.46, -0.22, 0.36, -0.15, 0.27); body.bezierCurveTo(-0.24, 0.2, -0.22, 0, 0, 0);
  const bodyG = new THREE.ExtrudeGeometry(body, { depth: 0.06, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
  for (const [x, c] of [[-4.6, '#e3dccb'], [-4.0, '#a4552a'], [-3.4, '#1b1b1f']] as const) { const g = group(root, x, 0.12, -62.8, 0.2); put(g, new THREE.Mesh(bodyG, std(c, 0.25, 0.1)), 0, 0, 0); box(g, 0.05, 0.6, 0.03, std('#3a2617', 0.4), 0, 0.75, 0.03); box(g, 0.07, 0.14, 0.03, std('#222', 0.4), 0, 1.1, 0.03); }
  rbox(root, 0.8, 0.6, 0.35, 0.03, std('#141210', 0.6), -1.6, 0.3, -63.4); box(root, 0.68, 0.4, 0.01, grille, -1.6, 0.3, -63.22);
  // ---------- black booth ----------
  const bk = std('#0a0a0c', 0.55);
  const bw = B.x1 - B.x0, bd = B.z0 - B.z1;
  block(root, 0.1, B.h, bd, bk, B.x0, 0, (B.z0 + B.z1) / 2); block(root, 0.1, B.h, bd, bk, B.x1, 0, (B.z0 + B.z1) / 2);
  block(root, bw, B.h, 0.1, bk, (B.x0 + B.x1) / 2, 0, B.z1);
  block(root, 4.3 - 0.6 - B.x0, B.h, 0.1, bk, (B.x0 + 3.7) / 2, 0, B.z0); block(root, B.x1 - 4.9, B.h, 0.1, bk, (4.9 + B.x1) / 2, 0, B.z0); block(root, 1.2, B.h - 2.25, 0.1, bk, 4.3, 2.25, B.z0);
  box(root, bw + 0.1, 0.1, bd + 0.1, bk, (B.x0 + B.x1) / 2, B.h, (B.z0 + B.z1) / 2);
  for (let i = 1; i < 5; i++) for (const x of [B.x0 - 0.06, B.x1 + 0.06]) box(root, 0.03, 0.08, 0.16, std('#1a1a1c', 0.4), x, i * 0.55, B.z0 - 0.5 - (i % 2) * 3);
  const win = group(root, 2.9, 1.55, B.z0 + 0.06); box(win, 0.95, 0.65, 0.04, std('#050505', 0.4), 0, 0, 0); plane(win, 0.85, 0.55, new THREE.MeshBasicMaterial({ map: dawTex() }), 0, 0, 0.03);
  // interior felt tiles
  const feltTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b4b6ba'; g.fillRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { const c = 120 + Math.random() * 120; g.fillStyle = 'rgb(' + c + ',' + c + ',' + (c + 4) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } });
  const felt = new THREE.MeshStandardMaterial({ map: feltTex, roughness: 1, color: '#9a9ca1' }), tileG = new THREE.BoxGeometry(0.27, 0.27, 0.05), tiles: THREE.Matrix4[] = [];
  const rows = Math.floor((B.h - 0.1) / 0.3);
  for (let r = 0; r < rows; r++) { const y = 0.2 + r * 0.3;
    for (let c = 0; c < Math.floor((bw - 0.2) / 0.3); c++) tiles.push(M(B.x0 + 0.25 + c * 0.3, y, B.z1 + 0.08));
    for (let c = 0; c < Math.floor((bd - 0.2) / 0.3); c++) { tiles.push(M(B.x0 + 0.08, y, B.z1 + 0.25 + c * 0.3, 0, Math.PI / 2)); tiles.push(M(B.x1 - 0.08, y, B.z1 + 0.25 + c * 0.3, 0, Math.PI / 2)); } }
  const tg = new THREE.BufferGeometry().copy(new (await import('three/examples/jsm/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry(0.27, 0.27, 0.06, 2, 0.05));
  inst(tileG, felt, tiles, root); void tg; // Quest: flat felt tiles (12 tris) instead of rounded (300 tris) x 504
  const bc = plane(root, bw, bd, std('#c8c9cc', 1), (B.x0 + B.x1) / 2, B.h - 0.06, (B.z0 + B.z1) / 2); bc.rotation.x = Math.PI / 2;
  floorPlane(root, bw, bd, carpet, (B.x0 + B.x1) / 2, 0.02, (B.z0 + B.z1) / 2);
  // hero vocal mic (refs 16/18): nickel LDC in a spider mount on a stand, pop filter; stereo pencil pair + black condenser
  const steel = std('#bfc3c8', 0.25, 1), black = std('#151515', 0.5);
  const hero = condenser(root, 'nickel'); hero.position.set(4.3, 1.6, -62.5); hero.scale.setScalar(1.35); hero.rotation.y = 0.15;
  const tripod = (x: number, z: number, h: number) => { cyl(root, 0.011, 0.011, h, 10, black, x, h / 2, z); for (let k = 0; k < 3; k++) { const a = k * 2.094; const leg = cyl(root, 0.008, 0.008, 0.42, 6, black, x + Math.cos(a) * 0.17, 0.12, z + Math.sin(a) * 0.17); leg.rotation.set(Math.sin(a) * 1.0, 0, -Math.cos(a) * 1.0); } cyl(root, 0.02, 0.02, 0.05, 12, black, x, h * 0.55, z); };
  tripod(4.3, -62.5, 1.6 - 0.235);
  const popArm = new THREE.CatmullRomCurve3([new THREE.Vector3(4.31, 1.12, -62.5), new THREE.Vector3(4.36, 1.42, -62.42), new THREE.Vector3(4.14, 1.66, -62.33)]);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(popArm, 24, 0.005, 6), black));
  const pop = new THREE.Mesh(new THREE.CircleGeometry(0.095, 40), new THREE.MeshStandardMaterial({ color: '#050505', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); pop.position.set(4.12, 1.74, -62.32); pop.rotation.y = 0.9; root.add(pop);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.006, 8, 40), black); rim.position.copy(pop.position); rim.rotation.y = 0.9; root.add(rim);
  // stereo pencil pair on a short stand, front-left
  tripod(3.15, -62.25, 1.2); box(root, 0.24, 0.012, 0.02, steel, 3.15, 1.21, -62.25);
  for (const s of [-1, 1]) { const p = pencil(root); p.position.set(3.15 + s * 0.1, 1.22, -62.25); p.rotation.set(-1.15, s * 0.45, 0); }
  // black dual-diaphragm condenser, back-right
  tripod(5.6, -63.25, 1.28); const bc2 = condenser(root, 'black'); bc2.position.set(5.6, 1.5, -63.25); bc2.rotation.y = -0.4;
  const hp = group(root, 4.55, 1.98, -63.55); const band = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24, Math.PI), black); hp.add(band); for (const s of [-1, 1]) rbox(hp, 0.05, 0.1, 0.09, 0.02, black, s * 0.1, -0.02, 0);
  const mon = group(root, 3.1, 1.62, -63.15, 0.55); box(mon, 0.95, 0.58, 0.04, black, 0, 0, 0); plane(mon, 0.9, 0.53, new THREE.MeshBasicMaterial({ map: daw }), 0, 0, 0.025); box(mon, 0.04, 0.04, 0.6, black, 0, 0, -0.3);
  // wood trim over the felt walls + cyan LED strips in the corners (ref 16)
  for (let k = 0; k <= 4; k++) box(root, 0.06, B.h - 0.1, 0.04, oak, B.x0 + 0.12 + k * (bw - 0.24) / 4, (B.h - 0.1) / 2, B.z1 + 0.13);
  for (const y of [0.06, B.h - 0.12]) box(root, bw - 0.2, 0.06, 0.04, oak, (B.x0 + B.x1) / 2, y, B.z1 + 0.13);
  for (const sx of [B.x0 + 0.13, B.x1 - 0.13]) for (let k = 0; k <= 5; k++) box(root, 0.04, B.h - 0.1, 0.06, oak, sx, (B.h - 0.1) / 2, B.z1 + 0.15 + k * (bd - 0.3) / 5);
  for (const sx of [B.x0 + 0.2, B.x1 - 0.2]) box(root, 0.025, B.h - 0.3, 0.025, glow('#33e6ff', 3.2), sx, B.h / 2, B.z1 + 0.2);
  return {};
}

function dawTex() {
  return canvasTex(1024, 600, (g, w, h) => {
    g.fillStyle = '#16181d'; g.fillRect(0, 0, w, h); g.fillStyle = '#23262e'; g.fillRect(0, 0, w, 40); g.fillRect(0, 0, 150, h);
    text(g, 'Bring Me Home for December', 170, 27, '500 20px Outfit', '#d9d4cb', 0, 'left');
    const cols = ['#3d7bd9', '#d9a83d', '#9b5bd9', '#3dbd8a', '#d95b5b', '#5bc7d9', '#d9d23d', '#e07a3a'];
    for (let t = 0; t < 8; t++) { const y = 50 + t * 66; g.fillStyle = '#1d2027'; g.fillRect(150, y, w, 62); g.fillStyle = cols[t]; g.fillRect(8, y + 6, 134, 50);
      let x = 160 + (t * 41) % 120; while (x < w - 20) { const len = 90 + ((x * 7 + t * 13) % 170); g.fillStyle = cols[t] + 'cc'; g.fillRect(x, y + 4, Math.min(len, w - x - 10), 54); g.strokeStyle = '#0b0c10'; g.beginPath();
        for (let k = 0; k < Math.min(len, w - x - 10); k += 3) { const a = Math.sin(k * 0.21 + t) * Math.sin(k * 0.033 + x) * 20; g.moveTo(x + k, y + 31 - a); g.lineTo(x + k, y + 31 + a); } g.stroke(); x += len + 30; } }
    g.fillStyle = '#f5c56b'; g.fillRect(520, 40, 2, h);
  });
}
