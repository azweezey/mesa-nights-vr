// Mesa Nights label walk-through, WebXR edition for Meta Quest 2.
// Same rooms as the scroll site; you stand at each stop and teleport between them (comfort-first, no smooth motion).
import './style.css';
import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { XRHandModelFactory } from 'three/examples/jsm/webxr/XRHandModelFactory.js';
import { ROOMS } from './rooms';
import { buildOutside } from './rooms/outside';
import { setMobileAssets, type Ctx } from './assets';
import { STOPS } from './stops';
import { SPOTS, VISIBLE, ZONE, RAMPS } from './camera';
import { optimizeRoom, syncMaterials, type OptStats } from './optimize';
import { makeCard, makeButton, type Button } from './ui';
import { createStudioAudio } from './audio/studio';
import { createLabWall } from './lab/wall';
import { createRightsOffice } from './rights';
import { createRoomMix } from './roommix';
import { studioEnvironment, loadUpgrade } from './upgrade';

const BASE = import.meta.env.BASE_URL;
const $ = (id: string) => document.getElementById(id)!;
type BootWin = { __booted?: boolean; __bootStep?: string; __showError?: (t: string, d?: string) => void; __allRoomsBuilt?: boolean; __timing?: Record<string, number> };
const W = window as unknown as BootWin;
W.__booted = true; W.__timing = {};
const T0 = performance.now();
/** Loader text + percent; also remembered as the last step for the on-screen error report. */
function step(msg: string, pct?: number) {
  W.__bootStep = msg; W.__timing![msg] = Math.round(performance.now() - T0);
  const el = document.getElementById('status'); if (!el || el.classList.contains('error') || document.body.classList.contains('ready')) return;
  el.textContent = msg; if (pct !== undefined) { const s = document.createElement('span'); s.className = 'pct'; s.textContent = Math.round(pct) + '%'; el.append(s); }
}
function showError(title: string, err?: unknown) {
  const e = err as { message?: string; stack?: string; type?: string; target?: { src?: string } } | undefined;
  const detail = e ? (e.stack || e.message || (e.target?.src ? 'failed: ' + e.target.src : '') || e.type || String(e)) : '';
  if (W.__showError) W.__showError(title, detail); else { const el = $('status'); el.classList.add('error'); el.textContent = title + ' ' + detail; }
  console.error(title, err);
}
step('Starting the app', 2);
const withTimeout = <T>(pr: Promise<T>, ms: number, what: string) => new Promise<T>((res, rej) => { const t = setTimeout(() => rej(new Error('Timed out after ' + ms / 1000 + ' s: ' + what)), ms); pr.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
// onload instead of img.decode(): decode() is the kind of call that can stall on mobile browsers.
const loadImage = (src: string) => withTimeout(new Promise<HTMLImageElement>((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('Could not load image ' + src)); img.src = src; }), 15000, src);
const nextFrame = () => new Promise<void>(res => setTimeout(res, 16));
type Update = (p: number, t: number, dt: number) => void;

// ---------- renderer / scene ----------
const canvas = $('scene') as HTMLCanvasElement;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); showError('The 3D view crashed (WebGL context lost).', new Error('Usually the headset ran out of graphics memory. Reload the page.')); });
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = false;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(0.9);
renderer.xr.setFoveation(1);

// visual upgrade: warm studio PMREM environment (amber softboxes + cool desert-night rim) for PBR floors and props
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(studioEnvironment(), 0.04).texture;
pmrem.dispose();
let upgrade: Awaited<ReturnType<typeof loadUpgrade>> | null = null;
const scene = new THREE.Scene();
scene.environment = envTex;
scene.environmentIntensity = 0.9;
scene.background = new THREE.Color('#050814');
const fog = new THREE.FogExp2('#050814', 0.01); scene.fog = fog;
const hemi = new THREE.HemisphereLight('#fff3e2', '#1a140f', 2.0); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe2bf', 1.4); scene.add(sun, sun.target);

const rig = new THREE.Group(); scene.add(rig);               // the "dolly": floor spot + facing; teleport moves this
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
camera.position.set(0, 1.6, 0); rig.add(camera);
const fade = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 8), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
fade.renderOrder = 999; fade.visible = false; camera.add(fade);

const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
resize(); addEventListener('resize', resize);

// ---------- rooms ----------
const roomGroups: THREE.Group[] = [];
const roomUpdates: (Update | undefined)[] = [];
const optStats: (OptStats & { room: string })[] = [];

let covers: Ctx['covers'] | null = null;
const roomJobs: (Promise<void> | undefined)[] = [];
/** Build one room (memoized), optimize it, and show it if the current stop needs it. Rooms build lazily, one at a time. */
let chain: Promise<void> = Promise.resolve();
function buildRoom(i: number): Promise<void> {
  const existing = roomJobs[i]; if (existing) return existing;
  const job = chain.then(async () => {
    const g = new THREE.Group(); g.name = ROOMS[i].zone.name; g.visible = false;
    const ctx: Ctx = { scene: g as unknown as THREE.Scene, renderer, mobile: true, covers: covers! };
    const r = await ROOMS[i].build(ctx);
    await nextFrame();
    optStats.push({ room: ROOMS[i].zone.name, ...optimizeRoom(g, r.update, { dropGodRays: ROOMS[i].zone.name === 'venue' }) });
    upgrade?.decorate(g);
    scene.add(g); roomGroups[i] = g; roomUpdates[i] = r.update;
    g.visible = started && VISIBLE[STOPS[stop].id].includes(i);
    await nextFrame();
  });
  roomJobs[i] = job; chain = job.catch(() => {}); return job;
}
const ensureRooms = (i: number) => Promise.all(VISIBLE[STOPS[i].id].map(buildRoom));
let started = false;

async function boot() {
  setMobileAssets(false); // 1k diffuse textures (the only size shipped)
  // visual upgrade: Sculta studio props (small files); if they fail to load the walk-through still runs
  upgrade = await withTimeout(loadUpgrade(BASE), 20000, 'studio props').catch(e => { console.warn('visual upgrade props skipped', e); return null; });
  step('Loading cover art', 5);
  const [single, album, bree] = await Promise.all(['img/single_cover_512.jpg', 'img/album_release_512.jpg', 'img/bree_512.jpg'].map(s => loadImage(BASE + s)));
  covers = { single, album, bree };
  step('Loading fonts', 10);
  // never block on fonts: if they're slow, the cards just use a fallback font
  await withTimeout(document.fonts && document.fonts.load ? Promise.all(['400 64px Cinzel', 'italic 400 64px "Playfair Display"', '400 32px Outfit'].map(f => document.fonts.load(f))) : Promise.resolve([]), 5000, 'fonts').catch(e => console.warn(e));
  step('Building the desert', 15);
  await nextFrame();
  const outside = new THREE.Group(); scene.add(outside);
  buildOutside(outside as unknown as THREE.Scene, true);
  optStats.push({ room: 'outside', ...optimizeRoom(outside) });
  const first = VISIBLE[STOPS[0].id];
  for (let k = 0; k < first.length; k++) { step('Building the label · ' + ROOMS[first[k]].zone.name, 20 + (k / first.length) * 70); await buildRoom(first[k]); }
  step('Almost ready', 95);
}

// ---------- in-world UI (rides on the rig) ----------
const ui = new THREE.Group(); rig.add(ui);
// stem mixer (stop 4) + vocal booth recorder (stop 5); audio loads lazily when you reach them
const audio = createStudioAudio(scene, SPOTS);
// Music Lab wall at stop 4 (turn left): switches load tools (song maker, rhythm, chords, spectrogram, drum kit) on demand
const lab = createLabWall(scene, SPOTS.studio, audio);
// Rights Office at stop 6 (read-only clearance wall, inspector, Rights Officer NPC)
const rights = createRightsOffice(scene, audio, () => { camera.getWorldPosition(headW); return headW; });
// Room Mix at stop 6 (walk inside the song: 3D HRTF spatial stem orbs + control podium)
const roommix = createRoomMix(scene, audio);
let xrDt = 1 / 72;
const pokePts: THREE.Vector3[] = [];
let cards: THREE.Mesh[] = [];
const prevBtn = makeButton('PREVIOUS', -1, () => go(stop - 1));
const nextBtn = makeButton('NEXT STOP', 1, () => go(stop + 1));
const buttons: Button[] = [prevBtn, nextBtn];
const btnRow = new THREE.Group(); btnRow.position.set(0, 1.0, -0.75); btnRow.rotation.x = -0.6; ui.add(btnRow);
prevBtn.mesh.position.x = -0.24; nextBtn.mesh.position.x = 0.24; btnRow.add(prevBtn.mesh, nextBtn.mesh);

function makeCards() {
  cards = STOPS.map((st, i) => { const c = makeCard(st, i); c.position.set(0, 2.1, -1.9); c.rotation.x = 0.12; c.visible = false; ui.add(c); return c; });
}

// ---------- stops ----------
let stop = 0, arrivedAt = 0, clockT = 0, busy = false, p = 0;
const v = new THREE.Vector3(), headW = new THREE.Vector3();

function placeAt(i: number) {
  const s = STOPS[i], spot = SPOTS[s.id];
  rig.position.set(...spot.at);
  rig.rotation.set(0, Math.atan2(-(spot.look[0] - spot.at[0]), -(spot.look[2] - spot.at[2])), 0);
  if (!renderer.xr.isPresenting) { camera.position.set(0, 1.6, 0); pitch = Math.atan2(spot.look[1] - 1.6 - spot.at[1], Math.hypot(spot.look[0] - spot.at[0], spot.look[2] - spot.at[2])); yaw = 0; applyLook(); }
  const vis = new Set(VISIBLE[s.id]); roomGroups.forEach((g, k) => (g.visible = vis.has(k)));
  const z = ROOMS[ZONE[s.id]].zone;
  fog.color.set(z.fog); fog.density = Math.min(z.fogDensity, 0.02);
  const key = z.points[0];
  hemi.color.set(key?.color ?? '#ffffff'); hemi.groundColor.set(z.fog).multiplyScalar(0.35);
  hemi.intensity = z.name === 'venue' ? 1.4 : 2.0;
  if (z.spot) { sun.color.set(z.spot.color); sun.position.set(...z.spot.pos); sun.target.position.set(...z.spot.target); sun.intensity = 1.3; } else sun.intensity = 0.6;
  cards.forEach((c, k) => (c.visible = k === i && s.id !== 'rights' && s.id !== 'room-mix'));
  prevBtn.setEnabled(i > 0); nextBtn.setEnabled(i < STOPS.length - 1);
  stop = i; arrivedAt = clockT; audio.setStop(s.id); lab.setStop(s.id); roommix.setStop(s.id); rights.setStop(s.id);
  const r = RAMPS[s.id]; p = s.id === 'show' ? Math.max(p, r.from) : r.from;
  $('stopname').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(STOPS.length).padStart(2, '0') + ' · ' + s.room;
  ($('prev') as HTMLButtonElement).disabled = i === 0; ($('next') as HTMLButtonElement).disabled = i === STOPS.length - 1;
}
function rampP() {
  const r = RAMPS[STOPS[stop].id]; if (!r.dur) return r.from;
  const u = THREE.MathUtils.smoothstep((clockT - arrivedAt - r.delay) / r.dur, 0, 1);
  const from = STOPS[stop].id === 'show' ? Math.max(r.from, pAtArrival) : r.from;
  return from + (r.to - from) * u;
}
let pAtArrival = 0;

/** Brief fade to black around any teleport. */
async function withFade(fn: () => void | Promise<void>) {
  const m = fade.material as THREE.MeshBasicMaterial; fade.visible = true;
  const tween = (a: number, b: number, ms: number) => new Promise<void>(res => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); m.opacity = a + (b - a) * k; if (k < 1) setTimeout(step, 8); else res(); }; step(); });
  await tween(0, 1, 140); await fn(); await tween(1, 0, 200); fade.visible = false;
}
function go(i: number) {
  if (busy || i < 0 || i >= STOPS.length || i === stop) return;
  busy = true; pAtArrival = p;
  withFade(async () => { await ensureRooms(i); placeAt(i); }).catch(e => showError('Could not build that stop.', e)).finally(() => (busy = false));
}
function teleportTo(target: THREE.Vector3) {
  if (busy) return; busy = true;
  withFade(() => { camera.getWorldPosition(headW); rig.position.x += target.x - headW.x; rig.position.z += target.z - headW.z; }).finally(() => (busy = false));
}
function snapTurn(dir: number) {
  camera.getWorldPosition(headW); const before = headW.clone();
  rig.rotation.y += dir * Math.PI / 4; rig.updateMatrixWorld(true);
  camera.getWorldPosition(headW); rig.position.x += before.x - headW.x; rig.position.z += before.z - headW.z;
}

// ---------- XR input: controllers + hands ----------
interface Hand { idx: number; onPanel: boolean; xhand: THREE.XRHandSpace; ctrl: THREE.XRTargetRaySpace; ray: THREE.Line; source: XRInputSource | null; aiming: boolean; stickAim: boolean; turned: boolean; hover: Button | null; ab: boolean[]; }
const raycaster = new THREE.Raycaster();
const arcPts = new Float32Array(40 * 3);
const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPts, 3));
const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: '#f5c56b', fog: false })); arc.frustumCulled = false; arc.visible = false; scene.add(arc);
const marker = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f5c56b', fog: false })); marker.visible = false; scene.add(marker);
const handFactory = new XRHandModelFactory();
const hands: Hand[] = [0, 1].map(i => {
  const ctrl = renderer.xr.getController(i); rig.add(ctrl);
  const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: '#f5f0e8', transparent: true, opacity: 0.7, fog: false }));
  ray.scale.z = 3; ray.visible = false; ctrl.add(ray);
  lab.setController(i, ctrl);
  const grip = renderer.xr.getControllerGrip(i); rig.add(grip);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.12), new THREE.MeshLambertMaterial({ color: '#1b2236' })); body.position.z = 0.03; grip.add(body);
  const xhand = renderer.xr.getHand(i); rig.add(xhand); xhand.add(handFactory.createHandModel(xhand, 'spheres'));
  const h: Hand = { idx: i, onPanel: false, xhand, ctrl, ray, source: null, aiming: false, stickAim: false, turned: false, hover: null, ab: [false, false] };
  ctrl.addEventListener('connected', e => { h.source = (e as unknown as { data: XRInputSource }).data; ray.visible = true; body.visible = !h.source.hand; });
  ctrl.addEventListener('disconnected', () => { h.source = null; ray.visible = false; h.aiming = false; });
  const pressPanel = () => { ctrl.getWorldPosition(origin); ctrl.getWorldQuaternion(q); dir.set(0, 0, -1).applyQuaternion(q); raycaster.set(origin, dir); raycaster.far = 6; return audio.press('hand' + i, raycaster) || roommix.press('hand' + i, raycaster) || lab.djPress('hand' + i, raycaster); };
  ctrl.addEventListener('selectstart', () => { audio.resume(); if (h.hover) { if (h.hover.enabled) h.hover.action(); } else if (!pressPanel()) h.aiming = true; });
  ctrl.addEventListener('selectend', () => { audio.release('hand' + i); roommix.release('hand' + i); lab.djRelease('hand' + i); if (h.aiming && target.valid && activeAim === h) teleportTo(target.point.clone()); h.aiming = false; });
  return h;
});
const target = { valid: false, point: new THREE.Vector3() };
let activeAim: Hand | null = null;
const origin = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion();

/** Parabolic teleport arc from a controller down to the current floor height (max 8 m away). */
function aimArc(h: Hand) {
  h.ctrl.getWorldPosition(origin); h.ctrl.getWorldQuaternion(q); dir.set(0, 0, -1).applyQuaternion(q);
  const floorY = rig.position.y, speed = 7, g = -9.8; let n = 0; target.valid = false;
  for (let k = 0; k < 40; k++) {
    const t = k * 0.05; const x = origin.x + dir.x * speed * t, y = origin.y + dir.y * speed * t + 0.5 * g * t * t, z = origin.z + dir.z * speed * t;
    arcPts[n++] = x; arcPts[n++] = Math.max(y, floorY); arcPts[n++] = z;
    if (y <= floorY) { target.point.set(x, floorY, z); camera.getWorldPosition(headW); target.valid = Math.hypot(x - headW.x, z - headW.z) < 8; for (let r = k + 1; r < 40; r++) { arcPts[r * 3] = x; arcPts[r * 3 + 1] = floorY; arcPts[r * 3 + 2] = z; } break; }
  }
  arcGeo.attributes.position.needsUpdate = true; arc.visible = true;
  (arc.material as THREE.LineBasicMaterial).color.set(target.valid ? '#f5c56b' : '#7a2a24');
  marker.visible = target.valid; marker.position.copy(target.point).y += 0.01;
}

function xrInput() {
  activeAim = null; audio.beginHover(); pokePts.length = 0;
  for (const h of hands) {
    if (!h.source) continue;
    lab.kit()?.stickFrame(h.idx, h.ctrl, h.source, xrDt, clockT);
    { const tipJ = h.source.hand ? h.xhand.joints['index-finger-tip'] : undefined; const pp = new THREE.Vector3(); (tipJ ?? h.ctrl).getWorldPosition(pp); pokePts.push(pp); }
    // hover the buttons
    h.ctrl.getWorldPosition(origin); h.ctrl.getWorldQuaternion(q); dir.set(0, 0, -1).applyQuaternion(q);
    raycaster.set(origin, dir); raycaster.far = 4;
    const hit = raycaster.intersectObjects(buttons.map(b => b.mesh), false)[0];
    const ph = audio.hoverWith(raycaster);
    const oh = roommix.hoverWith(raycaster);
    const uiHit = ph && (!oh || ph.distance <= oh.distance) ? ph : oh;
    const btnFirst = !!hit && (!uiHit || hit.distance <= uiHit.distance);
    h.hover = btnFirst ? buttons.find(b => b.mesh === hit.object) ?? null : null;
    h.onPanel = !btnFirst && !!uiHit;
    if (audio.dragging('hand' + h.idx)) audio.drag('hand' + h.idx, raycaster);
    if (roommix.dragging('hand' + h.idx)) roommix.drag('hand' + h.idx, raycaster);
    if (lab.djDragging('hand' + h.idx)) lab.djDrag('hand' + h.idx, raycaster);
    h.ray.scale.z = btnFirst ? hit.distance : uiHit ? uiHit.distance : 3;
    const gp = h.source.gamepad;
    if (gp) {
      const ax = gp.axes.length >= 4 ? gp.axes[2] : gp.axes[0] ?? 0, ay = gp.axes.length >= 4 ? gp.axes[3] : gp.axes[1] ?? 0;
      if (!h.turned && Math.abs(ax) > 0.7 && Math.abs(ay) < 0.6) { snapTurn(ax > 0 ? -1 : 1); h.turned = true; } else if (Math.abs(ax) < 0.3) h.turned = false;
      const fwd = ay < -0.7 && Math.abs(ax) < 0.6;
      if (fwd) h.stickAim = true; else if (h.stickAim) { h.stickAim = false; if (target.valid && activeAimLast === h) teleportTo(target.point.clone()); }
      // A / X = next stop, B / Y = previous stop
      for (let k = 0; k < 2; k++) { const pr = !!gp.buttons[4 + k]?.pressed; if (pr && !h.ab[k]) go(k === 0 ? stop + 1 : stop - 1); h.ab[k] = pr; }
    }
    if ((h.aiming || h.stickAim) && !activeAim) activeAim = h;
  }
  audio.endHover(); lab.poke(pokePts); lab.dj()?.poke?.(pokePts); roommix.poke(pokePts, clockT); rights.poke(pokePts);
  for (const b of buttons) b.setHover(hands.some(h => h.hover === b));
  if (activeAim && !busy) aimArc(activeAim); else { arc.visible = false; marker.visible = false; if (!activeAim) target.valid = false; }
  activeAimLast = activeAim;
}
let activeAimLast: Hand | null = null;

// ---------- desktop preview: drag to look, buttons / arrow keys to change stop ----------
let yaw = 0, pitch = 0, dragging = false, lx = 0, ly = 0, downX = 0, downY = 0;
function applyLook() { camera.rotation.set(pitch, yaw, 0, 'YXZ'); }
const mouseRay = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); raycaster.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera); raycaster.far = 10; return raycaster; };
canvas.addEventListener('pointerdown', e => { audio.resume(); if (!renderer.xr.isPresenting && audio.press('mouse', mouseRay(e))) { canvas.setPointerCapture(e.pointerId); return; }
  if (!renderer.xr.isPresenting && roommix.press('mouse', mouseRay(e))) { canvas.setPointerCapture(e.pointerId); return; }
  if (!renderer.xr.isPresenting && lab.kit()?.click(mouseRay(e))) return;
  if (!renderer.xr.isPresenting && lab.djPress('mouse', mouseRay(e))) { canvas.setPointerCapture(e.pointerId); return; } dragging = true; downX = lx = e.clientX; downY = ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointerup', e => {
  audio.release('mouse'); lab.djRelease('mouse');
  const wasOrb = roommix.release('mouse');
  if (!wasOrb && dragging && !renderer.xr.isPresenting && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
    const fl = roommix.pickFloor(mouseRay(e));
    if (fl) teleportTo(fl);
  }
  dragging = false;
});
canvas.addEventListener('pointermove', e => {
  if (!renderer.xr.isPresenting) {
    if (audio.dragging('mouse')) { audio.drag('mouse', mouseRay(e)); return; }
    if (roommix.dragging('mouse')) { roommix.drag('mouse', mouseRay(e)); return; }
    if (lab.djDragging('mouse')) { lab.djDrag('mouse', mouseRay(e)); return; }
    if (!dragging) { audio.beginHover(); audio.hoverWith(mouseRay(e)); roommix.hoverWith(mouseRay(e)); audio.endHover(); }
  }
  if (!dragging || renderer.xr.isPresenting) return; yaw += (e.clientX - lx) * 0.004; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - ly) * 0.004, -1.2, 1.2); lx = e.clientX; ly = e.clientY; applyLook(); });
$('prev').addEventListener('click', () => go(stop - 1));
$('next').addEventListener('click', () => go(stop + 1));
addEventListener('keydown', e => { if (lab.kit()?.key(e)) { e.preventDefault(); return; } if (roommix.onKeyDown(e)) { e.preventDefault(); return; } if (e.key === 'ArrowRight') go(stop + 1); if (e.key === 'ArrowLeft') go(stop - 1); });
addEventListener('keyup', e => roommix.onKeyUp(e));
btnRow.visible = false; // the in-world buttons are for the headset; desktop uses the HTML ones
renderer.xr.addEventListener('sessionstart', () => { audio.resume(); document.body.classList.add('in-vr'); btnRow.visible = true; });
renderer.xr.addEventListener('sessionend', () => { document.body.classList.remove('in-vr'); camera.position.set(0, 1.6, 0); btnRow.visible = false; placeAt(stop); });

// ---------- loop ----------
const timer = new THREE.Timer();
function frame(time?: number) {
  timer.update(time); const dt = Math.min(0.05, timer.getDelta()); clockT += dt;
  p = rampP();
  roomGroups.forEach((g, k) => { if (g.visible) roomUpdates[k]?.(p, clockT, dt); });
  syncMaterials();
  xrDt = dt;
  if (renderer.xr.isPresenting) xrInput();
  roommix.updateWalk(dt, rig, camera); audio.tick(clockT); lab.tick(clockT); roommix.tick(clockT, dt, camera); rights.tick(clockT, dt);
  renderer.render(scene, camera);
}

// ---------- boot ----------
boot()
  .then(() => {
    makeCards();
    started = true;
    placeAt(0);
    document.body.classList.add('ready');
    const vrBtn = VRButton.createButton(renderer, { optionalFeatures: ['hand-tracking'] });
    vrBtn.id = 'vrbutton'; document.body.appendChild(vrBtn);
    renderer.setAnimationLoop(frame);
    W.__timing!['interactive'] = Math.round(performance.now() - T0);
    // the rest of the label builds in the background, one room per idle slot
    (async () => { for (let i = 0; i < ROOMS.length; i++) { await new Promise(res => setTimeout(res, 120)); await buildRoom(i); } W.__allRoomsBuilt = true; W.__timing!['allRooms'] = Math.round(performance.now() - T0); })()
      .catch(e => showError('Could not build a room.', e));
    (window as unknown as { __audio: object }).__audio = audio;
    (window as unknown as { __lab: object }).__lab = lab;
    Object.defineProperty(window, '__dj', { get: () => lab.dj()?.api ?? null, configurable: true });
    (window as unknown as { __roommix: object }).__roommix = roommix;
    (window as unknown as { __rights: object }).__rights = rights;
    Object.defineProperty(window, '__drums', { get: () => lab.kit(), configurable: true });
    (window as unknown as { __vr: object }).__vr = {
      stops: STOPS.map(s => s.id), optStats,
      /** QA: jump to stop i with its arrival animation finished, draw one frame, and report render stats. */
      async still(i: number, settle = 30) {
        await ensureRooms(i); renderer.setAnimationLoop(null); placeAt(i); clockT += settle; p = rampP();
        roomGroups.forEach((g, k) => { if (g.visible) roomUpdates[k]?.(p, clockT, 0.016); }); roommix.tick(clockT, 0.016, camera); rights.tick(clockT, 0.016); syncMaterials();
        renderer.render(scene, camera);
        const r = renderer.info.render; return { stop: STOPS[i].id, p: +p.toFixed(3), calls: r.calls, triangles: r.triangles, points: r.points, lines: r.lines, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries };
      },
      heavy() {
        const out: { room: string; name: string; tris: number; inst: number; type: string }[] = [];
        roomGroups.forEach(g => { if (!g.visible) return; g.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return; const geo = m.geometry; const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3; const inst = (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1; out.push({ room: g.name, name: (m.name || m.parent?.name || '') + ' ' + ((m.material as THREE.Material).type), tris: tris * inst, inst, type: m.type }); }); });
        return out.sort((a, b) => b.tris - a.tris).slice(0, 12);
      },
      resume() { renderer.setAnimationLoop(frame); },
      /** QA: render one frame now and report draw calls + GPU memory (geometries / textures alive). */
      frameInfo() { renderer.render(scene, camera); const r = renderer.info; return { calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures }; },
      /** QA: screen pixel of a world point (THREE.Vector3-like). */
      toScreen(p: { x: number; y: number; z: number }) { const w = new THREE.Vector3(p.x, p.y, p.z).project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + (w.x + 1) / 2 * r.width, y: r.top + (1 - w.y) / 2 * r.height, onScreen: Math.abs(w.x) < 1 && Math.abs(w.y) < 1 && w.z < 1 }; },
      /** QA / desktop: turn the preview camera (degrees, relative to the stop's facing). */
      /** QA: turn the desktop camera to face a world point. */
      face(p: { x: number; y: number; z: number }) { const c = new THREE.Vector3(); camera.getWorldPosition(c); const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z; yaw = Math.atan2(-dx, -dz) - rig.rotation.y; pitch = Math.atan2(dy, Math.hypot(dx, dz)); applyLook(); rig.updateMatrixWorld(true); },
      look(yawDeg: number, pitchDeg: number) { yaw = yawDeg * Math.PI / 180; pitch = pitchDeg * Math.PI / 180; applyLook(); rig.updateMatrixWorld(true); },
      moveTo(x: number, y: number, z: number) { rig.position.set(x, y, z); rig.updateMatrixWorld(true); },
      /** QA: the THREE namespace's Vector3, for scripted stick swings. */
      vec: (x: number, y: number, z: number) => new THREE.Vector3(x, y, z),
      /** QA: screen pixel of an audio control, so tests click it through the real mouse-ray path. */
      ctlScreen(panel: 'mixer' | 'booth', id: string, fx = 0.5, fy = 0.5) { const w = audio.ctlWorld(panel, id, fx, fy).project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + (w.x + 1) / 2 * r.width, y: r.top + (1 - w.y) / 2 * r.height }; },
    };
  })
  .catch(err => showError('Could not load the scene.', err));
void v;
