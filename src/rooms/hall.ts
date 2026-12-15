// 05 Hall: polished concrete, oak slat ceiling with LED lines, white columns, tan chunky lounge on a rug,
// record shelves, a black partition in the foreground, red glow from the room at the end.
import * as THREE from 'three';
import { std, glow, box, block, plane, floorPlane, group, cyl, rbox, imageTex } from '../kit';
import { pbr, type Ctx } from '../assets';
import { chunky, recordShelf, sideTable } from './furniture';

const W = 6, Z0 = -16, Z1 = -40, H = 3.7;
export async function buildHall(ctx: Ctx) {
  const root = group(ctx.scene);
  const [conc, plaster, leather, oak, rug] = await Promise.all([
    pbr('concrete_floor_02', { repeat: [4, 8], color: '#d9d5cf', roughness: 0.6 }),
    pbr('painted_plaster_wall', { repeat: [5, 1.5], color: '#ece7df', roughness: 0.95, normalScale: 0.4 }),
    pbr('fabric_leather_02', { repeat: [2, 2], color: '#e8c08c', roughness: 0.85 }),
    pbr('oak_veneer_01', { repeat: [0.4, 6], color: '#c58a55', roughness: 0.6 }),
    pbr('dirty_carpet', { repeat: [2, 2], color: '#cfc4b4', roughness: 1 }),
  ]);
  conc.normalScale.setScalar(0.25); conc.roughness = 0.22; conc.envMapIntensity = 1.8; leather.map = null; leather.color.set('#dcb27c');
  floorPlane(root, W * 2, Z0 - Z1, conc, 0, 0.01, (Z0 + Z1) / 2);
  for (const s of [-1, 1]) plane(root, Z0 - Z1, H, plaster, s * W, H / 2, (Z0 + Z1) / 2, -s * Math.PI / 2);
  // end wall with a door into the control room
  block(root, W - 0.8, H, 0.2, plaster, -(W + 0.8) / 2, 0, Z1); block(root, W - 0.8, H, 0.2, plaster, (W + 0.8) / 2, 0, Z1); block(root, 1.6, H - 2.3, 0.2, plaster, 0, 2.3, Z1);
  box(root, 1.7, 0.05, 0.22, glow('#ff4433', 2.5), 0, 2.33, Z1 + 0.02);
  // dark ceiling, oak slats along the hall, LED lines between them
  const ceil = plane(root, W * 2, Z0 - Z1, std('#121010', 0.9), 0, H + 0.25, (Z0 + Z1) / 2); ceil.rotation.x = Math.PI / 2;
  const slatG = new THREE.BoxGeometry(0.07, 0.16, Z0 - Z1); const n = Math.floor(W * 2 / 0.19);
  const slats = new THREE.InstancedMesh(slatG, oak, n); const mtx = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { mtx.makeTranslation(-W + 0.1 + i * 0.19, H + 0.1, (Z0 + Z1) / 2); slats.setMatrixAt(i, mtx); }
  slats.receiveShadow = true; root.add(slats);
  for (const x of [-4.4, -2.1, 0.3, 2.6, 4.6]) box(root, 0.04, 0.02, Z0 - Z1, glow('#fff1d6', 3), x, H, (Z0 + Z1) / 2);
  // columns
  for (const [x, z] of [[-3.9, -21.6], [-0.4, -32.2], [3.7, -27.2]] as const) cyl(root, 0.32, 0.32, H, 32, std('#f2eee8', 0.5), x, H / 2, z);
  // rug + tan chunky lounge on the left
  floorPlane(root, 5.6, 4.8, rug, -0.2, 0.02, -26.6);
  chunky(root, leather, -0.6, -24.7, 0.12, 3, true); chunky(root, leather, -2.6, -26.9, Math.PI / 2 - 0.1, 2); chunky(root, leather, 0.2, -28.6, Math.PI + 0.1, 3);
  cyl(root, 0.45, 0.45, 0.32, 40, std('#2a2420', 0.4), -0.4, 0.16, -26.7); sideTable(root, 1.9, -25.0, std('#1c1917', 0.4));
  // record shelves + framed covers on the right wall, black partition in front
  recordShelf(root, W - 0.2, -33, -Math.PI / 2, 4.6, 2.5, 7);
  const covers = [ctx.covers.album, ctx.covers.single];
  for (let i = 0; i < 4; i++) { const f = group(root, W - 0.03, 2.05, -18.6 - i * 2.4, -Math.PI / 2);
    box(f, 1.1, 1.1, 0.04, std('#141414', 0.5), 0, 0, 0);
    plane(f, 0.98, 0.98, new THREE.MeshStandardMaterial({ map: imageTex(covers[i % 2]), roughness: 0.5 }), 0, 0, 0.03); }
  rbox(root, 2.6, 1.25, 0.45, 0.03, std('#0d0d0f', 0.5), 5.1, 0.625, -22.6, -0.35);
  // the red room at the far end on the left
  plane(root, 4.6, H, glow('#d3271c', 1.2), -W + 0.03, H / 2, -37.4, Math.PI / 2);
  box(root, 0.1, H, 0.1, std('#111', 0.5), -W + 0.1, H / 2, -35.1);
  box(root, 2.2, 0.03, 1.4, glow('#ffe3b8', 1.4), -0.4, H - 0.02, -26.6);
  return {};
}
