// Stop 6: Room Mix — interactive 3D spatial stem mixer ("walk inside the song").
// Reuses the shared Mesa Nights stems and AudioContext via HRTF PannerNodes.
import * as THREE from 'three';
import { Panel, NIGHT, CREAM, GOLD, type Ctl } from '../audio/panel';
import type { StudioAudio } from '../audio/studio';
import { SONG } from '../audio/song';
import { ROOM_MIX_CENTER } from '../rooms/roommix';

const STEM_RADIUS = 2.4;
const STEM_HEIGHT = 1.28;
const MIN_RADIUS = 0.75;
const MAX_RADIUS = 5.2;
const WALK_LIMIT = 5.4;
const MIN_Y = 0.65;
const MAX_Y = 2.35;

const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 10) => {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};
const txt = (g: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => {
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
};
const clock = (s: number) => {
  s = Math.max(0, Math.floor(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

interface OrbItem {
  idx: number;
  id: string;
  label: string;
  color: string;
  home: THREE.Vector3;
  pos: THREE.Vector3;
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  halo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
  labelMesh: THREE.Mesh;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  labelStateKey: string;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  tether: THREE.Mesh;
  tetherMat: THREE.MeshBasicMaterial;
  distance: number;
  attenuation: number;
}

interface GrabState {
  orbIdx: number;
  dist: number;
  startPos: THREE.Vector3;
  moved: boolean;
}

export function createRoomMix(scene: THREE.Scene, audio: StudioAudio) {
  const eng = audio.engine;
  const cx = ROOM_MIX_CENTER.x, cz = ROOM_MIX_CENTER.z;
  const root = new THREE.Group();
  root.name = 'room-mix-interactive';
  root.visible = false;
  scene.add(root);

  let active = false;
  let spatialPref = true; // default to 3D SPATIAL when entering Room Mix
  let selectedIdx = 0;
  let closestIdx = 0;
  let meterT = 0;
  let lastClosestKey = '';
  let lastSec = -1;
  let lastHoverOrb = -1;

  // Shared geometries for Quest 2 draw-call & memory efficiency
  const coreGeo = new THREE.SphereGeometry(0.21, 20, 14);
  const haloGeo = new THREE.SphereGeometry(0.32, 16, 12);
  const ringGeo = new THREE.RingGeometry(0.22, 0.31, 28);
  const tetherGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 6);
  const labelGeo = new THREE.PlaneGeometry(0.76, 0.24);

  function drawOrbLabel(o: OrbItem, muted: boolean, soloed: boolean, selected: boolean, closest: boolean) {
    const key = `${muted ? 1 : 0}-${soloed ? 1 : 0}-${selected ? 1 : 0}-${closest ? 1 : 0}`;
    if (o.labelStateKey === key) return;
    o.labelStateKey = key;
    const g = o.labelCanvas.getContext('2d')!;
    const W = o.labelCanvas.width, H = o.labelCanvas.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = muted ? 'rgba(10,12,22,0.72)' : 'rgba(5,8,20,0.90)';
    rr(g, 4, 4, W - 8, H - 8, 16); g.fill();
    g.lineWidth = selected || closest ? 4 : 2;
    g.strokeStyle = muted ? 'rgba(160,165,185,0.45)' : soloed ? '#ffd97a' : selected ? '#ffffff' : o.color;
    g.stroke();
    // Color dot
    g.fillStyle = muted ? '#555b70' : o.color;
    g.beginPath(); g.arc(34, H / 2, 11, 0, Math.PI * 2); g.fill();
    // Label (two-line layout when status badge is shown so text never overlaps)
    const hasSub = muted || soloed || closest;
    txt(g, o.label, 58, H / 2 - (hasSub ? 11 : 0), '600 30px Outfit, sans-serif', muted ? 'rgba(220,224,238,0.5)' : CREAM);
    if (muted) txt(g, 'MUTED', 58, H / 2 + 20, '600 17px Outfit, sans-serif', '#ff7a70');
    else if (soloed) txt(g, 'SOLO', 58, H / 2 + 20, '600 17px Outfit, sans-serif', GOLD);
    else if (closest) txt(g, 'CLOSEST', 58, H / 2 + 20, '600 17px Outfit, sans-serif', GOLD);
    o.labelTex.needsUpdate = true;
  }

  // Create the 6 stem orbs around the 2.4 m circle (VOCALS straight ahead at angle 0)
  const orbs: OrbItem[] = SONG.stems.map((def, idx) => {
    const angle = (idx / SONG.stems.length) * Math.PI * 2;
    const x = cx + Math.sin(angle) * STEM_RADIUS;
    const z = cz - Math.cos(angle) * STEM_RADIUS;
    const home = new THREE.Vector3(x, STEM_HEIGHT, z);
    const pos = home.clone();

    const group = new THREE.Group();
    group.position.copy(pos);

    const coreMat = new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.95, fog: false });
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.userData.orbIdx = idx;
    group.add(core);

    const haloMat = new THREE.MeshBasicMaterial({
      color: def.color, transparent: true, opacity: 0.24, fog: false, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    group.add(halo);

    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256; labelCanvas.height = 84;
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelMesh = new THREE.Mesh(
      labelGeo,
      new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, fog: false, toneMapped: false, depthWrite: false }),
    );
    labelMesh.position.set(0, 0.44, 0);
    labelMesh.renderOrder = 4;
    group.add(labelMesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color: def.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, fog: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.014, z);

    const tetherMat = new THREE.MeshBasicMaterial({
      color: def.color, transparent: true, opacity: 0.28, fog: false,
    });
    const tether = new THREE.Mesh(tetherGeo, tetherMat);
    tether.position.set(x, STEM_HEIGHT / 2, z);
    tether.scale.set(1, STEM_HEIGHT, 1);

    root.add(group, ring, tether);

    const item: OrbItem = {
      idx, id: def.id, label: def.label, color: def.color,
      home, pos, group, core, coreMat, halo, haloMat,
      labelMesh, labelCanvas, labelTex, labelStateKey: '',
      ring, ringMat, tether, tetherMat,
      distance: STEM_RADIUS, attenuation: 1,
    };
    drawOrbLabel(item, false, false, idx === selectedIdx, idx === closestIdx);
    return item;
  });

  function applyOrbTransform(o: OrbItem) {
    o.group.position.copy(o.pos);
    o.ring.position.set(o.pos.x, 0.014, o.pos.z);
    o.tether.position.set(o.pos.x, o.pos.y * 0.5, o.pos.z);
    o.tether.scale.set(1, Math.max(0.05, o.pos.y), 1);
    eng.setStemPosition(o.idx, o.pos.x, o.pos.y, o.pos.z);
  }

  function clampOrbPos(v: THREE.Vector3) {
    const dx = v.x - cx, dz = v.z - cz;
    const r = Math.hypot(dx, dz);
    if (r < MIN_RADIUS) {
      const a = r > 1e-4 ? Math.atan2(dz, dx) : 0;
      v.x = cx + Math.cos(a) * MIN_RADIUS;
      v.z = cz + Math.sin(a) * MIN_RADIUS;
    } else if (r > MAX_RADIUS) {
      const k = MAX_RADIUS / r;
      v.x = cx + dx * k;
      v.z = cz + dz * k;
    }
    v.y = THREE.MathUtils.clamp(v.y, MIN_Y, MAX_Y);
    return v;
  }

  function setOrbPosition(idx: number, x: number, y: number, z: number) {
    const o = orbs[idx]; if (!o) return;
    o.pos.set(x, y, z);
    clampOrbPos(o.pos);
    applyOrbTransform(o);
    podium.dirty = true;
  }

  function resetLayout() {
    for (const o of orbs) {
      o.pos.copy(o.home);
      applyOrbTransform(o);
    }
    podium.dirty = true;
  }

  function toggleMute(idx: number) {
    eng.ensureCtx();
    const s = eng.strips[idx]; if (!s) return;
    s.mute = !s.mute;
    eng.applyGains();
    eng.changed();
    podium.dirty = true;
  }

  function toggleSolo(idx: number) {
    eng.ensureCtx();
    const s = eng.strips[idx]; if (!s) return;
    s.solo = !s.solo;
    eng.applyGains();
    eng.changed();
    podium.dirty = true;
  }

  function toggleSpatial() {
    spatialPref = !spatialPref;
    if (active) {
      eng.setSpatialMode(spatialPref);
      for (const o of orbs) eng.setStemPosition(o.idx, o.pos.x, o.pos.y, o.pos.z);
    }
    podium.dirty = true;
  }

  // ---------------- Control Podium Panel ----------------
  const podium = new Panel(1024, 520, 1.0, SONG.stems.length, drawPodium);
  podium.mesh.position.set(cx, 0.90, cz - 1.22);
  podium.mesh.rotation.x = -0.52;
  podium.mesh.visible = false;
  scene.add(podium.mesh);
  audio.addPanel(podium);

  function pBtn(p: Panel, c: Ctl, label: string, opts: { on?: boolean; color?: string; font?: string } = {}) {
    const g = p.g, dis = c.enabled && !c.enabled(), hov = p.hover === c.id && !dis;
    g.save();
    if (dis) g.globalAlpha = 0.35;
    g.fillStyle = opts.on ? (opts.color || GOLD) : hov ? 'rgba(245,197,107,0.22)' : 'rgba(255,255,255,0.08)';
    rr(g, c.x, c.y, c.w, c.h, 10); g.fill();
    g.lineWidth = hov ? 3 : 1.5;
    g.strokeStyle = opts.on ? (opts.color || GOLD) : hov ? GOLD : 'rgba(245,197,107,0.45)';
    g.stroke();
    txt(g, label, c.x + c.w / 2, c.y + c.h / 2 + 1, opts.font || '600 22px Outfit, sans-serif', opts.on ? NIGHT : CREAM, 'center');
    g.restore();
  }

  const ready = () => eng.loadState === 'ready';
  podium.ctls.push(
    { id: 'rm-play', kind: 'button', x: 32, y: 108, w: 220, h: 68, enabled: ready, onPress: () => { eng.toggle(); podium.dirty = true; } },
    { id: 'rm-stop', kind: 'button', x: 268, y: 108, w: 160, h: 68, enabled: ready, onPress: () => { eng.stop(); podium.dirty = true; } },
    { id: 'rm-spatial', kind: 'button', x: 444, y: 108, w: 292, h: 68, onPress: () => toggleSpatial() },
    { id: 'rm-reset', kind: 'button', x: 752, y: 108, w: 240, h: 68, onPress: () => resetLayout() },
  );

  // 6 stem selector pills
  const pillW = 148, pillGap = 14, pillX0 = 32, pillY = 286, pillH = 84;
  SONG.stems.forEach((st, idx) => {
    podium.ctls.push({
      id: 'rm-stem-' + st.id,
      kind: 'button',
      x: pillX0 + idx * (pillW + pillGap),
      y: pillY,
      w: pillW,
      h: pillH,
      onPress: () => { selectedIdx = idx; podium.dirty = true; },
    });
  });

  // Selected stem MUTE / SOLO buttons
  podium.ctls.push(
    { id: 'rm-mute', kind: 'button', x: 540, y: 400, w: 215, h: 66, onPress: () => toggleMute(selectedIdx) },
    { id: 'rm-solo', kind: 'button', x: 775, y: 400, w: 215, h: 66, onPress: () => toggleSolo(selectedIdx) },
  );

  function drawPodium(p: Panel) {
    const g = p.g;
    eng.ensureCtx();
    g.fillStyle = 'rgba(5,8,20,0.94)';
    rr(g, 0, 0, p.W, p.H, 22); g.fill();
    g.lineWidth = 3; g.strokeStyle = 'rgba(245,197,107,0.6)';
    rr(g, 1.5, 1.5, p.W - 3, p.H - 3, 22); g.stroke();

    // Header
    txt(g, 'ROOM MIX · 3D SPATIAL STEMS', 32, 42, '400 28px Cinzel, serif', GOLD);
    const rightStatus = eng.loadState === 'ready'
      ? SONG.title + ' · ' + clock(eng.position()) + ' / ' + clock(eng.duration)
      : eng.loadState === 'loading'
        ? 'Loading stems ' + Math.round(eng.loadPct * 100) + '%'
        : eng.loadState === 'error' ? 'Audio error' : SONG.title;
    txt(g, rightStatus, p.W - 32, 42, '400 22px Outfit, sans-serif', CREAM, 'right');

    // Top transport + mode row
    const c = (id: string) => p.ctls.find(x => x.id === id)!;
    pBtn(p, c('rm-play'), eng.playing ? '❚❚ PAUSE' : '▶ PLAY', { on: eng.playing });
    pBtn(p, c('rm-stop'), '■ STOP');
    pBtn(p, c('rm-spatial'), eng.spatial ? '◉ 3D SPATIAL' : '◯ FLAT STEREO', { on: eng.spatial, color: '#6fd3ff' });
    pBtn(p, c('rm-reset'), '↺ RESET LAYOUT');

    // Live closest-stem readout banner
    const cl = orbs[closestIdx];
    g.fillStyle = 'rgba(255,255,255,0.05)';
    rr(g, 32, 196, p.W - 64, 68, 12); g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(245,197,107,0.3)'; g.stroke();
    txt(g, 'CLOSEST STEM', 54, 230, '600 18px Outfit, sans-serif', 'rgba(245,240,232,0.65)');
    g.fillStyle = cl.color;
    g.beginPath(); g.arc(224, 230, 9, 0, Math.PI * 2); g.fill();
    txt(g, cl.label + '  ·  ' + cl.distance.toFixed(2) + ' m', 246, 230, '600 26px Outfit, sans-serif', CREAM);
    txt(g, eng.spatial ? 'HRTF 3D ACTIVE · WALK OR DRAG ORBS' : 'FLAT STEREO A/B · TAP 3D SPATIAL', p.W - 52, 230, '400 19px Outfit, sans-serif', eng.spatial ? '#8fe3b0' : GOLD, 'right');

    // 6 stem pills
    orbs.forEach((o, i) => {
      const strip = eng.strips[i];
      const muted = !!strip?.mute;
      const soloed = !!strip?.solo;
      const sel = i === selectedIdx;
      const pc = c('rm-stem-' + o.id);
      const hov = p.hover === pc.id;
      g.save();
      g.fillStyle = sel ? 'rgba(245,197,107,0.18)' : hov ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.05)';
      rr(g, pc.x, pc.y, pc.w, pc.h, 10); g.fill();
      g.lineWidth = sel ? 3 : 1.5;
      g.strokeStyle = muted ? 'rgba(160,165,185,0.35)' : sel ? '#ffffff' : o.color;
      g.stroke();
      g.fillStyle = muted ? '#555b70' : o.color;
      g.beginPath(); g.arc(pc.x + 20, pc.y + 26, 7, 0, Math.PI * 2); g.fill();
      txt(g, o.label, pc.x + 36, pc.y + 27, '600 20px Outfit, sans-serif', muted ? 'rgba(245,240,232,0.45)' : CREAM);
      const sub = muted ? 'MUTED' : soloed ? 'SOLO' : o.distance.toFixed(1) + 'm';
      txt(g, sub, pc.x + 14, pc.y + 56, '400 17px Outfit, sans-serif', muted ? '#ff7a70' : soloed ? GOLD : 'rgba(245,240,232,0.68)');
      // Meter slot
      g.fillStyle = '#000';
      rr(g, pc.x + 12, pc.y + 70, pc.w - 24, 8, 4); g.fill();
      g.restore();
    });

    // Selected stem controls
    const selOrb = orbs[selectedIdx];
    const selStrip = eng.strips[selectedIdx];
    g.fillStyle = selOrb.color;
    g.beginPath(); g.arc(48, 433, 10, 0, Math.PI * 2); g.fill();
    txt(g, 'SELECTED: ' + selOrb.label, 72, 422, '600 24px Outfit, sans-serif', CREAM);
    txt(g, 'Drag orb to move · Click floor or WASD to walk', 72, 452, '400 18px Outfit, sans-serif', 'rgba(245,240,232,0.62)');
    pBtn(p, c('rm-mute'), selStrip?.mute ? 'UNMUTE ' + selOrb.label : 'MUTE ' + selOrb.label, { on: !!selStrip?.mute, color: '#ff7a70', font: '600 20px Outfit, sans-serif' });
    pBtn(p, c('rm-solo'), selStrip?.solo ? 'UNSOLO ' + selOrb.label : 'SOLO ' + selOrb.label, { on: !!selStrip?.solo, color: GOLD, font: '600 20px Outfit, sans-serif' });

    txt(g, 'Quest: walk, stick-teleport, or grab & move orbs with trigger/pinch', p.W / 2, 496, '400 17px Outfit, sans-serif', 'rgba(245,240,232,0.52)', 'center');
  }

  function updatePodiumBars() {
    orbs.forEach((o, i) => {
      const strip = eng.strips[i];
      const lvl = strip && !strip.mute ? Math.min(1, strip.level) : 0;
      const pc = podium.ctls.find(x => x.id === 'rm-stem-' + o.id)!;
      podium.bar(i, pc.x + 12, pc.y + 70, (pc.w - 24) * lvl, 8, o.color);
    });
    podium.commitBars();
  }

  eng.onChange(() => { if (active) podium.dirty = true; });

  // ---------------- Orb Grab / Drag / Hover + Floor Click ----------------
  const grabs = new Map<string, GrabState>();
  const hitCores = orbs.map(o => o.core);
  const tmpV = new THREE.Vector3();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function pickOrb(rc: THREE.Raycaster): { orbIdx: number; distance: number } | null {
    if (!active) return null;
    const h = rc.intersectObjects(hitCores, false)[0];
    if (!h) return null;
    const idx = h.object.userData.orbIdx;
    return typeof idx === 'number' ? { orbIdx: idx, distance: h.distance } : null;
  }

  function hoverWith(rc: THREE.Raycaster) {
    const h = pickOrb(rc);
    lastHoverOrb = h ? h.orbIdx : -1;
    return h;
  }

  function press(pid: string, rc: THREE.Raycaster): boolean {
    if (!active) return false;
    const h = pickOrb(rc);
    if (!h) return false;
    eng.resume();
    grabs.set(pid, {
      orbIdx: h.orbIdx,
      dist: Math.max(0.8, Math.min(6.0, h.distance)),
      startPos: orbs[h.orbIdx].pos.clone(),
      moved: false,
    });
    selectedIdx = h.orbIdx;
    podium.dirty = true;
    return true;
  }

  function drag(pid: string, rc: THREE.Raycaster): boolean {
    const g = grabs.get(pid);
    if (!g || !active) return false;
    tmpV.copy(rc.ray.origin).addScaledVector(rc.ray.direction, g.dist);
    clampOrbPos(tmpV);
    if (tmpV.distanceTo(g.startPos) > 0.06) g.moved = true;
    const o = orbs[g.orbIdx];
    o.pos.copy(tmpV);
    applyOrbTransform(o);
    podium.dirty = true;
    return true;
  }

  function release(pid: string): boolean {
    const g = grabs.get(pid);
    if (!g) return false;
    grabs.delete(pid);
    podium.dirty = true;
    return true;
  }

  function dragging(pid: string): boolean {
    return grabs.has(pid);
  }

  /** Floor click-to-teleport target (returns clamped world point on y=0 if inside the listening circle). */
  function pickFloor(rc: THREE.Raycaster): THREE.Vector3 | null {
    if (!active) return null;
    const hit = new THREE.Vector3();
    if (!rc.ray.intersectPlane(floorPlane, hit)) return null;
    if (Math.hypot(hit.x - cx, hit.z - cz) > WALK_LIMIT) return null;
    return hit;
  }

  // ---------------- Hand Poke (VR index finger) ----------------
  let lastPokeT = -10;
  let lastPokeOrb = -1;
  function poke(pts: THREE.Vector3[], now: number) {
    if (!active || !pts.length) return;
    for (const p of pts) {
      for (const o of orbs) {
        if (p.distanceTo(o.pos) < 0.28) {
          if (now - lastPokeT > 0.45 || lastPokeOrb !== o.idx) {
            if (selectedIdx === o.idx) toggleMute(o.idx);
            else { selectedIdx = o.idx; podium.dirty = true; }
            lastPokeT = now; lastPokeOrb = o.idx;
          }
          return;
        }
      }
    }
  }

  // ---------------- Desktop WASD walking ----------------
  const keys = new Set<string>();
  const moveFwd = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  function onKeyDown(e: KeyboardEvent): boolean {
    if (!active) return false;
    if (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD') {
      keys.add(e.code);
      return true;
    }
    return false;
  }
  function onKeyUp(e: KeyboardEvent) {
    keys.delete(e.code);
  }

  function updateWalk(dt: number, rig: THREE.Group, camera: THREE.Camera) {
    if (!active || keys.size === 0) return;
    camera.getWorldDirection(moveFwd);
    moveFwd.y = 0;
    if (moveFwd.lengthSq() < 1e-6) moveFwd.set(0, 0, -1);
    else moveFwd.normalize();
    moveRight.crossVectors(moveFwd, worldUp).normalize();
    let f = 0, r = 0;
    if (keys.has('KeyW')) f += 1;
    if (keys.has('KeyS')) f -= 1;
    if (keys.has('KeyD')) r += 1;
    if (keys.has('KeyA')) r -= 1;
    if (f === 0 && r === 0) return;
    const len = Math.hypot(f, r);
    const speed = 2.4 * dt / len;
    const nx = rig.position.x + (moveFwd.x * f + moveRight.x * r) * speed;
    const nz = rig.position.z + (moveFwd.z * f + moveRight.z * r) * speed;
    const dx = nx - cx, dz = nz - cz;
    const dist = Math.hypot(dx, dz);
    if (dist > WALK_LIMIT) {
      rig.position.x = cx + (dx / dist) * WALK_LIMIT;
      rig.position.z = cz + (dz / dist) * WALK_LIMIT;
    } else {
      rig.position.x = nx;
      rig.position.z = nz;
    }
    rig.updateMatrixWorld(true);
  }

  // ---------------- Per-frame Tick (AudioListener sync + Orb Pulsing) ----------------
  const camPos = new THREE.Vector3();
  const camQuat = new THREE.Quaternion();
  const camFwd = new THREE.Vector3();
  const camUp = new THREE.Vector3();

  function tick(now: number, _dt: number, camera: THREE.Camera) {
    if (!active) return;

    // Sync Web Audio AudioListener to active Three.js / WebXR camera every frame
    camera.getWorldPosition(camPos);
    camera.getWorldQuaternion(camQuat);
    camFwd.set(0, 0, -1).applyQuaternion(camQuat).normalize();
    camUp.set(0, 1, 0).applyQuaternion(camQuat).normalize();
    eng.syncListener(camPos.x, camPos.y, camPos.z, camFwd.x, camFwd.y, camFwd.z, camUp.x, camUp.y, camUp.z);

    // Update audio meters at ~20 Hz
    if (now - meterT > 0.05) {
      meterT = now;
      eng.meter();
      updatePodiumBars();
    }

    // Closest stem + inverse-distance attenuation calculation
    let bestI = 0, bestD = Infinity;
    const refD = 1.2, rolloff = 1.8;
    const anySolo = eng.strips.some(s => s.solo);
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      const d = Math.hypot(camPos.x - o.pos.x, camPos.y - o.pos.y, camPos.z - o.pos.z);
      o.distance = d;
      o.attenuation = refD / (refD + rolloff * Math.max(0, d - refD));
      if (d < bestD) { bestD = d; bestI = i; }
    }
    closestIdx = bestI;
    const clKey = closestIdx + ':' + orbs[closestIdx].distance.toFixed(1);
    if (clKey !== lastClosestKey) { lastClosestKey = clKey; podium.dirty = true; }
    const sec = Math.floor(eng.position());
    if (eng.playing && sec !== lastSec) { lastSec = sec; podium.dirty = true; }

    // Audio-reactive orb pulsing, billboard labels, mute/solo visual states
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      const strip = eng.strips[i];
      const muted = !!strip?.mute || (anySolo && !strip?.solo);
      const soloed = !!strip?.solo;
      const lvl = strip && !muted ? Math.min(1, strip.level) : 0;
      const grabbed = [...grabs.values()].some(g => g.orbIdx === i);
      const hovered = lastHoverOrb === i;
      const bob = grabbed ? 0 : Math.sin(now * 2.1 + i * 1.05) * 0.035;

      o.group.position.set(o.pos.x, o.pos.y + bob, o.pos.z);
      const coreScale = (muted ? 0.80 : 1.0) + lvl * 0.36 + (grabbed ? 0.12 : hovered ? 0.06 : 0);
      o.core.scale.setScalar(coreScale);
      o.coreMat.opacity = muted ? 0.25 : 0.96;

      const haloScale = (muted ? 0.72 : 1.0) + lvl * 0.75 + (i === closestIdx ? 0.10 : 0);
      o.halo.scale.setScalar(haloScale);
      o.haloMat.opacity = muted ? 0.05 : Math.min(0.75, 0.18 + lvl * 0.48 + (soloed ? 0.16 : 0));

      o.ringMat.opacity = muted ? 0.16 : (i === closestIdx ? 0.85 : 0.48);
      o.tetherMat.opacity = muted ? 0.08 : 0.28 + lvl * 0.35;

      // Always face the camera horizontally
      o.labelMesh.lookAt(camPos.x, o.pos.y + bob + 0.44, camPos.z);
      drawOrbLabel(o, !!strip?.mute, soloed, i === selectedIdx, i === closestIdx);
    }

    podium.redraw(now, eng.playing ? 0.20 : 0.06);
  }

  function setStop(id: string) {
    const on = id === 'room-mix';
    if (on === active) return;
    active = on;
    root.visible = on;
    podium.mesh.visible = on;
    grabs.clear();
    keys.clear();
    if (on) {
      eng.ensureCtx();
      eng.setSpatialMode(spatialPref);
      for (const o of orbs) applyOrbTransform(o);
      podium.dirty = true;
    } else {
      eng.setSpatialMode(false);
    }
  }

  // ---------------- QA / Debug API ----------------
  function ctlWorld(id: string, fx = 0.5, fy = 0.5) {
    const c = podium.ctls.find(x => x.id === id);
    if (!c) throw new Error('no room-mix ctl ' + id);
    return podium.worldAt(c.x + c.w * fx, c.y + c.h * fy);
  }

  function tap(id: string) {
    const c = podium.ctls.find(x => x.id === id);
    if (!c) throw new Error('no room-mix ctl ' + id);
    eng.resume();
    if (c.enabled && !c.enabled()) return false;
    c.onPress?.();
    return true;
  }

  function getState() {
    const sp = eng.getSpatialDebug();
    return {
      active,
      spatial: eng.spatial,
      playing: eng.playing,
      loadState: eng.loadState,
      selectedId: orbs[selectedIdx]?.id ?? null,
      closest: {
        id: orbs[closestIdx]?.id ?? null,
        label: orbs[closestIdx]?.label ?? null,
        distance: +(orbs[closestIdx]?.distance ?? 0).toFixed(3),
      },
      listener: sp.listener,
      orbs: orbs.map((o, i) => {
        const strip = eng.strips[i];
        return {
          id: o.id,
          label: o.label,
          pos: [+o.pos.x.toFixed(3), +o.pos.y.toFixed(3), +o.pos.z.toFixed(3)],
          home: [+o.home.x.toFixed(3), +o.home.y.toFixed(3), +o.home.z.toFixed(3)],
          pannerPos: sp.panners[i]?.pos.map(n => +n.toFixed(3)) ?? [0, 0, 0],
          pannerModel: sp.panners[i]?.model ?? 'none',
          pannerConnected: sp.panners[i]?.connected ?? false,
          distance: +o.distance.toFixed(3),
          attenuation: +o.attenuation.toFixed(3),
          level: +(strip?.level ?? 0).toFixed(4),
          coreScale: +o.core.scale.x.toFixed(3),
          haloScale: +o.halo.scale.x.toFixed(3),
          mute: !!strip?.mute,
          solo: !!strip?.solo,
        };
      }),
    };
  }

  return {
    root,
    podium,
    orbs,
    setStop,
    tick,
    hoverWith,
    press,
    drag,
    release,
    dragging,
    pickFloor,
    poke,
    onKeyDown,
    onKeyUp,
    updateWalk,
    setOrbPosition,
    resetLayout,
    toggleMute,
    toggleSolo,
    toggleSpatial,
    ctlWorld,
    tap,
    getState,
  };
}

export type RoomMix = ReturnType<typeof createRoomMix>;
