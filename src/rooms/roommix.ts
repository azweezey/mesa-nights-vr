// Stop 6: Room Mix — open circular 3D spatial listening floor centered at (80, 0, -60).
// Built to stay ultra-light on Quest 2 (~7 draw calls for the entire room architecture).
import * as THREE from 'three';
import type { Ctx } from '../assets';

export const ROOM_MIX_CENTER = { x: 80, y: 0, z: -60 };
export const ROOM_MIX_RADIUS = 6.5;

function makeFloorTexture(): THREE.CanvasTexture {
  const S = 1024, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d')!;
  const cx = S / 2, cy = S / 2, maxR = S * 0.49;

  // Deep acoustic slate radial gradient
  const bg = g.createRadialGradient(cx, cy, 12, cx, cy, maxR);
  bg.addColorStop(0, '#171c32');
  bg.addColorStop(0.38, '#101426');
  bg.addColorStop(0.75, '#0b0e1c');
  bg.addColorStop(1, '#070913');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);

  // Subtle radial spokes (every 30 deg = 12 spokes, aligning with the 6 stems at 60 deg steps)
  g.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    g.strokeStyle = i % 2 === 0 ? 'rgba(245, 197, 107, 0.16)' : 'rgba(122, 167, 255, 0.08)';
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
    g.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
    g.stroke();
  }

  // Concentric distance rings (mapped to 6.5 m radius)
  const rings: { m: number; color: string; width: number; dash?: number[] }[] = [
    { m: 0.65, color: 'rgba(245, 197, 107, 0.42)', width: 2.5 }, // center sweet-spot
    { m: 1.5, color: 'rgba(122, 167, 255, 0.14)', width: 1.5, dash: [8, 10] },
    { m: 2.4, color: 'rgba(245, 197, 107, 0.36)', width: 3.0 },  // default stem ring
    { m: 3.8, color: 'rgba(122, 167, 255, 0.14)', width: 1.5, dash: [10, 12] },
    { m: 5.2, color: 'rgba(180, 155, 255, 0.22)', width: 2.0 },  // outer walk boundary
    { m: 6.3, color: 'rgba(245, 197, 107, 0.20)', width: 3.0 },
  ];
  for (const r of rings) {
    const px = (r.m / ROOM_MIX_RADIUS) * maxR;
    g.save();
    g.strokeStyle = r.color;
    g.lineWidth = r.width;
    if (r.dash) g.setLineDash(r.dash);
    g.beginPath();
    g.arc(cx, cy, px, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  // Subtle center sweet-spot crosshair + label
  g.fillStyle = 'rgba(245, 197, 107, 0.42)';
  g.font = '600 18px Outfit, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SWEET SPOT', cx, cy + 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWallTexture(): THREE.CanvasTexture {
  const W = 512, H = 256, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#070914');
  grad.addColorStop(0.55, '#0e1326');
  grad.addColorStop(1, '#090c18');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Subtle acoustic slat ribs
  g.fillStyle = 'rgba(245, 197, 107, 0.05)';
  for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 3, H);
  // Subtle horizon accent line
  g.fillStyle = 'rgba(245, 197, 107, 0.22)';
  g.fillRect(0, Math.round(H * 0.72), W, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

export async function buildRoomMix(ctx: Ctx) {
  const g = new THREE.Group();
  g.name = 'room-mix-shell';
  const { x: cx, z: cz } = ROOM_MIX_CENTER;

  // 1. Circular radial-grid listening floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(ROOM_MIX_RADIUS, 48),
    new THREE.MeshBasicMaterial({ map: makeFloorTexture(), fog: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz);
  g.add(floor);

  // 2. Acoustic cylindrical enclosure wall
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(ROOM_MIX_RADIUS, ROOM_MIX_RADIUS, 4.4, 36, 1, true),
    new THREE.MeshBasicMaterial({ map: makeWallTexture(), side: THREE.BackSide, fog: false }),
  );
  wall.position.set(cx, 2.2, cz);
  g.add(wall);

  // 3. Dark acoustic ceiling disc
  const ceil = new THREE.Mesh(
    new THREE.CircleGeometry(ROOM_MIX_RADIUS, 36),
    new THREE.MeshBasicMaterial({ color: '#070914', fog: false }),
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, 4.4, cz);
  g.add(ceil);

  // 4. Glowing ceiling halo ring over the 2.4 m stem circle
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.035, 8, 48),
    new THREE.MeshBasicMaterial({ color: '#f5c56b', transparent: true, opacity: 0.42, fog: false }),
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.set(cx, 3.85, cz);
  g.add(halo);

  // 5. Subtle center sweet-spot accent ring
  const sweetRing = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.29, 32),
    new THREE.MeshBasicMaterial({ color: '#f5c56b', transparent: true, opacity: 0.5, side: THREE.DoubleSide, fog: false }),
  );
  sweetRing.rotation.x = -Math.PI / 2;
  sweetRing.position.set(cx, 0.008, cz);
  g.add(sweetRing);

  // 6 & 7. Compact waist-high control podium pedestal at front edge (doesn't block walking)
  const pedMat = new THREE.MeshLambertMaterial({ color: '#161b2e' });
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.06, 20), pedMat);
  pedBase.position.set(cx, 0.03, cz - 1.26);
  g.add(pedBase);

  const pedCol = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.80, 14), pedMat);
  pedCol.position.set(cx, 0.45, cz - 1.26);
  g.add(pedCol);

  ctx.scene.add(g);
  return {};
}
