// Playable drum kit for the control room (stop 4). Controllers are the sticks: a hit fires when the stick tip passes down
// through a pad; speed sets loudness. Sounds are synthesized once with OfflineAudioContext (no samples, no licenses),
// then each hit is one AudioBufferSource started right away on the audio clock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SONG } from './song';
import { wav, type Engine } from './engine';
import { loadVoices, type Voice } from './drumvoices';
import { Tap } from './tap';
import { Panel, bg, button, txt, rr, clock, levelColor, disposeTree, CREAM, GOLD } from './panel';

type V3 = [number, number, number];
export type PadId = Voice;
interface PadDef { id: Exclude<PadId, 'hihatOpen' | 'kick'>; x: number; y: number; d: number; r: number; tilt: number; pan: number; cymbal?: boolean }
/** Kit layout in kit space: you stand at the origin facing -z; x = right, y = height above the floor (standing kit). */
const PADS: PadDef[] = [
  { id: 'snare', x: -0.1, y: 0.92, d: 0.38, r: 0.16, tilt: 0.12, pan: -0.05 },
  { id: 'hihat', x: -0.42, y: 1.02, d: 0.36, r: 0.17, tilt: 0.1, pan: -0.45, cymbal: true },
  { id: 'tom1', x: -0.06, y: 1.08, d: 0.6, r: 0.12, tilt: 0.35, pan: -0.15 },
  { id: 'tom2', x: 0.22, y: 1.06, d: 0.58, r: 0.13, tilt: 0.35, pan: 0.2 },
  { id: 'crash', x: -0.44, y: 1.38, d: 0.66, r: 0.22, tilt: 0.3, pan: -0.5, cymbal: true },
  { id: 'ride', x: 0.5, y: 1.28, d: 0.56, r: 0.24, tilt: 0.25, pan: 0.5, cymbal: true },
];
const KICK = { x: 0.06, y: 0.28, d: 0.78, r: 0.28 };
export const KEYS: Record<string, PadId> = { ' ': 'kick', b: 'kick', f: 'snare', j: 'snare', h: 'hihat', g: 'hihatOpen', t: 'tom1', y: 'tom2', c: 'crash', r: 'ride' };
const STICK = 0.38;      // stick length past the controller
const MIN_SPEED = 0.35;  // m/s downward to count as a hit
const GUARD = 0.07;      // s: one swing = one hit

export function createDrumKit(scene: THREE.Scene, spot: { at: V3; look: V3 }, eng: Engine) {
  // ---------- placement: to your right at the control-room spot (two snap-turns right (90°) face it) ----------
  const fx = spot.look[0] - spot.at[0], fz = spot.look[2] - spot.at[2];
  const yawFwd = Math.atan2(-fx, -fz);                 // rig yaw on arrival (as main.ts computes it)
  const kit = new THREE.Group(); kit.name = 'drumkit'; kit.position.set(spot.at[0], 0, spot.at[2]); kit.rotation.y = yawFwd - THREE.MathUtils.degToRad(100);
  kit.visible = false; scene.add(kit);
  const padObj = PADS.map(p => { const n = new THREE.Vector3(0, Math.cos(p.tilt), Math.sin(p.tilt)); return { def: p, c: new THREE.Vector3(p.x, p.y, -p.d), n, cw: new THREE.Vector3(), nw: new THREE.Vector3() }; });

  // ---------- geometry: 4 merged meshes + 1 instanced hit-glow + 1 floor rug ----------
  const shells: THREE.BufferGeometry[] = [], heads: THREE.BufferGeometry[] = [], metals: THREE.BufferGeometry[] = [], chrome: THREE.BufferGeometry[] = [];
  const at = (g: THREE.BufferGeometry, pos: THREE.Vector3, rot: THREE.Euler) => g.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(1, 1, 1)));
  const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  for (const p of padObj) {
    const rot = new THREE.Euler(p.def.tilt, 0, 0);
    if (p.def.cymbal) metals.push(strip(at(new THREE.CylinderGeometry(p.def.r * 0.12, p.def.r, 0.012, 28, 1), p.c.clone(), rot)));
    else {
      const depth = p.def.id === 'snare' ? 0.14 : 0.2;
      const c2 = p.c.clone().addScaledVector(p.n, -depth / 2);
      shells.push(strip(at(new THREE.CylinderGeometry(p.def.r, p.def.r, depth, 24, 1, true), c2, rot)));
      heads.push(strip(at(new THREE.CircleGeometry(p.def.r, 24).rotateX(-Math.PI / 2), p.c.clone(), rot)));
    }
    chrome.push(strip(at(new THREE.CylinderGeometry(0.012, 0.012, p.c.y - 0.05, 6), new THREE.Vector3(p.c.x, (p.c.y - 0.05) / 2, p.c.z), new THREE.Euler())));
  }
  const kc = new THREE.Vector3(KICK.x, KICK.y, -KICK.d);
  shells.push(strip(at(new THREE.CylinderGeometry(KICK.r, KICK.r, 0.4, 28, 1, true), kc.clone(), new THREE.Euler(Math.PI / 2, 0, 0))));
  heads.push(strip(at(new THREE.CircleGeometry(KICK.r, 28), kc.clone().add(new THREE.Vector3(0, 0, 0.2)), new THREE.Euler())));
  chrome.push(strip(at(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), new THREE.Vector3(-0.42, 0.55, -0.36), new THREE.Euler()))); // hi-hat rod
  const mesh = (gs: THREE.BufferGeometry[], m: THREE.Material) => { const mm = new THREE.Mesh(mergeGeometries(gs), m); kit.add(mm); return mm; };
  mesh(shells, new THREE.MeshLambertMaterial({ color: '#8a1c2b', side: THREE.DoubleSide }));
  mesh(heads, new THREE.MeshLambertMaterial({ color: '#efe9dc', side: THREE.DoubleSide }));
  mesh(metals, new THREE.MeshLambertMaterial({ color: '#b8923f', emissive: '#1a1204', side: THREE.DoubleSide }));
  mesh(chrome, new THREE.MeshLambertMaterial({ color: '#b9bec6' }));
  const glow = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }), padObj.length + 1);
  glow.frustumCulled = false; kit.add(glow);
  const flash = new Array(padObj.length + 1).fill(0), m4 = new THREE.Matrix4(), col = new THREE.Color();
  const glowAt = (i: number) => { if (i < padObj.length) { const p = padObj[i]; m4.compose(p.c.clone().addScaledVector(p.n, 0.012), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.def.tilt, 0, 0)), new THREE.Vector3(p.def.r, 1, p.def.r)); } else m4.compose(kc.clone().add(new THREE.Vector3(0, 0, 0.205)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(KICK.r, 1, KICK.r)); glow.setMatrixAt(i, m4); };
  for (let i = 0; i < flash.length; i++) { glowAt(i); glow.setColorAt(i, col.set(0)); }

  // ---------- audio ----------
  let bufs: Partial<Record<PadId, AudioBuffer>> = {}, bus: GainNode | null = null, busAn: AnalyserNode | null = null, pans: Partial<Record<PadId, StereoPannerNode>> = {};
  let ready: Promise<void> | null = null, level = 0; const lastHat: { src: AudioBufferSourceNode | null } = { src: null };
  function load() {
    if (ready) return ready; const ctx = eng.ensureCtx();
    bus = ctx.createGain(); bus.gain.value = 0.9; busAn = ctx.createAnalyser(); busAn.fftSize = 2048; bus.connect(busAn); busAn.connect(eng.master);
    const pan = (id: PadId, v: number) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(bus!); pans[id] = p; };
    for (const p of PADS) pan(p.id, p.pan); pan('kick', 0); pan('hihatOpen', -0.45);
    ready = loadVoices().then(v => { if (disposed) return; bufs = v; stats.loaded = true; dp.dirty = true; });
    return ready;
  }
  const stats = { loaded: false, hits: 0, last: '' as string, lastVel: 0, byPad: {} as Record<string, number> };
  /** Play a pad now. vel 0..1. */
  function hit(id: PadId, vel: number) {
    const ctx = eng.ctx; if (!ctx || !bus) return; const b = bufs[id]; if (!b) return; eng.resume();
    if ((id === 'hihat' || id === 'hihatOpen') && lastHat.src) { try { lastHat.src.stop(ctx.currentTime + 0.01); } catch { /* */ } lastHat.src = null; } // closing the hat chokes it
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 0.12 + 0.88 * Math.pow(Math.min(1, Math.max(0, vel)), 1.4);
    s.connect(g); g.connect(pans[id]!); s.start(0); s.onended = () => g.disconnect();
    if (id === 'hihat' || id === 'hihatOpen') lastHat.src = s;
    const k = id === 'kick' ? padObj.length : padObj.findIndex(p => p.def.id === (id === 'hihatOpen' ? 'hihat' : id)); if (k >= 0) flash[k] = Math.max(flash[k], 0.4 + 0.6 * vel);
    stats.hits++; stats.last = id; stats.lastVel = +vel.toFixed(2); stats.byPad[id] = (stats.byPad[id] || 0) + 1;
  }

  // ---------- sticks (controllers) ----------
  const hands: { tip: THREE.Vector3; prev: THREE.Vector3; has: boolean; guard: Record<string, number>; stick: THREE.Mesh | null; kickBtn: boolean; open: boolean; source: XRInputSource | null }[] =
    [0, 1].map(() => ({ tip: new THREE.Vector3(), prev: new THREE.Vector3(), has: false, guard: {}, stick: null, kickBtn: false, open: false, source: null }));
  const stickGeo = new THREE.CylinderGeometry(0.006, 0.009, STICK, 6).rotateX(Math.PI / 2).translate(0, 0, -STICK / 2), stickMat = new THREE.MeshLambertMaterial({ color: '#e2c79a' });
  function attach(i: number, ctrl: THREE.Object3D) { const m = new THREE.Mesh(stickGeo, stickMat); m.visible = false; ctrl.add(m); hands[i].stick = m; }
  function pulse(src: XRInputSource | null, v: number) {
    const gp = src?.gamepad as (Gamepad & { hapticActuators?: { pulse?: (v: number, ms: number) => Promise<boolean> }[] }) | undefined; if (!gp) return;
    try { const h = gp.hapticActuators && gp.hapticActuators[0]; if (h && h.pulse) { void h.pulse(0.3 + 0.7 * v, 25); return; }
      const va = (gp as unknown as { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<string> } }).vibrationActuator; if (va && va.playEffect) void va.playEffect('dual-rumble', { duration: 25, strongMagnitude: 0.3 + 0.7 * v, weakMagnitude: 0.3 + 0.7 * v }); } catch { /* no haptics */ }
  }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), seg = new THREE.Vector3();
  /** Core hit test: stick tip went from prev to tip (world) in dt seconds. Returns the pad hit, if any. */
  function step(i: number, prev: THREE.Vector3, tip: THREE.Vector3, dt: number, now: number): { pad: PadId; vel: number } | null {
    kit.updateMatrixWorld();
    for (const p of padObj) {
      p.cw.copy(p.c).applyMatrix4(kit.matrixWorld); p.nw.copy(p.n).transformDirection(kit.matrixWorld);
      const s0 = tmpA.copy(prev).sub(p.cw).dot(p.nw), s1 = tmpB.copy(tip).sub(p.cw).dot(p.nw);
      if (!(s0 > 0 && s1 <= 0) || s0 > 0.25) continue;               // must cross the pad plane going down
      const speed = (s0 - s1) / Math.max(dt, 1e-3); if (speed < MIN_SPEED) continue;
      const u = s0 / (s0 - s1); seg.copy(prev).lerp(tip, u).sub(p.cw); const lateral = seg.addScaledVector(p.nw, -seg.dot(p.nw)).length();
      if (lateral > p.def.r * 1.15) continue;
      const g = hands[i].guard; if (now - (g[p.def.id] || -1) < GUARD) continue; g[p.def.id] = now;
      const vel = THREE.MathUtils.clamp((speed - MIN_SPEED) / 3.2, 0.05, 1);
      const id: PadId = p.def.id === 'hihat' && hands.some(h => h.open) ? 'hihatOpen' : p.def.id;
      hit(id, vel); pulse(hands[i].source, vel); return { pad: id, vel };
    }
    return null;
  }
  function stickFrame(i: number, ctrl: THREE.Object3D, source: XRInputSource | null, dt: number, now: number) {
    const h = hands[i]; h.source = source; if (!kit.visible || !source || source.hand) { h.has = false; if (h.stick) h.stick.visible = false; return; }
    if (h.stick) h.stick.visible = true;
    ctrl.updateMatrixWorld(); h.tip.set(0, 0, -STICK).applyMatrix4(ctrl.matrixWorld);
    if (h.has) step(i, h.prev, h.tip, dt, now); h.prev.copy(h.tip); h.has = true;
    // kick: thumbstick click (either hand) or grip on the right hand. left grip held = hi-hat open (like lifting the pedal)
    const gp = source.gamepad; if (!gp) return;
    const right = source.handedness !== 'left', grip = !!gp.buttons[1]?.pressed, stick = !!gp.buttons[3]?.pressed;
    const k = stick || (right && grip); if (k && !h.kickBtn) { hit('kick', 0.9); pulse(source, 0.6); } h.kickBtn = k;
    h.open = !right && grip;
  }

  // ---------- 2D: keys + mouse click on pads ----------
  function rayPad(rc: THREE.Raycaster): PadId | null {
    kit.updateMatrixWorld(); let best: { d: number; id: PadId } | null = null;
    for (const p of padObj) {
      p.cw.copy(p.c).applyMatrix4(kit.matrixWorld); p.nw.copy(p.n).transformDirection(kit.matrixWorld);
      const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(p.nw, p.cw), q = rc.ray.intersectPlane(pl, new THREE.Vector3());
      if (q && q.distanceTo(p.cw) < p.def.r * 1.1) { const d = q.distanceTo(rc.ray.origin); if (!best || d < best.d) best = { d, id: p.def.id }; }
    }
    const ks = new THREE.Sphere(kc.clone().applyMatrix4(kit.matrixWorld), KICK.r); const kq = rc.ray.intersectSphere(ks, new THREE.Vector3());
    if (kq) { const d = kq.distanceTo(rc.ray.origin); if (!best || d < best.d) best = { d, id: 'kick' }; }
    return best ? best.id : null;
  }

  // ---------- drum recorder panel (above the kit) ----------
  type St = 'idle' | 'countin' | 'recording' | 'playing';
  const rec = { state: 'idle' as St, startAt: 0, t0: 0, tRec: 0, takeN: 0, take: null as Float32Array[] | null, msg: '', lastWav: null as null | { name: string; bytes: number; seconds: number; rate: number } };
  let tap: Tap | null = null, tapReady: Promise<Tap> | null = null, disposed = false;
  function ensureTap() { if (!tapReady) { tapReady = Tap.create(eng.ensureCtx(), busAn!).then(t => (tap = t)); tapReady.catch(() => { tapReady = null; }); } return tapReady; }
  const dp = new Panel(1024, 420, 0.72, 1, drawPanel);
  const idle = () => rec.state === 'idle', has = () => !!rec.take && idle();
  dp.ctls.push(
    { id: 'drec', kind: 'button', x: 30, y: 140, w: 230, h: 66, enabled: () => rec.state !== 'playing', onPress: () => { void recPress(); } },
    { id: 'dplay', kind: 'button', x: 272, y: 140, w: 250, h: 66, enabled: has, onPress: playTake },
    { id: 'dstop', kind: 'button', x: 534, y: 140, w: 150, h: 66, enabled: () => !idle(), onPress: () => { void stopAll(); } },
    { id: 'dsave', kind: 'button', x: 696, y: 140, w: 298, h: 66, enabled: has, onPress: saveWav },
    { id: 'dstart-', kind: 'button', x: 130, y: 232, w: 100, h: 54, enabled: idle, onPress: () => { rec.startAt = Math.max(0, rec.startAt - 10); dp.dirty = true; } },
    { id: 'dstart+', kind: 'button', x: 330, y: 232, w: 100, h: 54, enabled: idle, onPress: () => { rec.startAt = Math.min(Math.max(0, eng.duration - 10), rec.startAt + 10); dp.dirty = true; } },
    { id: 'kitdown', kind: 'button', x: 620, y: 232, w: 120, h: 54, onPress: () => setHeight(kit.position.y - 0.05) },
    { id: 'kitup', kind: 'button', x: 874, y: 232, w: 120, h: 54, onPress: () => setHeight(kit.position.y + 0.05) },
  );
  function setHeight(y: number) { kit.position.y = THREE.MathUtils.clamp(y, -0.3, 0.3); placePanel(); dp.dirty = true; }
  function status(): [string, string] {
    if (rec.msg) return [rec.msg, CREAM];
    if (!stats.loaded) return ['Tuning the drums…', CREAM];
    if (rec.state === 'countin' && eng.ctx) { const n = 4 - Math.floor((eng.ctx.currentTime - rec.t0) / (60 / SONG.bpm)); return ['Count-in… ' + Math.max(1, n), GOLD]; }
    if (rec.state === 'recording') return ['● Recording drums ' + clock(eng.position() - rec.startAt) + ' · REC again to stop', '#ff4a3d'];
    if (rec.state === 'playing') return ['Playing your drum take with the song', GOLD];
    if (rec.take) return ['Drum take ' + rec.takeN + ' ready · it\'s also on the mixer (DRUM TAKE)', CREAM];
    return ['Hit the pads with your controllers · kick = grip (right) or stick click', CREAM];
  }
  function drawPanel(p: Panel) {
    const g = p.g; bg(p, 'DRUM KIT · RECORD A TAKE', SONG.title);
    const [m, c] = status(); txt(g, m, p.W / 2, 100, '400 28px Outfit', c, 'center');
    const ct = (id: string) => p.ctls.find(x => x.id === id)!; const busy = rec.state === 'countin' || rec.state === 'recording';
    button(p, ct('drec'), busy ? '■ STOP REC' : '● REC', { color: '#ff4a3d', on: busy }); button(p, ct('dplay'), '▶ PLAY TAKE'); button(p, ct('dstop'), '■ STOP'); button(p, ct('dsave'), '⤓ SAVE WAV');
    txt(g, 'START', 30, 259, '400 22px Cinzel', GOLD); button(p, ct('dstart-'), '−10s'); button(p, ct('dstart+'), '+10s'); txt(g, clock(rec.startAt), 280, 259, '400 28px Outfit', CREAM, 'center');
    txt(g, 'KIT', 470, 259, '400 22px Cinzel', GOLD); button(p, ct('kitdown'), '▼'); button(p, ct('kitup'), '▲');
    txt(g, (kit.position.y >= 0 ? '+' : '') + Math.round(kit.position.y * 100) + ' cm', 807, 259, '400 26px Outfit', CREAM, 'center');
    txt(g, 'LEVEL', 30, 330, '400 22px Cinzel', GOLD); g.fillStyle = '#000'; rr(g, 130, 316, 864, 28, 6); g.fill();
    txt(g, '2D keys: Space kick · F snare · H hat · G open hat · T Y toms · C crash · R ride', p.W / 2, 382, '400 20px Outfit', 'rgba(245,240,232,0.6)', 'center');
  }
  function placePanel() { const pos = new THREE.Vector3(0.05, 1.72 + kit.position.y, -1.0); dp.mesh.position.copy(pos); dp.mesh.rotation.set(0.18, 0, 0); }
  kit.add(dp.mesh); placePanel();
  function click(t: number, accent: boolean) { const ctx = eng.ctx!, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = accent ? 1500 : 1000; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.1); }
  async function recPress() {
    if (rec.state === 'countin' || rec.state === 'recording') { await finish(); return; }
    eng.resume(); rec.msg = '';
    if (eng.loadState !== 'ready' || !stats.loaded) { rec.msg = 'Still loading, try again in a moment'; void eng.load(); dp.dirty = true; return; }
    try { await ensureTap(); } catch (e) { rec.msg = 'Recording is not supported here: ' + ((e as Error).message || e); dp.dirty = true; return; }
    const ctx = eng.ctx!, beat = 60 / SONG.bpm; rec.t0 = ctx.currentTime + 0.15; rec.tRec = rec.t0 + 4 * beat;
    for (let k = 0; k < 4; k++) click(rec.t0 + k * beat, k === 0);
    eng.setTakeOff(true); eng.startAt(rec.tRec, rec.startAt);
    tap!.start(rec.tRec);
    rec.state = 'countin'; dp.dirty = true;
  }
  async function finish() {
    tap?.stop(); eng.stop(); eng.setTakeOff(false); rec.state = 'idle'; dp.dirty = true;
    if (!tap) return; const [L, Rr] = await tap.collect(); if (disposed) return; const ctx = eng.ctx!;
    if (L.length < ctx.sampleRate * 0.3) { rec.msg = 'That take was too short, REC to try again'; dp.dirty = true; return; }
    rec.take = [L, Rr]; rec.takeN++;
    const buf = ctx.createBuffer(2, L.length, ctx.sampleRate); buf.getChannelData(0).set(L); buf.getChannelData(1).set(Rr); eng.setTake(buf, rec.startAt);
    dp.dirty = true;
  }
  async function stopAll() { if (rec.state === 'countin' || rec.state === 'recording') { await finish(); return; } eng.stop(); rec.state = 'idle'; dp.dirty = true; }
  function playTake() { if (!rec.take || eng.loadState !== 'ready') return; rec.msg = ''; eng.resume(); eng.setTakeOff(false); eng.startAt(eng.ctx!.currentTime + 0.1, rec.startAt); rec.state = 'playing'; dp.dirty = true; }
  function saveWav() {
    if (!rec.take || !eng.ctx) return; const rate = eng.ctx.sampleRate, blob = wav(rec.take, rate), name = 'mesa-nights_' + SONG.slug + '_drums_take' + rec.takeN + '.wav';
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    rec.lastWav = { name, bytes: blob.size, seconds: rec.take[0].length / rate, rate }; rec.msg = 'Saved ' + name + ' to Downloads'; dp.dirty = true;
  }

  let meterT = 0;
  return {
    kit, panel: dp, stats, rec, hands, attach, stickFrame, step, hit,
    /** Switched off on the lab wall: free meshes, textures, sticks, audio nodes. */
    dispose() {
      disposed = true; if (rec.state === 'countin' || rec.state === 'recording') { tap?.stop(); eng.stop(); eng.setTakeOff(false); }
      tap?.dispose(); tap = null; for (const k in pans) pans[k as PadId]!.disconnect(); bus?.disconnect(); busAn?.disconnect(); lastHat.src = null;
      dp.dispose(); disposeTree(kit); for (const h of hands) { if (h.stick) h.stick.parent?.remove(h.stick); h.stick = null; } stickGeo.dispose(); stickMat.dispose();
    },
    setStop(id: string) { kit.visible = id === 'studio'; dp.mesh.visible = kit.visible; if (kit.visible) void load(); else { if (rec.state !== 'idle') void stopAll(); hands.forEach(h => { h.has = false; if (h.stick) h.stick.visible = false; }); } },
    /** 2D: keyboard pads (only at the drum stop). Returns true if handled. */
    key(e: KeyboardEvent) { if (!kit.visible || e.repeat || e.ctrlKey || e.metaKey) return false; const id = KEYS[e.key.toLowerCase()]; if (!id) return false; void load(); hit(id, 0.85); return true; },
    click(rc: THREE.Raycaster) { if (!kit.visible) return false; const id = rayPad(rc); if (!id) return false; hit(id === 'hihat' && hands.some(h => h.open) ? 'hihatOpen' : id, 0.85); return true; },
    level: () => level,
    tap(id: string) { const c = dp.ctls.find(x => x.id === id); if (!c) throw new Error('no ctl ' + id); eng.resume(); if (c.enabled && !c.enabled()) return false; c.onPress?.(); return true; },
    ctlWorld(id: string) { const c = dp.ctls.find(x => x.id === id)!; return dp.worldAt(c.x + c.w / 2, c.y + c.h / 2); },
    /** World-space centre + normal of a pad (QA: scripted stick swings). */
    padWorld(id: string) { kit.updateMatrixWorld(); const p = padObj.find(x => x.def.id === id)!; return { c: p.c.clone().applyMatrix4(kit.matrixWorld), n: p.n.clone().transformDirection(kit.matrixWorld) }; },
    padScreenWorld(id: string) { kit.updateMatrixWorld(); if (id === 'kick') return kc.clone().add(new THREE.Vector3(0, 0, 0.2)).applyMatrix4(kit.matrixWorld); return padObj.find(x => x.def.id === id)!.c.clone().applyMatrix4(kit.matrixWorld); },
    tick(now: number) {
      if (!kit.visible) return;
      if (rec.state === 'countin' && eng.ctx && eng.ctx.currentTime >= rec.tRec) { rec.state = 'recording'; dp.dirty = true; }
      if (rec.state === 'recording' && !eng.playing) void finish();
      if (rec.state === 'playing' && !eng.playing) { rec.state = 'idle'; dp.dirty = true; }
      let any = false; for (let i = 0; i < flash.length; i++) { if (flash[i] > 0) { flash[i] = Math.max(0, flash[i] - 0.06); glow.setColorAt(i, col.set(GOLD).multiplyScalar(flash[i] * 0.8)); any = true; } }
      if (any && glow.instanceColor) glow.instanceColor.needsUpdate = true;
      if (now - meterT > 0.05 && busAn) { meterT = now; const a = new Float32Array(2048); busAn.getFloatTimeDomainData(a); let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); level = Math.max(m, level * 0.8); dp.bar(0, 132, 318, 860 * Math.min(1, level), 24, levelColor(Math.min(1, level))); dp.commitBars(); }
      if (rec.state !== 'idle') dp.dirty = true;
      dp.redraw(now, rec.state !== 'idle' ? 0.25 : 0.06);
    },
  };
}
export type DrumKit = ReturnType<typeof createDrumKit>;
