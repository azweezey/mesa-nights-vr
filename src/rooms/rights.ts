// Stop 6: Rights Office room architecture.
// Isolated at (40, 0, -60) so it never overlaps other stops; ultra-low draw calls (~18 meshes).
import * as THREE from 'three';
import type { Ctx } from '../assets';

export async function buildRights(ctx: Ctx) {
  const g = new THREE.Group();
  const CX = 40.0, CZ = -60.0;
  const W = 8.4, D = 7.2, H = 3.35;

  const floorMat = new THREE.MeshLambertMaterial({ color: '#3b2c20' });
  const rugMat = new THREE.MeshLambertMaterial({ color: '#14192b' });
  const wallMat = new THREE.MeshLambertMaterial({ color: '#111626' });
  const accentMat = new THREE.MeshLambertMaterial({ color: '#192138' });
  const ceilMat = new THREE.MeshLambertMaterial({ color: '#0c101d' });
  const trimMat = new THREE.MeshBasicMaterial({ color: '#d4a24c' });
  const lightBarMat = new THREE.MeshBasicMaterial({ color: '#fff2d8' });
  const woodMat = new THREE.MeshLambertMaterial({ color: '#4a3220' });
  const darkWoodMat = new THREE.MeshLambertMaterial({ color: '#2b1d13' });

  // Floor & executive rug
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(CX, 0, CZ);
  g.add(floor);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.2), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(CX, 0.008, CZ - 0.3);
  g.add(rug);

  // Ceiling + 2 warm cove light bars
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(CX, H, CZ);
  g.add(ceil);

  for (const dz of [-1.4, 1.2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.05, 0.14), lightBarMat);
    bar.position.set(CX, H - 0.04, CZ + dz);
    g.add(bar);
  }

  // 4 Walls
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.18), wallMat);
  backWall.position.set(CX, H / 2, CZ - D / 2);
  g.add(backWall);

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.18), wallMat);
  frontWall.position.set(CX, H / 2, CZ + D / 2);
  g.add(frontWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, D), accentMat);
  leftWall.position.set(CX - W / 2, H / 2, CZ);
  g.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, D), accentMat);
  rightWall.position.set(CX + W / 2, H / 2, CZ);
  g.add(rightWall);

  // Gold wall trim band along the back wall
  const trim = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.05, 0.04), trimMat);
  trim.position.set(CX, 0.14, CZ - D / 2 + 0.11);
  g.add(trim);

  // Rights Officer Executive Desk (matches NPC at [42.05, 0, -61.18], facing -0.52 rad)
  const desk = new THREE.Group();
  desk.position.set(41.8, 0, -60.68);
  desk.rotation.y = -0.52;

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.07, 0.78), woodMat);
  deskTop.position.set(0, 0.76, 0);
  desk.add(deskTop);

  const deskFront = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.72, 0.06), darkWoodMat);
  deskFront.position.set(0, 0.36, 0.32);
  desk.add(deskFront);

  for (const sx of [-0.74, 0.74]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.74, 0.7), darkWoodMat);
    leg.position.set(sx, 0.37, 0);
    desk.add(leg);
  }
  const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.03, 0.02), trimMat);
  deskTrim.position.set(0, 0.68, 0.36);
  desk.add(deskTrim);
  g.add(desk);

  // Left-side credenza under the Track Inspector
  const credenza = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 0.46), darkWoodMat);
  credenza.position.set(37.55, 0.31, -61.1);
  credenza.rotation.y = 0.52;
  g.add(credenza);

  ctx.scene.add(g);
  return {};
}
