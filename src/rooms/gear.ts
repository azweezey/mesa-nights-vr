// Studio gear hero assets (refs 15-18), all modeled + procedural canvas textures; instanced where repeated.
import * as THREE from 'three';
import { std, glow, box, rbox, plane, group, cyl, canvasTex, text } from '../kit';

const v3 = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
const M = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = one) => new THREE.Matrix4().compose(v3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s);
function inst(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[], colors?: THREE.Color[]) {
  const im = new THREE.InstancedMesh(geo, m, mats.length); mats.forEach((x, i) => im.setMatrixAt(i, x));
  if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
  im.receiveShadow = true; parent.add(im); return im;
}
const bright = (hex: string, k: number) => new THREE.Color(hex).multiplyScalar(k);

// ---------- canvas textures ----------
export function meterTex(n: number) {
  return canvasTex(2048, 128, (g, w, h) => {
    g.fillStyle = '#050607'; g.fillRect(0, 0, w, h);
    const cw = w / n;
    for (let i = 0; i < n; i++) { const lvl = 0.35 + 0.55 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)); const segs = 22;
      for (let s = 0; s < segs; s++) { const on = s / segs < lvl; const c = s > 19 ? '#ff4a2a' : s > 15 ? '#ffc23a' : '#3dff6a';
        g.fillStyle = on ? c : '#121512'; g.fillRect(i * cw + cw * 0.3, h - 8 - s * ((h - 14) / segs), cw * 0.4, (h - 14) / segs - 2); } }
  });
}
export function touchTex() {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#031a22'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,220,255,.25)'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, h); g.stroke(); }
    for (let y = 40; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#0a5c74'; g.fillRect(0, 0, w, 34); text(g, 'CH 07 · VOX   EQ / DYN', 12, 24, '600 18px Outfit', '#bff6ff', 1, 'left');
    g.strokeStyle = '#4ee8ff'; g.lineWidth = 4; g.beginPath();
    for (let x = 0; x <= w; x += 4) { const u = x / w; const y = h * 0.62 - 60 * Math.exp(-((u - 0.3) ** 2) / 0.006) + 40 * Math.exp(-((u - 0.72) ** 2) / 0.01) - 25 * u; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    for (let i = 0; i < 4; i++) { g.fillStyle = '#ffb347'; g.beginPath(); g.arc(70 + i * 120, h - 40, 9, 0, 7); g.fill(); }
  });
}
export function stripTex(n: number) {
  return canvasTex(1024, 48, (g, w, h) => { g.fillStyle = '#04121c'; g.fillRect(0, 0, w, h); const names = ['VOX', 'BGV', 'KICK', 'SNR', 'OH L', 'OH R', 'BASS', 'GTR', 'KEYS', 'PAD', 'SYN', 'FX', 'VERB', 'DLY', 'CLK', 'BUS'];
    for (let i = 0; i < n; i++) { g.fillStyle = i % 4 === 0 ? '#0e3550' : '#082436'; g.fillRect(i * w / n + 2, 4, w / n - 4, h - 8); text(g, names[i % names.length], (i + 0.5) * w / n, h / 2 + 7, '600 17px Outfit', '#8fe6ff', 0); } });
}
export function mixerTex() {
  return canvasTex(1024, 600, (g, w, h) => {
    g.fillStyle = '#121418'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) { const x = 10 + i * 42; g.fillStyle = '#1c2027'; g.fillRect(x, 20, 38, h - 40);
      g.fillStyle = '#0a0b0d'; g.fillRect(x + 8, 120, 6, 380); const lv = 0.3 + 0.6 * Math.abs(Math.sin(i * 1.3));
      const gr = g.createLinearGradient(0, 500, 0, 120); gr.addColorStop(0, '#36e06a'); gr.addColorStop(0.75, '#e8d23a'); gr.addColorStop(1, '#ff4a2a'); g.fillStyle = gr; g.fillRect(x + 20, 500 - 380 * lv, 10, 380 * lv);
      g.fillStyle = '#c9ccd2'; g.fillRect(x + 2, 200 + ((i * 53) % 180), 22, 14);
      for (let k = 0; k < 3; k++) { g.fillStyle = ['#ffb347', '#4ee8ff', '#7cff8a'][k]; g.beginPath(); g.arc(x + 19, 40 + k * 26, 8, 0, 7); g.fill(); }
      g.fillStyle = '#ffb347'; g.fillRect(x + 4, 530, 30, 14); }
  });
}
export function waveTex(title: string) {
  return canvasTex(1024, 600, (g, w, h) => {
    g.fillStyle = '#14161b'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f232b'; g.fillRect(0, 0, w, 36);
    text(g, title, 14, 25, '500 19px Outfit', '#e6dfd3', 0, 'left');
    const cols = ['#ff9f43', '#4ee8ff', '#7cff8a', '#ffd24a', '#c084ff', '#ff6b6b'];
    for (let t = 0; t < 6; t++) { const y = 50 + t * 90; g.fillStyle = cols[t] + '33'; g.fillRect(0, y, w, 82); g.strokeStyle = cols[t]; g.lineWidth = 1.5; g.beginPath();
      for (let x = 0; x < w; x += 2) { const a = 36 * Math.abs(Math.sin(x * 0.05 + t) * Math.sin(x * 0.007 + t * 2)) * (0.4 + 0.6 * Math.abs(Math.sin(x * 0.0011 + t))); g.moveTo(x, y + 41 - a); g.lineTo(x, y + 41 + a); } g.stroke(); }
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.42, 36, 2, h);
  });
}

// ---------- console with integrated 61-key keyboard ----------
export function buildConsole(parent: THREE.Object3D, oak: THREE.Material, x: number, z: number, ry = 0) {
  const con = group(parent, x, 0, z, ry), L = 4.4;
  const anod = std('#1d1f24', 0.38, 0.75), anodDark = std('#121317', 0.5, 0.6);
  rbox(con, L, 0.74, 1.15, 0.03, anodDark, 0, 0.37, -0.05);
  // wooden desk lip with the keyboard
  rbox(con, L + 0.12, 0.07, 0.42, 0.025, oak, 0, 0.765, 0.66);
  rbox(con, L + 0.12, 0.12, 0.06, 0.02, oak, 0, 0.74, 0.88);
  const kx = 0.95, kw = 36 * 0.0232;
  rbox(con, kw + 0.08, 0.03, 0.2, 0.01, std('#0b0b0d', 0.4, 0.3), kx, 0.81, 0.62);
  const wk: THREE.Matrix4[] = [], bk: THREE.Matrix4[] = [];
  for (let i = 0; i < 36; i++) { const xx = kx - kw / 2 + (i + 0.5) * 0.0232; wk.push(M(xx, 0.83, 0.63)); const n = i % 7; if (n !== 2 && n !== 6 && i < 35) bk.push(M(xx + 0.0116, 0.842, 0.595)); }
  inst(con, new THREE.BoxGeometry(0.0222, 0.016, 0.14), std('#f1eee8', 0.35), wk);
  inst(con, new THREE.BoxGeometry(0.0128, 0.02, 0.088), std('#0a0a0b', 0.25), bk);
  for (let i = 0; i < 2; i++) cyl(con, 0.012, 0.012, 0.02, 12, std('#9a9da3', 0.3, 0.9), kx - kw / 2 - 0.1 + i * 0.05, 0.82, 0.6);
  // sloped work surface
  const top = group(con, 0, 0.77, 0.08); top.rotation.x = 0.22;
  rbox(top, L, 0.04, 1.0, 0.012, anod, 0, 0, 0);
  const slotG = new THREE.BoxGeometry(0.008, 0.004, 0.26), capG = faderCapGeo(), knobG = new THREE.CylinderGeometry(0.0115, 0.0135, 0.024, 16), tickG = new THREE.BoxGeometry(0.0025, 0.002, 0.009), btnG = new THREE.BoxGeometry(0.02, 0.008, 0.013);
  const slots: THREE.Matrix4[] = [], caps: THREE.Matrix4[] = [], knobs: THREE.Matrix4[] = [], ticks: THREE.Matrix4[] = [], btns: THREE.Matrix4[] = [], btnC: THREE.Color[] = [], ckn: THREE.Matrix4[] = [], cknC: THREE.Color[] = [];
  const banks: [number, number][] = [[-2.12, 16], [0.42, 12]], pitch = 0.088;
  const knobCols = ['#d94a3a', '#e6c34a', '#3aa0d9', '#5bbd6a', '#e07a3a', '#c9ccd2'];
  for (const [x0, n] of banks) for (let i = 0; i < n; i++) { const cx = x0 + i * pitch;
    slots.push(M(cx, 0.021, 0.3)); caps.push(M(cx, 0.03, 0.2 + (((i * 37 + x0 * 10) % 13 + 13) % 13) / 13 * 0.2));
    for (let k = 0; k < 6; k++) { const kz = -0.42 + k * 0.07, rot = Math.sin(i * 2.1 + k * 1.3) * 2.3; knobs.push(M(cx, 0.032, kz, 0, rot)); ticks.push(M(cx + Math.sin(rot) * -0.007, 0.0445, kz + Math.cos(rot) * -0.007, 0, rot)); ckn.push(M(cx, 0.0445, kz, 0, 0, 0, new THREE.Vector3(0.45, 0.08, 0.45))); cknC.push(new THREE.Color(knobCols[k])); }
    const lit = [(i * 7) % 5 === 0, (i * 3) % 4 === 1, true];
    ['#ffb030', '#3ae8ff', '#4bff7a'].forEach((c, k) => { btns.push(M(cx, 0.026, 0.02 + k * 0.035)); btnC.push(lit[k] ? bright(c, 2.2) : new THREE.Color(c).multiplyScalar(0.18)); });
  }
  inst(top, slotG, std('#050506', 0.9), slots);
  inst(top, capG, std('#d3d6db', 0.28, 1), caps);
  inst(top, knobG, std('#2a2c31', 0.45, 0.3), knobs);
  inst(top, tickG, glow('#ffffff', 1.2), ticks);
  inst(top, knobG, new THREE.MeshStandardMaterial({ roughness: 0.4 }), ckn, cknC);
  inst(top, btnG, new THREE.MeshBasicMaterial({ toneMapped: false }), btns, btnC);
  // scribble strips (cyan LCD)
  for (const [x0, n] of banks) plane(top, n * pitch, 0.024, new THREE.MeshBasicMaterial({ map: stripTex(n), toneMapped: false }), x0 + (n - 1) * pitch / 2, 0.022, -0.06).rotation.x = -Math.PI / 2;
  // glowing cyan touchscreen in the centre
  const scr = group(top, -0.48 + 0.05, 0.03, -0.1); scr.rotation.x = -0.25;
  rbox(scr, 0.62, 0.02, 0.42, 0.01, std('#0b0c0f', 0.3, 0.5), 0, 0, 0);
  plane(scr, 0.57, 0.36, new THREE.MeshBasicMaterial({ map: touchTex(), toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) }), 0, 0.012, 0).rotation.x = -Math.PI / 2;
  // transport / jog cluster on the right
  const tr = group(top, 1.78, 0.022, 0.1);
  cyl(tr, 0.085, 0.085, 0.018, 48, std('#2a2c31', 0.35, 0.7), 0, 0.01, 0.12); cyl(tr, 0.07, 0.07, 0.02, 48, std('#bfc3c8', 0.25, 1), 0, 0.016, 0.12); cyl(tr, 0.01, 0.01, 0.024, 12, std('#2a2c31', 0.5), 0.04, 0.02, 0.1);
  const tcol = ['#cfd3d8', '#cfd3d8', '#cfd3d8', '#4bff7a', '#ff3a2a'];
  tcol.forEach((c, i) => { rbox(tr, 0.05, 0.016, 0.035, 0.005, std('#d9dce0', 0.4), -0.12 + i * 0.06, 0.01, -0.06); box(tr, 0.016, 0.004, 0.008, glow(c, 2), -0.12 + i * 0.06, 0.02, -0.06); });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { box(tr, 0.032, 0.01, 0.022, new THREE.MeshBasicMaterial({ color: bright(['#ffb030', '#3ae8ff', '#cfd3d8'][r], r === 2 ? 0.5 : 1.6) }), -0.1 + c * 0.05, 0.008, -0.2 - r * 0.04); }
  // meter bridge
  const mb = group(con, 0, 1.0, -0.5); mb.rotation.x = -0.15;
  rbox(mb, L, 0.22, 0.16, 0.02, anodDark, 0, 0, 0);
  plane(mb, L - 0.12, 0.14, new THREE.MeshBasicMaterial({ map: meterTex(64), toneMapped: false }), 0, 0.01, 0.082);
  // monitor shelf, dual DAW screens, nearfields, talkback mic
  box(con, L, 0.04, 0.5, oak, 0, 1.15, -0.72);
  const screens = [mixerTex(), waveTex('Bring Me Home for December · mix')];
  [-0.48, 0.48].forEach((sx, i) => { const s = group(con, -0.25 + sx, 1.5, -0.72, -sx * 0.35); rbox(s, 0.92, 0.56, 0.035, 0.01, std('#0b0b0c', 0.4), 0, 0, 0); plane(s, 0.88, 0.5, new THREE.MeshBasicMaterial({ map: screens[i] }), 0, 0, 0.019); cyl(s, 0.015, 0.015, 0.3, 8, std('#222', 0.4), 0, -0.3, -0.03); });
  for (const sx of [-1.75, 1.35]) studioMonitor(con, sx, 1.17, -0.72, -Math.sign(sx) * -0.25);
  talkback(con, 0.55, 0.81, 0.15);
  return con;
}
function faderCapGeo() {
  const s = new THREE.Shape(); // side profile (z, y) of a sculpted cap with a dished top
  s.moveTo(-0.017, 0); s.lineTo(0.017, 0); s.lineTo(0.019, 0.012); s.quadraticCurveTo(0.0, 0.006, -0.019, 0.016); s.lineTo(-0.017, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -0.015); g.rotateY(Math.PI / 2); return g;
}
/** Matte-black nearfield: white woofer cone, dark dome tweeter, no logos. */
export function studioMonitor(parent: THREE.Object3D, x: number, y: number, z: number, ry: number) {
  const m = group(parent, x, y, z, ry);
  rbox(m, 0.22, 0.34, 0.27, 0.018, std('#0d0d0f', 0.85), 0, 0.17, 0);
  const cone = new THREE.LatheGeometry([new THREE.Vector2(0.02, -0.03), new THREE.Vector2(0.05, -0.015), new THREE.Vector2(0.078, 0)], 40); cone.rotateX(Math.PI / 2);
  const c = new THREE.Mesh(cone, std('#f4f3ef', 0.6)); c.position.set(0, 0.12, 0.136); m.add(c);
  const sur = new THREE.Mesh(new THREE.TorusGeometry(0.081, 0.007, 8, 40), std('#1a1a1a', 0.7)); sur.position.set(0, 0.12, 0.137); m.add(sur);
  const dust = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#e9e7e1', 0.5)); dust.rotation.x = Math.PI / 2; dust.position.set(0, 0.12, 0.112); m.add(dust);
  const wg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.012, 32, 1, true), std('#111', 0.5)); wg.rotation.x = Math.PI / 2; wg.position.set(0, 0.265, 0.135); m.add(wg);
  const tw = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#202022', 0.25, 0.3)); tw.rotation.x = Math.PI / 2; tw.position.set(0, 0.265, 0.13); m.add(tw);
  box(m, 0.008, 0.008, 0.004, glow('#ffffff', 1.5), 0.08, 0.03, 0.136);
  return m;
}
function talkback(parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = group(parent, x, y, z); cyl(g, 0.04, 0.045, 0.02, 24, std('#151515', 0.5), 0, 0.01, 0);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(0, 0.15, -0.02), new THREE.Vector3(0.02, 0.24, 0.05), new THREE.Vector3(0.03, 0.27, 0.12)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.006, 6), std('#1a1a1a', 0.4, 0.4)));
  const cap = cyl(g, 0.012, 0.01, 0.06, 16, std('#1a1a1a', 0.35, 0.5), 0.03, 0.275, 0.14); cap.rotation.x = Math.PI / 2 - 0.3;
  box(g, 0.01, 0.004, 0.01, glow('#ff3a2a', 2), 0.02, 0.022, 0.03);
}

// ---------- headphones on a stand ----------
export function headphoneStand(parent: THREE.Object3D, x: number, z: number, ry = 0) {
  const s = group(parent, x, 0, z, ry), black = std('#101012', 0.45, 0.3), pad = std('#16161a', 0.9), metal = std('#9a9da3', 0.3, 1);
  cyl(s, 0.16, 0.18, 0.02, 32, black, 0, 0.01, 0); cyl(s, 0.012, 0.012, 1.42, 10, metal, 0, 0.72, 0);
  const arm = box(s, 0.012, 0.012, 0.2, metal, 0, 1.42, 0.1); void arm;
  const hp = group(s, 0, 1.4, 0.2); hp.rotation.y = 0.35;
  hp.add(new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.009, 10, 40, Math.PI), metal));
  const cush = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.017, 12, 40, Math.PI * 0.8), pad); cush.rotation.z = Math.PI * 0.1; hp.add(cush);
  for (const sx of [-1, 1]) { const side = group(hp, sx * 0.1, -0.03, 0);
    box(side, 0.008, 0.06, 0.012, metal, 0, 0.03, 0); const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.005, 8, 24, Math.PI), metal); yoke.rotation.y = Math.PI / 2; yoke.position.y = -0.02; side.add(yoke);
    const cup = cyl(side, 0.052, 0.055, 0.045, 32, std('#1b1b1f', 0.35, 0.4), sx * 0.015, -0.06, 0); cup.rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 10, 32), pad); ring.rotation.y = Math.PI / 2; ring.position.set(-sx * 0.012, -0.06, 0); side.add(ring);
    const cap = cyl(side, 0.03, 0.03, 0.004, 24, std('#5a5d63', 0.25, 1), sx * 0.039, -0.06, 0); cap.rotation.z = Math.PI / 2; }
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.115, 1.34, 0.2), new THREE.Vector3(-0.14, 1.05, 0.25), new THREE.Vector3(-0.05, 0.8, 0.1), new THREE.Vector3(0.05, 0.92, 0.0), new THREE.Vector3(0.012, 0.6, 0)]);
  s.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 60, 0.0035, 6), std('#0c0c0c', 0.5)));
  return s;
}

// ---------- condenser microphones ----------
let meshTexC: THREE.CanvasTexture | null = null;
function meshTex() {
  if (!meshTexC) { meshTexC = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d7dade'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3d42'; g.lineWidth = 3;
    for (let i = -h; i < w; i += 11) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.stroke(); g.beginPath(); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); } });
    meshTexC.wrapS = meshTexC.wrapT = THREE.RepeatWrapping; meshTexC.repeat.set(2.5, 1.2); }
  return meshTexC;
}
/** Large-diaphragm condenser in a spider shock mount (origin = body centre). */
export function condenser(parent: THREE.Object3D, finish: 'nickel' | 'black' = 'nickel') {
  const g = group(parent), body = finish === 'nickel' ? std('#c7cad0', 0.26, 1) : std('#141417', 0.35, 0.6);
  const grille = new THREE.MeshStandardMaterial({ map: meshTex(), metalness: 0.95, roughness: 0.35, color: finish === 'nickel' ? '#eceef2' : '#4a4d52' });
  cyl(g, 0.031, 0.026, 0.15, 40, body, 0, -0.02, 0);
  cyl(g, 0.0335, 0.0335, 0.012, 40, std('#9fa3aa', 0.2, 1), 0, 0.06, 0);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.0335, 0.05, 10, 32), grille); head.position.y = 0.11; g.add(head);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.0335, 0.0035, 8, 40), std('#a9adb3', 0.25, 1)); band.rotation.x = Math.PI / 2; band.position.y = 0.112; g.add(band);
  cyl(g, 0.022, 0.026, 0.035, 24, std('#3a3c40', 0.4, 0.8), 0, -0.112, 0);
  for (let k = 0; k < 3; k++) cyl(g, 0.0035, 0.0035, 0.003, 8, std('#d0b070', 0.3, 1), Math.cos(k * 2.1) * 0.009, -0.13, Math.sin(k * 2.1) * 0.009);
  // spider: two outer rings, struts, elastic bands to inner clamp rings, yoke
  const cage = std('#d9dbdf', 0.3, 1), elastic = std('#111', 0.8);
  for (const y of [-0.075, 0.03]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.0035, 8, 48), cage); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r);
    const ir = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.003, 8, 32), std('#2a2a2d', 0.5)); ir.rotation.x = Math.PI / 2; ir.position.y = y; g.add(ir);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; for (const da of [-0.35, 0.35]) {
      const p0 = new THREE.Vector3(Math.cos(a + da) * 0.072, y, Math.sin(a + da) * 0.072), p1 = new THREE.Vector3(Math.cos(a - da) * 0.033, y + 0.012, Math.sin(a - da) * 0.033);
      const len = p0.distanceTo(p1); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, len, 5), elastic); b.position.copy(p0).add(p1).multiplyScalar(0.5); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()); g.add(b); } } }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; cyl(g, 0.003, 0.003, 0.105, 6, cage, Math.cos(a) * 0.072, -0.0225, Math.sin(a) * 0.072); }
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.004, 8, 32, Math.PI), cage); yoke.rotation.z = Math.PI; yoke.position.y = -0.075; g.add(yoke);
  cyl(g, 0.009, 0.009, 0.05, 12, cage, 0, -0.17, 0); cyl(g, 0.015, 0.015, 0.02, 16, std('#2a2a2d', 0.5), 0, -0.16, 0);
  return g;
}
/** Small-diaphragm pencil condenser (origin = tail, points +y). */
export function pencil(parent: THREE.Object3D, finish = '#c7cad0') {
  const g = group(parent), body = std(finish, 0.28, 1);
  cyl(g, 0.0105, 0.0105, 0.13, 24, body, 0, 0.065, 0);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.028, 24), new THREE.MeshStandardMaterial({ map: meshTex(), metalness: 0.9, roughness: 0.35, color: '#c9ccd1' })); tip.position.y = 0.144; g.add(tip);
  cyl(g, 0.0112, 0.0112, 0.004, 24, std('#2a2a2d', 0.4), 0, 0.128, 0);
  return g;
}
