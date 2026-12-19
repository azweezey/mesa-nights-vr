// MUSIC LAB wall in the control room (stop 4): named switches that turn tools on and off. Each tool is its own lazily
// loaded chunk (dynamic import), and builds its meshes, textures and audio nodes only while switched on; switching it
// off disposes all of it. All tools run on one shared transport locked to the song, and feed the mixer's LAB strip.
import * as THREE from 'three';
import { SONG } from '../audio/song';
import { wav } from '../audio/engine';
import { Tap } from '../audio/tap';
import { Panel, bg, button, txt, rr, clock, CREAM, GOLD, NIGHT } from '../audio/panel';
import type { StudioAudio } from '../audio/studio';
import type { DrumKit } from '../audio/drums';
import type { LabCtx, LabTool, Transport } from './common';

type V3 = [number, number, number];
type ToolId = 'songmaker' | 'rhythm' | 'chords' | 'spectrogram' | 'drums' | 'guitar' | 'dj';
interface SwitchDef { id: ToolId; label: string[]; soon?: boolean; slot?: [number, number] }
const SWITCHES: SwitchDef[] = [
  { id: 'songmaker', label: ['SONG', 'MAKER'], slot: [0, -0.95] },
  { id: 'rhythm', label: ['RHYTHM'], slot: [-0.92, -0.82] },
  { id: 'chords', label: ['CHORDS', '& ARPS'], slot: [0.92, -0.82] },
  { id: 'spectrogram', label: ['SPECTRO-', 'GRAM'], slot: [-1.05, -0.42] },
  { id: 'drums', label: ['DRUM', 'KIT'] },
  { id: 'guitar', label: ['GUITAR'], soon: true },
  { id: 'dj', label: ['DJ', 'DECKS'] },
];
// one dynamic import per tool: Vite emits each as its own chunk, fetched the first time its switch goes on
const LOADERS: Record<string, () => Promise<{ create(c: LabCtx): LabTool }>> = {
  songmaker: () => import('./songmaker'), rhythm: () => import('./rhythm'), chords: () => import('./chords'), spectrogram: () => import('./spectrogram'),
};
const TW = 150, TX = 24, WALL_W = 3.0;

export function createLabWall(scene: THREE.Scene, spot: { at: V3; look: V3 }, audio: StudioAudio) {
  const eng = audio.engine;
  // the wall you face after two snap-turns LEFT (90°) from the control-room arrival view
  const fx = spot.look[0] - spot.at[0], fz = spot.look[2] - spot.at[2];
  const root = new THREE.Group(); root.name = 'labwall'; root.position.set(spot.at[0], 0, spot.at[2]); root.rotation.y = Math.atan2(-fx, -fz) + Math.PI / 2; root.visible = false; scene.add(root);
  const backing = new THREE.Mesh(new THREE.BoxGeometry(WALL_W + 0.12, 1.12, 0.06), new THREE.MeshLambertMaterial({ color: '#141824' }));
  backing.position.set(0, 1.95, -1.64); root.add(backing);

  // ---------------- shared transport (song-locked 16th notes) ----------------
  const stepDur = 60 / SONG.bpm / 4, fns = new Set<(s: number, t: number) => void>();
  let labPlaying = false, labAnchor = 0, suspended = false, nextStep = -1, lastAnchor = NaN, timer: number | null = null;
  const log: { step: number; time: number; anchor: number }[] = [];
  const anchor = () => (eng.playing ? eng.startCtx - eng.offset : labAnchor);
  const running = () => !suspended && (eng.playing || labPlaying);
  function pump() {
    const ctx = eng.ctx; if (!ctx || !running()) { nextStep = -1; return; }
    const a = anchor(); if (a !== lastAnchor || nextStep < 0) { lastAnchor = a; nextStep = Math.max(0, Math.ceil((ctx.currentTime + 0.005 - a) / stepDur)); }
    const horizon = ctx.currentTime + 0.12;
    while (a + nextStep * stepDur < horizon) { const t = a + nextStep * stepDur; for (const f of fns) f(nextStep, t); log.push({ step: nextStep, time: t, anchor: a }); if (log.length > 64) log.shift(); nextStep++; }
  }
  const transport: Transport = {
    bpm: SONG.bpm, stepDur,
    on(fn) { fns.add(fn); return () => { fns.delete(fn); }; },
    running,
    currentStep() { const ctx = eng.ctx; if (!ctx || !running()) return -1; const s = Math.floor((ctx.currentTime - anchor()) / stepDur); return s < 0 ? -1 : s; },
  };
  function syncTimer() { const need = Object.values(tools).some(t => t.status !== 'off' && t.id !== 'drums'); if (need && timer === null) timer = setInterval(pump, 25) as unknown as number; if (!need && timer !== null) { clearInterval(timer); timer = null; labPlaying = false; } }

  // ---------------- tools ----------------
  interface ToolState { id: ToolId; status: 'off' | 'loading' | 'on'; gen: number; tool: LabTool | null; group: THREE.Group | null; out: GainNode | null; kit: DrumKit | null; error: string }
  const tools = {} as Record<ToolId, ToolState>;
  for (const s of SWITCHES) tools[s.id] = { id: s.id, status: 'off', gen: 0, tool: null, group: null, out: null, kit: null, error: '' };
  const ctrls: (THREE.Object3D | null)[] = [null, null];
  const labToolsOn = () => SWITCHES.some(s => s.id !== 'drums' && tools[s.id].status === 'on');
  function refreshLab() { eng.setLabActive(labToolsOn() || rec.state === 'playing'); syncTimer(); wall.dirty = true; leds(); }

  async function turnOn(id: ToolId) {
    const st = tools[id], def = SWITCHES.find(s => s.id === id)!; if (def.soon || st.status !== 'off') return;
    const gen = ++st.gen; st.status = 'loading'; st.error = ''; wall.dirty = true; eng.resume();
    try {
      if (id === 'dj') {
        // DJ DECKS: its own chunk + the Bob turntable GLB, a booth placed in the room (not on the wall)
        const mod = await import('./dj'); if (st.gen !== gen) return;
        st.tool = await mod.create({ eng, scene, addPanel: audio.addPanel, removePanel: audio.removePanel, active: () => st.gen === gen });
        if (st.gen !== gen) { st.tool.dispose(); st.tool = null; return; }
      } else if (id === 'drums') {
        const mod = await import('../audio/drums'); if (st.gen !== gen) return;
        const kit = mod.createDrumKit(scene, spot, eng); ctrls.forEach((c, i) => c && kit.attach(i, c)); audio.addPanel(kit.panel); kit.setStop(root.visible ? 'studio' : '');
        st.kit = kit;
      } else {
        const mod = await LOADERS[id](); if (st.gen !== gen) return;
        const ctx = eng.ensureCtx(), out = ctx.createGain(); out.connect(eng.lab!.gain);
        const group = new THREE.Group(); const [x, z] = def.slot!; group.position.set(x, 1.12, z); group.rotation.set(-0.32, Math.atan2(-x, -z), 0, 'YXZ'); root.add(group);
        st.out = out; st.group = group;
        st.tool = mod.create({ eng, ctx, transport, out, group, addPanel: audio.addPanel, removePanel: audio.removePanel });
      }
      st.status = 'on';
    } catch (e) { st.status = 'off'; st.error = 'could not load'; console.warn('lab tool', id, e); }
    refreshLab();
  }
  function turnOff(id: ToolId) {
    const st = tools[id]; if (st.status === 'off') return; st.gen++;
    if (st.kit) { audio.removePanel(st.kit.panel); st.kit.dispose(); st.kit = null; }
    if (st.tool) { st.tool.dispose(); st.tool = null; }
    if (st.out) { st.out.disconnect(); st.out = null; }
    if (st.group) { root.remove(st.group); st.group = null; }
    st.status = 'off'; refreshLab();
  }
  const toggle = (id: ToolId, on?: boolean) => { const want = on ?? tools[id].status === 'off'; if (want) return turnOn(id); turnOff(id); return Promise.resolve(); };

  // ---------------- lab recorder (shared Tap, same flow as the drum kit) ----------------
  const rec = { state: 'idle' as 'idle' | 'countin' | 'recording' | 'playing', startAt: 0, t0: 0, tRec: 0, takeN: 0, take: null as Float32Array[] | null, msg: '', lastWav: null as null | { name: string; bytes: number; seconds: number } };
  let tap: Tap | null = null, takeSrc: AudioBufferSourceNode | null = null;
  function click(t: number, accent: boolean) { const ctx = eng.ctx!, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = accent ? 1500 : 1000; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.1); }
  async function recPress() {
    if (rec.state === 'countin' || rec.state === 'recording') { await finishRec(); return; }
    rec.msg = ''; eng.resume();
    if (!labToolsOn()) { rec.msg = 'Switch on a tool first'; wall.dirty = true; return; }
    if (eng.loadState !== 'ready') { rec.msg = 'The song is still loading'; void eng.load(); wall.dirty = true; return; }
    const ctx = eng.ctx!; try { tap = await Tap.create(ctx, eng.lab!.an); } catch (e) { rec.msg = 'Recording not supported: ' + ((e as Error).message || e); wall.dirty = true; return; }
    const beat = 60 / SONG.bpm; rec.t0 = ctx.currentTime + 0.15; rec.tRec = rec.t0 + 4 * beat; for (let k = 0; k < 4; k++) click(rec.t0 + k * beat, k === 0);
    eng.startAt(rec.tRec, rec.startAt); tap.start(rec.tRec); rec.state = 'countin'; wall.dirty = true;
  }
  async function finishRec() {
    const t = tap; tap = null; if (!t) return; t.stop(); eng.stop(); rec.state = 'idle'; wall.dirty = true;
    const [L, R] = await t.collect(); t.dispose();
    if (L.length < (eng.ctx!.sampleRate) * 0.3) { rec.msg = 'That take was too short'; wall.dirty = true; return; }
    rec.take = [L, R]; rec.takeN++; rec.msg = ''; wall.dirty = true;
  }
  function stopTake() { if (takeSrc) { takeSrc.onended = null; try { takeSrc.stop(); } catch { /* */ } takeSrc.disconnect(); takeSrc = null; } suspended = false; }
  function playTake() {
    if (!rec.take || eng.loadState !== 'ready') return; const ctx = eng.ctx!; eng.resume(); stopTake();
    const b = ctx.createBuffer(2, rec.take[0].length, ctx.sampleRate); b.getChannelData(0).set(rec.take[0]); b.getChannelData(1).set(rec.take[1]);
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(eng.lab!.gain); takeSrc = s; suspended = true; rec.state = 'playing'; refreshLab();
    const t = ctx.currentTime + 0.1; eng.startAt(t, rec.startAt); s.start(t);
    s.onended = () => { if (takeSrc === s) { stopTake(); eng.stop(); rec.state = 'idle'; refreshLab(); } };
  }
  async function stopAll() { if (rec.state === 'countin' || rec.state === 'recording') { await finishRec(); return; } stopTake(); eng.stop(); labPlaying = false; rec.state = 'idle'; refreshLab(); }
  function saveWav() {
    if (!rec.take || !eng.ctx) return; const blob = wav(rec.take, eng.ctx.sampleRate), name = 'mesa-nights_' + SONG.slug + '_lab_take' + rec.takeN + '.wav';
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    rec.lastWav = { name, bytes: blob.size, seconds: rec.take[0].length / eng.ctx.sampleRate }; rec.msg = 'Saved ' + name; wall.dirty = true;
  }

  // ---------------- the wall panel ----------------
  const wall = new Panel(1536, 560, WALL_W, SWITCHES.length, drawWall);
  wall.mesh.position.set(0, 1.95, -1.6); root.add(wall.mesh); audio.addPanel(wall);
  const swRect = (i: number) => ({ x: TX + i * TW + 36, y: 196, w: TW - 72 - 6, h: 190 });
  SWITCHES.forEach((s, i) => { const r = swRect(i); wall.ctls.push({ id: 'sw-' + s.id, kind: 'button', x: TX + i * TW, y: 84, w: TW - 6, h: 420, enabled: () => !s.soon, onPress: () => { void toggle(s.id); } }); void r; });
  const RX = 1100, RW = 200;
  const busyRec = () => rec.state === 'countin' || rec.state === 'recording';
  wall.ctls.push(
    { id: 'lab-play', kind: 'button', x: RX, y: 96, w: RW, h: 70, enabled: () => labToolsOn() && rec.state === 'idle', onPress: () => { const ctx = eng.ensureCtx(); eng.resume(); if (labPlaying || eng.playing) { labPlaying = false; eng.stop(); } else { labAnchor = ctx.currentTime + 0.08; labPlaying = true; } wall.dirty = true; } },
    { id: 'lab-rec', kind: 'button', x: RX + RW + 12, y: 96, w: RW, h: 70, enabled: () => rec.state !== 'playing', onPress: () => { void recPress(); } },
    { id: 'lab-take', kind: 'button', x: RX, y: 180, w: RW, h: 70, enabled: () => !!rec.take && rec.state === 'idle', onPress: playTake },
    { id: 'lab-stop', kind: 'button', x: RX + RW + 12, y: 180, w: RW, h: 70, onPress: () => { void stopAll(); } },
    { id: 'lab-save', kind: 'button', x: RX, y: 264, w: RW * 2 + 12, h: 70, enabled: () => !!rec.take && rec.state === 'idle', onPress: saveWav },
    { id: 'lab-start-', kind: 'button', x: RX + 92, y: 350, w: 96, h: 56, enabled: () => rec.state === 'idle', onPress: () => { rec.startAt = Math.max(0, rec.startAt - 10); wall.dirty = true; } },
    { id: 'lab-start+', kind: 'button', x: RX + 316, y: 350, w: 96, h: 56, enabled: () => rec.state === 'idle', onPress: () => { rec.startAt = Math.min(Math.max(0, eng.duration - 10), rec.startAt + 10); wall.dirty = true; } },
  );
  function drawWall(p: Panel) {
    const g = p.g; bg(p, 'MESA NIGHTS · MUSIC LAB', SONG.title + ' · ' + SONG.bpm + ' bpm');
    SWITCHES.forEach((s, i) => {
      const st = tools[s.id], on = st.status === 'on', loading = st.status === 'loading', x = TX + i * TW, cx = x + (TW - 6) / 2, hov = p.hover === 'sw-' + s.id && !s.soon;
      g.globalAlpha = s.soon ? 0.35 : 1;
      rr(g, x, 84, TW - 6, 420, 16); g.fillStyle = on ? 'rgba(245,197,107,0.16)' : 'rgba(255,255,255,0.04)'; g.fill(); g.lineWidth = hov ? 5 : 2; g.strokeStyle = hov ? GOLD : 'rgba(245,197,107,0.35)'; g.stroke();
      s.label.forEach((l, k) => txt(g, l, cx, 122 + k * 36, '400 ' + (l.length > 7 ? 24 : 28) + 'px Cinzel', on ? GOLD : CREAM, 'center'));
      const r = swRect(i); rr(g, r.x, r.y, r.w, r.h, 18); g.fillStyle = '#05060c'; g.fill(); g.lineWidth = 4; g.strokeStyle = on ? GOLD : '#3a3f55'; g.stroke();
      const ky = on || loading ? r.y + 10 : r.y + r.h - 90; rr(g, r.x + 8, ky, r.w - 16, 80, 12); g.fillStyle = on ? GOLD : loading ? '#8a7a4a' : '#5a6078'; g.fill();
      for (let k = 0; k < 3; k++) { g.fillStyle = on ? 'rgba(5,8,20,0.35)' : 'rgba(255,255,255,0.15)'; g.fillRect(r.x + 18, ky + 22 + k * 16, r.w - 36, 5); }
      txt(g, s.soon ? 'COMING' : loading ? 'LOADING' : on ? 'ON' : 'OFF', cx, 452, '400 24px Cinzel', on ? GOLD : CREAM, 'center');
      if (s.soon) txt(g, 'SOON', cx, 480, '400 24px Cinzel', CREAM, 'center');
      if (st.error) txt(g, st.error, cx, 480, '400 18px Outfit', '#ff4a3d', 'center');
      if (s.id === 'drums' && on) txt(g, 'turn right ↻', cx, 480, '400 18px Outfit', CREAM, 'center');
      g.globalAlpha = 1;
    });
    g.fillStyle = 'rgba(245,197,107,0.3)'; g.fillRect(RX - 22, 84, 2, 420);
    const ct = (id: string) => p.ctls.find(c => c.id === id)!;
    const playing = labPlaying || eng.playing;
    button(p, ct('lab-play'), playing ? '■ STOP' : '▶ PLAY', { on: playing }); button(p, ct('lab-rec'), busyRec() ? '■ STOP REC' : '● REC', { color: '#ff4a3d', on: busyRec() });
    button(p, ct('lab-take'), '▶ PLAY TAKE', { font: '400 22px Cinzel' }); button(p, ct('lab-stop'), '■ STOP ALL', { font: '400 22px Cinzel' }); button(p, ct('lab-save'), '⤓ SAVE LAB WAV');
    txt(g, 'START', RX, 378, '400 22px Cinzel', GOLD); button(p, ct('lab-start-'), '−10s'); button(p, ct('lab-start+'), '+10s'); txt(g, clock(rec.startAt), RX + 252, 378, '400 28px Outfit', CREAM, 'center');
    let m = rec.msg;
    if (!m) m = rec.state === 'countin' && eng.ctx ? 'Count-in… ' + Math.max(1, 4 - Math.floor((eng.ctx.currentTime - rec.t0) / (60 / SONG.bpm))) : rec.state === 'recording' ? '● Recording ' + clock(eng.position() - rec.startAt) : rec.state === 'playing' ? 'Playing lab take with the song' : rec.take ? 'Lab take ' + rec.takeN + ' ready' : labToolsOn() ? 'Tools follow the song tempo' : 'Flip a switch to open a tool';
    txt(g, m, RX + RW + 6, 444, '400 24px Outfit', rec.state === 'recording' ? '#ff4a3d' : CREAM, 'center');
    txt(g, 'Point + trigger, or poke a switch', RX + RW + 6, 482, '400 20px Outfit', 'rgba(245,240,232,0.55)', 'center');
    g.fillStyle = NIGHT;
  }
  function leds() { SWITCHES.forEach((s, i) => { const r = swRect(i), on = tools[s.id].status === 'on'; wall.bar(i, r.x + 10, r.y + r.h + 18, r.w - 20, 14, s.soon ? '#222633' : on ? '#5bff8a' : '#3a1a1a'); }); wall.commitBars(); }
  leds();

  // ---------------- poke: controller / fingertip within 8 cm of a switch toggles it ----------------
  const armed = SWITCHES.map(() => true), centres = SWITCHES.map(() => new THREE.Vector3());
  function poke(points: THREE.Vector3[]) {
    if (!root.visible || !points.length) return;
    SWITCHES.forEach((s, i) => {
      if (s.soon) return; const r = swRect(i); centres[i].copy(wall.worldAt(r.x + r.w / 2, r.y + r.h / 2));
      const d = Math.min(...points.map(p => p.distanceTo(centres[i])));
      if (d < 0.08 && armed[i]) { armed[i] = false; void toggle(s.id); } else if (d > 0.15) armed[i] = true;
    });
  }

  return {
    root, wall, transport, tools, rec, log, toggle, poke,
    kit: () => tools.drums.kit,
    dj: () => tools.dj.tool,
    djPress: (pid: string, rc: THREE.Raycaster) => tools.dj.tool?.press?.(pid, rc) ?? false,
    djDrag: (pid: string, rc: THREE.Raycaster) => tools.dj.tool?.drag?.(pid, rc),
    djRelease: (pid: string) => tools.dj.tool?.release?.(pid) ?? false,
    djDragging: (pid: string) => tools.dj.tool?.dragging?.(pid) ?? false,
    tool: (id: ToolId) => tools[id].tool,
    setController(i: number, c: THREE.Object3D) { ctrls[i] = c; tools.drums.kit?.attach(i, c); },
    setStop(id: string) {
      const here = id === 'studio'; root.visible = here; tools.drums.kit?.setStop(id);
      if (!here) { if (rec.state !== 'idle') void stopAll(); labPlaying = false; turnOff('dj'); }
    },
    ctlWorld(id: string) { const c = wall.ctls.find(x => x.id === id)!; return wall.worldAt(c.x + c.w / 2, c.y + c.h / 2); },
    tick(now: number) {
      if (!root.visible) return;
      if (rec.state === 'countin' && eng.ctx && eng.ctx.currentTime >= rec.tRec) { rec.state = 'recording'; wall.dirty = true; }
      if (rec.state === 'recording' && !eng.playing) void finishRec();
      if (rec.state !== 'idle') wall.dirty = true;
      if (timer !== null) pump();
      wall.redraw(now, rec.state !== 'idle' ? 0.25 : 0.06);
      for (const s of SWITCHES) tools[s.id].tool?.tick?.(now);
      tools.drums.kit?.tick(now);
    },
  };
}
export type LabWall = ReturnType<typeof createLabWall>;
