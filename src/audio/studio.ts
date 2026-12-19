// Stop 4 (control room): stem mixer. Stop 5 (vocal booth): record a take over the beat, play it back, save a WAV.
import * as THREE from 'three';
import { SONG } from './song';
import { Engine, Recorder, wav } from './engine';
import { Panel, bg, button, txt, rr, clock, levelColor, type Ctl, CREAM, GOLD, NIGHT } from './panel';

type V3 = [number, number, number];
type Spot = { at: V3; look: V3 };
const RED = '#ff4a3d';

function place(mesh: THREE.Object3D, s: Spot, dist: number, side: number, y: number) {
  const dx = s.look[0] - s.at[0], dz = s.look[2] - s.at[2], l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
  mesh.position.set(s.at[0] + fx * dist - fz * side, y, s.at[2] + fz * dist + fx * side);
  mesh.lookAt(s.at[0], y + 0.15, s.at[2]);
}

export function createStudioAudio(scene: THREE.Scene, spots: Record<string, Spot>) {
  const eng = new Engine(), rec = new Recorder(eng);
  const N = SONG.stems.length;

  // ================= mixer (control room) =================
  const C = N + 3; // stems, DRUM TAKE, LAB, MASTER
  const mixer = new Panel(1024, 640, 1.0, 2 * C + 2, drawMixer);
  const stripAt = (k: number) => (k < N ? eng.strips[k] : k === N ? eng.take : k === N + 1 ? eng.lab : null);
  const hasDrumTake = () => !!eng.take?.buf, labOn = () => eng.labActive;
  const stripEnabled = (k: number) => (k === N ? hasDrumTake() : k === N + 1 ? labOn() : true);
  const FT = 305, FB = 575; // fader travel in canvas px
  const sw = 960 / C;
  const scrub: Ctl = { id: 'scrub', kind: 'hbar', x: 590, y: 98, w: 400, h: 52, enabled: () => eng.loadState === 'ready', onDrag: v => eng.seek(v * eng.duration) };
  const ready = () => eng.loadState === 'ready';
  mixer.ctls.push(
    { id: 'play', kind: 'button', x: 32, y: 92, w: 170, h: 62, enabled: ready, onPress: () => eng.toggle() },
    { id: 'stop', kind: 'button', x: 214, y: 92, w: 140, h: 62, enabled: ready, onPress: () => eng.stop() },
    { id: 'restart', kind: 'button', x: 366, y: 92, w: 196, h: 62, enabled: ready, onPress: () => eng.restart() },
    scrub);
  const faderV = (py: number) => THREE.MathUtils.clamp((FB - py) / (FB - FT), 0, 1);
  for (let k = 0; k < C; k++) {
    const x = 32 + k * sw, isM = k === C - 1; const s = () => stripAt(k)!; const en = k === N || k === N + 1 ? () => stripEnabled(k) : undefined;
    if (!isM) {
      const bw = (sw - 30) / 2;
      mixer.ctls.push({ id: 'mute' + k, kind: 'button', x: x + 10, y: 238, w: bw, h: 46, enabled: en, onPress: () => { eng.ensureCtx(); s().mute = !s().mute; eng.applyGains(); eng.changed(); } });
      mixer.ctls.push({ id: 'solo' + k, kind: 'button', x: x + 20 + bw, y: 238, w: bw, h: 46, enabled: en, onPress: () => { eng.ensureCtx(); s().solo = !s().solo; eng.applyGains(); eng.changed(); } });
    }
    mixer.ctls.push({ id: 'fader' + k, kind: 'vfader', x: x + 6, y: FT - 16, w: sw * 0.6, h: FB - FT + 32, enabled: en, onDrag: v => { eng.ensureCtx(); if (isM) eng.masterFader = v; else s().fader = v; eng.applyGains(); mixer.dirty = true; } });
  }
  function drawMixer(p: Panel) {
    const g = p.g; eng.ensureCtx(); bg(p, 'CONTROL ROOM · STEM MIXER', SONG.title);
    const c = (id: string) => p.ctls.find(x => x.id === id)!;
    button(p, c('play'), eng.playing ? '❚❚ PAUSE' : '▶ PLAY', { on: eng.playing });
    button(p, c('stop'), '■ STOP'); button(p, c('restart'), '⟲ RESTART');
    rr(g, scrub.x, scrub.y + 20, scrub.w, 12, 6); g.fillStyle = 'rgba(245,240,232,0.18)'; g.fill();
    const st = eng.loadState === 'loading' ? 'Loading stems ' + Math.round(eng.loadPct * 100) + '%' : eng.loadState === 'error' ? 'Stems failed: ' + eng.loadError.slice(0, 48) : eng.loadState === 'idle' ? 'Stems load when you arrive' : eng.playing ? 'Playing · grab a fader and drag' : 'Ready · aim and pull the trigger';
    txt(g, st, 34, 180, '400 24px Outfit', eng.loadState === 'error' ? RED : 'rgba(245,240,232,0.85)');
    txt(g, clock(eng.position()) + ' / ' + clock(eng.duration), 990, 180, '400 24px Outfit', CREAM, 'right');
    for (let k = 0; k < C; k++) {
      const x = 32 + k * sw, isM = k === C - 1, s = stripAt(k)!, off = !isM && !stripEnabled(k);
      g.globalAlpha = off ? 0.3 : 1;
      if (k > 0) { g.fillStyle = 'rgba(245,197,107,0.18)'; g.fillRect(x, 205, 2, 410); }
      txt(g, isM ? 'MASTER' : s.def.label, x + sw / 2, 218, (sw < 115 ? '400 15px' : sw < 130 ? '400 18px' : '400 22px') + ' Cinzel', isM ? GOLD : s.def.color, 'center');
      if (!isM) { button(p, c('mute' + k), 'M', { on: s.mute, color: RED }); button(p, c('solo' + k), 'S', { on: s.solo, color: GOLD }); }
      const tx = x + sw * 0.36; g.fillStyle = '#000'; rr(g, tx - 6, FT, 12, FB - FT, 6); g.fill();
      g.fillStyle = 'rgba(245,240,232,0.3)'; for (let t = 0; t <= 10; t++) g.fillRect(tx - 22, FT + (FB - FT) * t / 10, 8, 2);
      const mx = x + sw * 0.68; g.fillStyle = '#000'; rr(g, mx, FT, 24, FB - FT, 4); g.fill();
      const v = isM ? eng.masterFader : s.fader; txt(g, off ? (k === N ? 'no take' : 'off') : Math.round(v * 100) + '%', tx, 604, '400 20px Outfit', p.hover === 'fader' + k ? GOLD : CREAM, 'center');
      g.globalAlpha = 1;
    }
  }
  /** Meters, knobs and playhead on the overlay (no canvas redraw). */
  function mixerBars() {
    for (let k = 0; k < C; k++) {
      const x = 32 + k * sw, isM = k === C - 1, st = stripAt(k), lv = Math.min(1, isM ? eng.masterLevel : st?.level ?? 0), v = isM ? eng.masterFader : st?.fader ?? 0;
      const h = (FB - FT - 4) * lv; mixer.bar(k, x + sw * 0.68 + 3, FB - 2 - h, 18, h, levelColor(lv));
      mixer.bar(C + k, x + sw * 0.36 - 30, FB - v * (FB - FT) - 12, 60, 24, mixer.hover === 'fader' + k ? CREAM : GOLD);
    }
    const f = eng.duration ? eng.position() / eng.duration : 0;
    mixer.bar(2 * C, scrub.x, scrub.y + 21, scrub.w * f, 10, GOLD);
    mixer.bar(2 * C + 1, scrub.x + scrub.w * f - 3, scrub.y + 6, 6, 40, CREAM);
    mixer.commitBars();
  }

  // ================= vocal booth =================
  type BoothState = 'idle' | 'countin' | 'recording' | 'playing';
  const booth = { state: 'idle' as BoothState, take: null as Float32Array | null, takeN: 0, startAt: 0, nudgeMs: 0, t0: 0, tRec: 0, msg: '', lastWav: null as null | { name: string; bytes: number; seconds: number; rate: number } };
  let takeSrc: AudioBufferSourceNode | null = null, takeGain: GainNode | null = null;
  const bp = new Panel(1024, 640, 0.8, 2, drawBooth);
  const hasTake = () => !!booth.take && booth.state === 'idle';
  const idle = () => booth.state === 'idle';
  bp.ctls.push(
    { id: 'rec', kind: 'button', x: 34, y: 200, w: 220, h: 70, enabled: () => booth.state !== 'playing', onPress: () => { void recPress(); } },
    { id: 'playtake', kind: 'button', x: 268, y: 200, w: 250, h: 70, enabled: hasTake, onPress: playTake },
    { id: 'bstop', kind: 'button', x: 532, y: 200, w: 150, h: 70, enabled: () => !idle(), onPress: () => { void stopAll(); } },
    { id: 'save', kind: 'button', x: 696, y: 200, w: 294, h: 70, enabled: hasTake, onPress: saveWav },
    { id: 'start-', kind: 'button', x: 150, y: 300, w: 110, h: 56, enabled: idle, onPress: () => { booth.startAt = Math.max(0, booth.startAt - 10); bp.dirty = true; } },
    { id: 'start+', kind: 'button', x: 380, y: 300, w: 110, h: 56, enabled: idle, onPress: () => { booth.startAt = Math.min(Math.max(0, eng.duration - 10), booth.startAt + 10); bp.dirty = true; } },
    { id: 'nudge-', kind: 'button', x: 630, y: 300, w: 90, h: 56, onPress: () => { booth.nudgeMs = Math.max(-300, booth.nudgeMs - 10); bp.dirty = true; } },
    { id: 'nudge+', kind: 'button', x: 900, y: 300, w: 90, h: 56, onPress: () => { booth.nudgeMs = Math.min(500, booth.nudgeMs + 10); bp.dirty = true; } },
    { id: 'clean', kind: 'button', x: 34, y: 384, w: 300, h: 56, enabled: idle, onPress: () => { void rec.setClean(!rec.clean); } },
    { id: 'mic', kind: 'button', x: 348, y: 384, w: 250, h: 56, enabled: () => rec.state !== 'ready' && rec.state !== 'asking', onPress: () => { void openMic(); } },
  );
  function boothStatus(): [string, string] {
    if (rec.message && rec.state !== 'ready') return [rec.message, RED];
    if (booth.msg) return [booth.msg, CREAM];
    if (booth.state === 'countin' && eng.ctx) { const beat = 60 / SONG.bpm, n = 4 - Math.floor((eng.ctx.currentTime - booth.t0) / beat); return ['Count-in… ' + Math.max(1, n), GOLD]; }
    if (booth.state === 'recording') return ['● Recording  ' + clock(eng.position() - booth.startAt) + '  · pull REC again to stop', RED];
    if (booth.state === 'playing') return ['Playing your take over the beat', GOLD];
    if (eng.loadState === 'loading') return ['Loading the beat ' + Math.round(eng.loadPct * 100) + '%', CREAM];
    if (rec.state === 'asking') return ['Allow the microphone in the browser prompt', GOLD];
    if (booth.take) return ['Take ' + booth.takeN + ' ready · play it back, save it, or record again', CREAM];
    return ['Pull REC: 4-beat count-in, then sing over the beat', CREAM];
  }
  function drawBooth(p: Panel) {
    const g = p.g; eng.ensureCtx(); bg(p, 'VOCAL BOOTH · RECORD A TAKE', SONG.title);
    const [msg, col] = boothStatus(); g.font = '400 30px Outfit';
    const words = msg.split(' '); const lines: string[] = []; let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > p.W - 80 && line) { lines.push(line); line = w; } else line = t; } lines.push(line);
    lines.slice(0, 2).forEach((l, i) => txt(g, l, p.W / 2, 112 + i * 38 - (lines.length > 1 ? 0 : -18), '400 30px Outfit', col, 'center'));
    const c = (id: string) => p.ctls.find(x => x.id === id)!;
    const busyRec = booth.state === 'countin' || booth.state === 'recording';
    button(p, c('rec'), busyRec ? '■ STOP REC' : '● REC', { color: RED, on: busyRec });
    button(p, c('playtake'), '▶ PLAY TAKE'); button(p, c('bstop'), '■ STOP'); button(p, c('save'), '⤓ SAVE WAV');
    txt(g, 'START', 34, 328, '400 24px Cinzel', GOLD); button(p, c('start-'), '−10s'); button(p, c('start+'), '+10s');
    txt(g, clock(booth.startAt), 320, 328, '400 30px Outfit', CREAM, 'center');
    txt(g, 'SYNC', 530, 328, '400 24px Cinzel', GOLD); button(p, c('nudge-'), '−10'); button(p, c('nudge+'), '+10');
    txt(g, (booth.nudgeMs > 0 ? '+' : '') + booth.nudgeMs + ' ms', 810, 328, '400 28px Outfit', CREAM, 'center');
    button(p, c('clean'), 'ECHO CANCEL: ' + (rec.clean ? 'ON' : 'OFF'), { font: '400 22px Cinzel' });
    button(p, c('mic'), rec.state === 'ready' ? 'MIC ON' : 'ALLOW MIC', { font: '400 22px Cinzel', on: rec.state === 'ready' });
    txt(g, booth.take ? 'Take ' + booth.takeN + ' · ' + clock(booth.take.length / (eng.ctx?.sampleRate || 48000)) : 'No take yet', 620, 412, '400 24px Outfit', 'rgba(245,240,232,0.8)');
    txt(g, 'MIC', 34, 490, '400 24px Cinzel', GOLD); txt(g, 'BEAT', 34, 550, '400 24px Cinzel', GOLD);
    for (const y of [476, 536]) { g.fillStyle = '#000'; rr(g, 130, y, 860, 28, 6); g.fill(); }
    txt(g, 'Headphones keep the beat out of your take. Saved WAVs go to Downloads for SongCraft.', p.W / 2, 600, '400 20px Outfit', 'rgba(245,240,232,0.6)', 'center');
    g.fillStyle = NIGHT;
  }
  function boothBars() {
    const m = Math.min(1, rec.level), b = Math.min(1, eng.masterLevel);
    bp.bar(0, 132, 478, 856 * m, 24, levelColor(m)); bp.bar(1, 132, 538, 856 * b, 24, levelColor(b)); bp.commitBars();
  }
  async function openMic() { booth.msg = ''; const ok = await rec.open(); bp.dirty = true; syncMicButton(); return ok; }
  function click(t: number, accent: boolean) {
    const ctx = eng.ctx!, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = accent ? 1500 : 1000;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.1);
  }
  async function recPress() {
    if (booth.state === 'countin' || booth.state === 'recording') { await finishRec(); return; }
    eng.resume(); booth.msg = '';
    if (eng.loadState !== 'ready') { booth.msg = 'The beat is still loading, try again in a moment'; void eng.load(); bp.dirty = true; return; }
    if (!(await openMic())) return;
    const ctx = eng.ctx!, beat = 60 / SONG.bpm; booth.t0 = ctx.currentTime + 0.15; booth.tRec = booth.t0 + 4 * beat;
    for (let k = 0; k < 4; k++) click(booth.t0 + k * beat, k === 0);
    eng.setVocalsOff(true); eng.startAt(booth.tRec, booth.startAt); rec.startRec(booth.tRec);
    booth.state = 'countin'; bp.dirty = true;
  }
  async function finishRec() {
    rec.stopRec(); eng.stop(); booth.state = 'idle'; bp.dirty = true;
    const t = await rec.take(), rate = eng.ctx!.sampleRate;
    if (t.length < rate * 0.3) { booth.msg = 'That take was too short, pull REC to try again'; bp.dirty = true; return; }
    booth.take = t; booth.takeN++; bp.dirty = true;
  }
  function stopTake() { if (takeSrc) { takeSrc.onended = null; try { takeSrc.stop(); } catch { /* */ } takeSrc.disconnect(); takeSrc = null; } }
  async function stopAll() {
    if (booth.state === 'countin' || booth.state === 'recording') { await finishRec(); return; }
    stopTake(); eng.stop(); booth.state = 'idle'; bp.dirty = true;
  }
  function playTake() {
    if (!booth.take || !eng.ctx || eng.loadState !== 'ready') return; eng.resume(); booth.msg = '';
    const ctx = eng.ctx; if (!takeGain) { takeGain = ctx.createGain(); takeGain.connect(eng.master); }
    const buf = ctx.createBuffer(1, booth.take.length, ctx.sampleRate); buf.getChannelData(0).set(booth.take);
    stopTake(); const src = ctx.createBufferSource(); src.buffer = buf; src.connect(takeGain); takeSrc = src;
    const t = ctx.currentTime + 0.1, n = booth.nudgeMs / 1000;
    eng.setVocalsOff(true); eng.startAt(t, booth.startAt);
    if (n >= 0) src.start(t, n); else src.start(t - n, 0);
    src.onended = () => { if (takeSrc === src) { takeSrc = null; eng.stop(); booth.state = 'idle'; bp.dirty = true; } };
    booth.state = 'playing'; bp.dirty = true;
  }
  /** The take shifted by the sync nudge (positive = earlier), as a WAV download. */
  function saveWav() {
    if (!booth.take || !eng.ctx) return; const rate = eng.ctx.sampleRate, n = Math.round(booth.nudgeMs / 1000 * rate);
    let s = booth.take; if (n > 0) s = s.subarray(n); else if (n < 0) { const o = new Float32Array(s.length - n); o.set(s, -n); s = o; }
    const blob = wav(s, rate), name = 'mesa-nights_' + SONG.slug + '_take' + booth.takeN + '.wav';
    const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    booth.lastWav = { name, bytes: blob.size, seconds: s.length / rate, rate }; booth.msg = 'Saved ' + name + ' to Downloads'; bp.dirty = true;
  }

  // ================= placement, stops, input =================
  place(mixer.mesh, spots.studio, 0.8, 0, 1.35); place(bp.mesh, spots.booth, 1.05, 0.42, 1.25);
  mixer.mesh.visible = bp.mesh.visible = false; scene.add(mixer.mesh, bp.mesh);
  const panels = [mixer, bp];
  eng.onChange(() => { mixer.dirty = true; bp.dirty = true; });
  const micBtn = document.getElementById('micbtn') as HTMLButtonElement | null;
  function syncMicButton() { if (!micBtn) return; micBtn.hidden = rec.state === 'ready'; micBtn.textContent = rec.state === 'denied' ? 'Mic blocked: allow it in site settings' : 'Allow mic for the vocal booth'; }
  micBtn?.addEventListener('click', () => { void openMic(); });

  let cur = '';
  function setStop(id: string) {
    if (id === cur) return; const was = cur; cur = id;
    mixer.mesh.visible = id === 'studio'; bp.mesh.visible = id === 'booth';
    if (was === 'booth') { void stopAll(); eng.setVocalsOff(false); rec.close(); syncMicButton(); }
    if (was === 'studio' || was === 'room-mix') eng.stop();
    if (was === 'room-mix') eng.setSpatialMode(false);
    if (id === 'studio' || id === 'booth' || id === 'room-mix') void eng.load();
    if (id === 'booth' && rec.state === 'off' && micGranted) void openMic(); // reopen silently if permission already given
  }
  let micGranted = false;
  eng.onChange(() => { if (rec.state === 'ready') micGranted = true; });

  const press = new Map<string, { panel: Panel; ctl: Ctl }>();
  const setVal = (panel: Panel, ctl: Ctl, rc: THREE.Raycaster) => {
    const q = panel.planePx(rc); if (!q || !ctl.onDrag) return;
    ctl.onDrag(ctl.kind === 'vfader' ? faderV(q.py) : THREE.MathUtils.clamp((q.px - ctl.x) / ctl.w, 0, 1));
  };
  let hoverIds: (string | null)[] = [];
  let meterT = 0;
  return {
    engine: eng, recorder: rec, booth, panels, mixer, boothPanel: bp, setStop, openMic,
    resume: () => eng.resume(),
    addPanel(p: Panel) { panels.push(p); },
    removePanel(p: Panel) { const i = panels.indexOf(p); if (i >= 2) panels.splice(i, 1); for (const k of [...press.keys()]) if (press.get(k)!.panel === p) press.delete(k); },
    /** Nearest panel hit for a ray, or null (used to keep the teleport arc off the panels). */
    pick(rc: THREE.Raycaster) { let best: { distance: number; panel: Panel; ctl: Ctl | null } | null = null; for (const p of panels) { const h = p.pick(rc); if (h && (!best || h.distance < best.distance)) best = { distance: h.distance, panel: p, ctl: h.ctl }; } return best; },
    beginHover() { hoverIds = []; },
    hoverWith(rc: THREE.Raycaster) { const h = this.pick(rc); if (h?.ctl) hoverIds.push(h.ctl.id); return h; },
    endHover() { for (const p of panels) p.setHover(hoverIds.find(id => p.ctls.some(c => c.id === id)) ?? null); },
    press(pid: string, rc: THREE.Raycaster): boolean {
      const h = this.pick(rc); if (!h) return false; eng.resume();
      if (h.ctl) { if (h.ctl.kind === 'button') h.ctl.onPress?.(); else { press.set(pid, { panel: h.panel, ctl: h.ctl }); setVal(h.panel, h.ctl, rc); } }
      return true;
    },
    drag(pid: string, rc: THREE.Raycaster) { const d = press.get(pid); if (d) setVal(d.panel, d.ctl, rc); },
    release(pid: string) { return press.delete(pid); },
    dragging: (pid: string) => press.has(pid),
    tick(now: number) {
      if (!mixer.mesh.visible && !bp.mesh.visible) return;
      if (booth.state === 'countin' && eng.ctx && eng.ctx.currentTime >= booth.tRec) { booth.state = 'recording'; bp.dirty = true; }
      if (booth.state === 'recording' && !eng.playing) void finishRec();
      if (now - meterT > 0.05) { meterT = now; eng.meter(); rec.meter(); if (mixer.mesh.visible) mixerBars(); if (bp.mesh.visible) boothBars(); }
      if (eng.playing || booth.state === 'countin') { mixer.dirty = true; bp.dirty = true; }
      for (const p of panels) if (p.mesh.visible) p.redraw(now, eng.playing ? 0.25 : 0.06);
    },
    /** QA hook: world position of a control's centre (fraction fx/fy inside it). */
    ctlWorld(panel: 'mixer' | 'booth', id: string, fx = 0.5, fy = 0.5) { const p = panel === 'mixer' ? mixer : bp; const c = p.ctls.find(x => x.id === id)!; return p.worldAt(c.x + c.w * fx, c.y + c.h * fy); },
    /** QA hook: press a control by id. */
    tap(panel: 'mixer' | 'booth', id: string) { const p = panel === 'mixer' ? mixer : bp; const c = p.ctls.find(x => x.id === id); if (!c) throw new Error('no ctl ' + id); eng.resume(); if (c.enabled && !c.enabled()) return false; c.onPress?.(); return true; },
    set(panel: 'mixer' | 'booth', id: string, v: number) { const p = panel === 'mixer' ? mixer : bp; const c = p.ctls.find(x => x.id === id)!; c.onDrag?.(v); },
  };
}
export type StudioAudio = ReturnType<typeof createStudioAudio>;
