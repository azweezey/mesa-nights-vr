// 09 Marketing: dark ceiling with diagonal LED lines, light concrete floor, sage fluted walls, a big LED video wall showing
// the real album art (its two halves slide apart to open onto the venue), white armchairs, ottomans, high tables, plants.
import * as THREE from 'three';
import { std, glow, box, block, plane, floorPlane, group, canvasTex, text, ramp } from '../kit';
import { pbr, model, type Ctx } from '../assets';

const W = 7.5, Z0 = -64, Z1 = -80, H = 3.9;
export async function buildMarketing(ctx: Ctx) {
  const root = group(ctx.scene);
  const conc = await pbr('brushed_concrete', { repeat: [4, 4], color: '#f0eeea', roughness: 0.5 });
  conc.envMapIntensity = 1.2;
  floorPlane(root, W * 2, Z0 - Z1, conc, 0, 0.012, (Z0 + Z1) / 2);
  // ceiling: dark, with long diagonal light lines
  const c = plane(root, W * 2, Z0 - Z1, std('#0e0e10', 0.9), 0, H, (Z0 + Z1) / 2); c.rotation.x = Math.PI / 2;
  const lineM = glow('#ffffff', 3.2);
  for (let i = 0; i < 7; i++) { const l = box(root, 0.05, 0.02, 15, lineM, -6 + i * 2.1, H - 0.03, -72); l.rotation.y = 0.35 - i * 0.11; }
  for (let i = 0; i < 6; i++) box(root, 0.3, 0.3, 16, std('#141416', 0.7), -6.2 + i * 2.5, H - 0.25, -72);
  // fluted sage walls: instanced half-round ribs
  const sage = std('#6f7e72', 0.75), ribG = new THREE.CylinderGeometry(0.05, 0.05, H, 10, 1, false, 0, Math.PI);
  const ribs: THREE.Matrix4[] = [];
  for (const s of [-1, 1]) for (let z = Z0 - 0.1; z > Z1; z -= 0.11) ribs.push(new THREE.Matrix4().compose(new THREE.Vector3(s * (W - 0.02), H / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s > 0 ? Math.PI : 0, 0)), new THREE.Vector3(1, 1, 1)));
  for (const s of [-1, 1]) for (let x = s * 3.4; Math.abs(x) < W; x += s * 0.11) ribs.push(new THREE.Matrix4().compose(new THREE.Vector3(x, H / 2, Z1 + 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)));
  const im = new THREE.InstancedMesh(ribG, sage, ribs.length); ribs.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; root.add(im);
  for (const s of [-1, 1]) plane(root, Z0 - Z1, H, std('#56635a', 0.9), s * W, H / 2, (Z0 + Z1) / 2, -s * Math.PI / 2);
  // video wall: real album art; two halves that slide apart
  const al = ctx.covers.album, si = ctx.covers.single;
  const vw = canvasTex(2048, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0b1030'); gr.addColorStop(0.55, '#262a6b'); gr.addColorStop(1, '#a8452c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(245,197,107,.85)'; g.beginPath(); g.arc(w * 0.73, h * 0.5, h * 0.42, 0, 7); g.fill(); g.fillStyle = '#0b1030'; g.beginPath(); g.arc(w * 0.73, h * 0.5, h * 0.2, 0, 7); g.fill();
    g.drawImage(si, w * 0.73 - h * 0.15, h * 0.5 - h * 0.15, h * 0.3, h * 0.3);
    g.drawImage(al, w * 0.07, h * 0.16, h * 0.68, h * 0.68);
    text(g, 'MESA NIGHTS', w * 0.07, h * 0.1, '400 64px Cinzel', '#f5f0e8', 10, 'left');
    text(g, 'Holiday album · 13 songs · out now', w * 0.07, h * 0.93, '400 46px Outfit', '#f5f0e8', 2, 'left');
  });
  const halves: THREE.Group[] = [];
  for (const s of [-1, 1]) { const hg = group(root, 0, 0, Z1 + 0.25); halves.push(hg);
    const t = vw.clone(); t.repeat.set(0.5, 1); t.offset.set(s < 0 ? 0 : 0.5, 0); t.needsUpdate = true;
    box(hg, 3.42, 3.5, 0.16, std('#08080a', 0.5), s * 1.71, 1.95, 0);
    plane(hg, 3.38, 3.4, new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) }), s * 1.69, 1.95, 0.085); }
  // the wall behind the screen is a doorway into the venue
  block(root, W - 3.4, H, 0.1, std('#16161a', 0.8), -(W + 3.4) / 2, 0, Z1 - 0.05); block(root, W - 3.4, H, 0.1, std('#16161a', 0.8), (W + 3.4) / 2, 0, Z1 - 0.05);
  block(root, 6.8, H - 3.7, 0.1, std('#16161a', 0.8), 0, 3.7, Z1 - 0.05);
  // furniture
  const white = (o: THREE.Object3D) => { o.traverse(n => { const m = n as THREE.Mesh; if (m.isMesh) { const mm = (m.material as THREE.MeshStandardMaterial).clone(); mm.color.set('#f4f1ea'); mm.map = null; mm.roughness = 1; m.material = mm; } }); return o; };
  const place = async (name: string, h: number, x: number, z: number, ry: number, tint?: (o: THREE.Object3D) => THREE.Object3D) => { let o = await model(name, h); if (tint) o = tint(o); o.position.set(x, 0, z); o.rotation.y = ry; root.add(o); };
  await Promise.all([
    place('modern_arm_chair_01', 0.85, -2.1, -70.2, 0.9, white), place('modern_arm_chair_01', 0.85, 2.1, -70.6, -0.9, white),
    place('modern_arm_chair_01', 0.85, -1.1, -73.8, 2.4, white),
    place('Ottoman_01', 0.42, 0.9, -74.6, 0), place('modern_coffee_table_02', 0.42, 0.1, -71.8, 0),
    place('bar_chair_round_01', 0.95, -5.2, -74, 0.3), place('bar_chair_round_01', 0.95, -4.4, -75.6, 2.2), place('bar_chair_round_01', 0.95, 5.0, -74.5, -0.4),
    place('coffee_table_round_01', 0.5, 4.2, -69, 0),
    place('potted_plant_02', 2.2, -6.6, -66, 0), place('potted_plant_02', 1.9, -6.6, -78.6, 1), place('potted_plant_02', 1.7, 6.6, -78.8, 2),
  ]);
  for (const [x, z] of [[-4.8, -74.8], [5.4, -73.6]] as const) { box(root, 1.6, 0.05, 0.8, std('#e9e6df', 0.4), x, 1.05, z); box(root, 0.08, 1.05, 0.08, std('#222', 0.4, 0.6), x, 0.52, z); }
  return { update(p: number) { const o = ramp(p, 0.515, 0.555) * 3.7; halves[0].position.x = -o; halves[1].position.x = o; } };
}
