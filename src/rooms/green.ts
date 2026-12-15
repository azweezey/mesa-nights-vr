// Green room behind the stage (finale): oak slat wall, rug, tan chunky couches (ref 05), Joshua and Bree sitting, records, warm lamp light.
import * as THREE from 'three';
import { std, glow, box, block, plane, floorPlane, group, cyl } from '../kit';
import { pbr, model, human, type Ctx } from '../assets';
import { chunky, recordShelf, sideTable } from './furniture';

const W = 6, Z0 = -127, Z1 = -141, H = 3.4;
export async function buildGreen(ctx: Ctx) {
  const root = group(ctx.scene);
  const [wood, oak, leather, rug, plaster] = await Promise.all([
    pbr('wood_floor', { repeat: [3, 5], color: '#c98a52', roughness: 0.4 }),
    pbr('oak_veneer_01', { repeat: [0.3, 1], color: '#a8683a', roughness: 0.6 }),
    pbr('fabric_leather_02', { repeat: [2, 2], color: '#e0b27a', roughness: 0.85 }),
    pbr('dirty_carpet', { repeat: [2, 2], color: '#d8cbb6', roughness: 1 }),
    pbr('painted_plaster_wall', { repeat: [3, 1], color: '#d9cdbb', roughness: 0.95, normalScale: 0.4 }),
  ]);
  leather.map = null; leather.color.set('#dcb27c');
  floorPlane(root, W * 2, Z0 - Z1, wood, 0, 0.012, (Z0 + Z1) / 2);
  for (const s of [-1, 1]) plane(root, Z0 - Z1, H, plaster, s * W, H / 2, (Z0 + Z1) / 2, -s * Math.PI / 2);
  const c = plane(root, W * 2, Z0 - Z1, std('#17110c', 0.9), 0, H, (Z0 + Z1) / 2); c.rotation.x = Math.PI / 2;
  // back wall: vertical oak slats with a warm glow behind
  plane(root, W * 2, H, glow('#7a3e16', 1), 0, H / 2, Z1 + 0.01);
  const n = Math.floor(W * 2 / 0.12), slatG = new THREE.BoxGeometry(0.06, H, 0.08), sl = new THREE.InstancedMesh(slatG, oak, n), mtx = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { mtx.makeTranslation(-W + 0.06 + i * 0.12, H / 2, Z1 + 0.08); sl.setMatrixAt(i, mtx); } sl.receiveShadow = true; root.add(sl);
  // front wall (venue side) has the doorway
  for (const s of [-1, 1]) block(root, W - 1.4, H, 0.2, plaster, s * (1.4 + (W - 1.4) / 2), 0, Z0);
  // rug + couches + table
  floorPlane(root, 5.2, 3.6, rug, -0.6, 0.02, -138.2);
  chunky(root, leather, -1.0, -139.9, 0, 3, true);
  chunky(root, leather, -3.4, -137.9, Math.PI / 2, 2);
  cyl(root, 0.5, 0.5, 0.34, 40, std('#2a1d14', 0.35), -0.6, 0.17, -137.7);
  for (const [x, cc] of [[-0.75, '#c9a061'], [-0.45, '#283079']] as const) { const r = box(root, 0.31, 0.01, 0.31, std(cc, 0.6), x, 0.35, -137.75); r.rotation.y = 0.3; }
  sideTable(root, 1.0, -140.2, std('#1c1917', 0.4));
  recordShelf(root, W - 0.2, -133.5, -Math.PI / 2, 3.4, 2.1, 3);
  const lamp = await model('hanging_industrial_lamp', 0.6); lamp.position.set(-0.6, H - 0.7, -137.8); root.add(lamp);
  cyl(root, 0.08, 0.08, 0.02, 16, glow('#ffd59a', 4), -0.6, H - 0.68, -137.8);
  const plant = await model('potted_plant_02', 1.8); plant.position.set(-5.2, 0, -140.3); root.add(plant);
  // Joshua and Bree, sitting
  const [jo, br] = await Promise.all([human('man-longsleeves', 'Sitting', 0.5), human('woman', 'Sitting', 1.1)]);
  jo.root.position.set(-1.45, 0.0, -139.75); br.root.position.set(-0.25, 0.0, -139.75); jo.root.rotation.y = 0.12; br.root.rotation.y = -0.15;
  root.add(jo.root, br.root);
  return { update(_p: number, _t: number, dt: number) { jo.mixer.update(dt); br.mixer.update(dt); } };
}
