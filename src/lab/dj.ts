// DJ DECKS (Music Lab wall switch, stop 4): a waist-high DJ booth with two Bob-built turntables (models/dj-turntable.glb)
// and a 2-channel mixer between them. Deck A plays Barbie Is a Bitch, Deck B plays Show Me on the Floor (Josh's own
// Mesa Nights tracks; each deck sums that song's bundled stems into one stereo buffer). Everything here is built when
// the switch goes on and freed when it goes off: meshes, the GLB's geometry, canvas panels, audio nodes, decoded audio.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Engine } from '../audio/engine';
import { SONGS } from '../audio/song';
import { Panel, button, txt, rr, clock, disposeTree, CREAM, GOLD } from '../audio/panel';
import type { LabTool } from './common';

const BASE = import.meta.env.BASE_URL;
const GREEN = '#5bff8a', CYAN = '#6fd3ff';
const DECKS = [
  { id: 'A', song: 'barbie-is-a-bitch', color: GOLD },
  { id: 'B', song: 'show-me-on-the-floor', color: CYAN },
] as const;
const SPIN = new Set(['platter', 'strobe', 'vinyl', 'label', 'label_ring', 'label_dot']);
const START = { x: -0.178, y: 0.085, z: 0.128 }; // physical start/stop button, deck-local (from the GLB)
const TABLE_H = 0.88, PITCH_RANGE = 0.08, REV_PER_SEC = 33.3 / 60;
// booth placement in world space (control room: x -6..6, z -40..-52). Local +z = the DJ's side.
const BOOTH = { x: -4.0, z: -43.0, yaw: 0 };
const DECK_X = 0.6, DECK_Z = -0.04;

export interface DjCtx { eng: Engine; scene: THREE.Scene; addPanel(p: Panel): void; removePanel(p: Panel): void; active(): boolean }

// ---------------- deck player worklet: variable-rate playback that can also run backwards (scratch) ----------------
const WORKLET = 'class D extends AudioWorkletProcessor{constructor(){super();this.L=null;this.R=null;this.pos=0;this.rate=1;this.tgt=1;this.playing=false;this.scratch=false;this.sr=0;this.sm=1;this.n=0;' +
  'this.port.onmessage=e=>{const d=e.data;if(d.t==="load"){this.L=d.L;this.R=d.R;this.sr=d.sr;this.pos=0}else if(d.t==="play"){this.playing=d.v}else if(d.t==="rate"){this.tgt=d.v}' +
  'else if(d.t==="scratch"){this.scratch=d.on;if(d.on)this.rate=d.v}else if(d.t==="srate"){this.rate=d.v}else if(d.t==="seek"){this.pos=d.v*this.sr}}}' +
  'process(i,o){const out=o[0],l=out[0],r=out[1]||out[0];if(!this.L){l.fill(0);if(r!==l)r.fill(0);return true}const N=this.L.length,R=this.R,on=this.playing||this.scratch;' +
  'if(!this.scratch)this.rate+=(this.tgt-this.rate)*0.01;this.sm+=(+(on)-this.sm)*0.01;' +
  'for(let k=0;k<l.length;k++){let s0=0,s1=0;if(on){const p=this.pos;if(p>=0&&p<N-1){const j=p|0,f=p-j;s0=this.L[j]+(this.L[j+1]-this.L[j])*f;s1=R[j]+(R[j+1]-R[j])*f}this.pos+=this.rate;if(this.pos>=N){this.pos=N;this.playing=false}}l[k]=s0*this.sm;if(r!==l)r[k]=s1*this.sm}' +
  'if(++this.n>=8){this.n=0;this.port.postMessage({pos:this.pos/this.sr,playing:this.playing})}return true}}registerProcessor("mn-dj-deck",D)';
const registered = new WeakMap<BaseAudioContext, Promise<void>>();
function registerWorklet(ctx: AudioContext) {
  let p = registered.get(ctx);
  if (!p) { const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })); p = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url)); registered.set(ctx, p); p.catch(() => registered.delete(ctx)); }
  return p;
}

/** Sum a song's stems into one stereo buffer, decoded into off-thread AudioBuffers and rendered offline at unity gain. */
async function loadTrack(slug: string): Promise<{ buf: AudioBuffer; bytes: number }> {
  const song = SONGS[slug];
  const parts = await Promise.all(song.stems.map(async s => {
    const r = await fetch(BASE + 'audio/' + slug + '/' + s.file); if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + s.file);
    return r.arrayBuffer();
  }));
  const bytes = parts.reduce((a, b) => a + b.byteLength, 0);
  const dec = new OfflineAudioContext(2, 1, 48000);
  const bufs = await Promise.all(parts.map(ab => dec.decodeAudioData(ab)));
  const len = Math.max(...bufs.map(b => b.length)), rate = bufs[0].sampleRate;
  const off = new OfflineAudioContext(2, len, rate);
  for (const b of bufs) { const s = off.createBufferSource(); s.buffer = b; s.connect(off.destination); s.start(0); }
  return { buf: await off.startRendering(), bytes };
}

/** Lambert copy of a glTF material (same rule as the rooms: metals darkened a touch, no env map on Quest). */
function lambert(m: THREE.Material) {
  const s = m as THREE.MeshStandardMaterial;
  const k = s.metalness > 0.5 ? 0.7 : 1;
  const emissive = s.emissive ? s.emissive.clone() : new THREE.Color(0);
  const strength = (s as unknown as { emissiveIntensity?: number }).emissiveIntensity ?? 1;
  return new THREE.MeshLambertMaterial({ color: s.color.clone().multiplyScalar(k), emissive: emissive.multiplyScalar(s.emissive ? strength : 1) });
}

interface Deck {
  i: number; id: 'A' | 'B'; title: string; bpm: number; color: string;
  group: THREE.Group; spin: THREE.Group; knob: THREE.Object3D[]; led: THREE.MeshLambertMaterial | null; startBtn: THREE.Object3D[];
  angle: number; playing: boolean; pos: number; dur: number; pitch: number; cue: number; vol: number; bassKill: boolean; lowCut: boolean;
  scratching: boolean; scratchRate: number; loaded: boolean;
  node: AudioWorkletNode | null; filter: BiquadFilterNode; volGain: GainNode; xfGain: GainNode; an: AnalyserNode;
  panel: Panel; level: number;
}

export async function create(c: DjCtx): Promise<LabTool> {
  const eng = c.eng, ctx = eng.ensureCtx();
  let disposed = false;
  const root = new THREE.Group(); root.name = 'djbooth'; root.position.set(BOOTH.x, 0, BOOTH.z); root.rotation.y = BOOTH.yaw;
  const owned: THREE.BufferGeometry[] = [], ownedMats: THREE.Material[] = [];
  const panels: Panel[] = [];

  // ---------------- booth table: top + apron + legs + a gold edge strip (merged: 3 draw calls) ----------------
  const TW = 1.86, TD = 0.74;
  const bx = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const topGeos = [bx(TW, 0.05, TD, 0, TABLE_H - 0.025, 0)];
  const bodyGeos = [bx(TW - 0.06, 0.1, TD - 0.06, 0, TABLE_H - 0.1, 0)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bodyGeos.push(bx(0.06, TABLE_H - 0.15, 0.06, sx * (TW / 2 - 0.08), (TABLE_H - 0.15) / 2, sz * (TD / 2 - 0.08)));
  const edgeGeos = [bx(TW + 0.01, 0.012, 0.012, 0, TABLE_H - 0.006, TD / 2), bx(TW + 0.01, 0.012, 0.012, 0, TABLE_H - 0.006, -TD / 2)];
  const mk = (gs: THREE.BufferGeometry[], color: string, emissive?: string) => {
    const g = mergeGeometries(gs, false)!; gs.forEach(x => x.dispose());
    const m = new THREE.MeshLambertMaterial({ color, ...(emissive ? { emissive } : {}) }); owned.push(g); ownedMats.push(m);
    const mesh = new THREE.Mesh(g, m); root.add(mesh); return mesh;
  };
  mk(topGeos, '#1a1c24'); mk(bodyGeos, '#0d0e14'); mk(edgeGeos, '#b8923f', '#2a1f08');

  // ---------------- turntables: load the GLB once, build two decks sharing geometry + materials ----------------
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(BASE + 'models/dj-turntable.glb');
  if (disposed || !c.active()) { disposeGltf(gltf.scene); throw new Error('dj decks switched off while loading'); }
  gltf.scene.updateMatrixWorld(true);
  const matMap = new Map<THREE.Material, THREE.MeshLambertMaterial>();
  // share one Lambert material per distinct look (the GLB has 22 materials, many identical), so parts can merge
  const conv = (m: THREE.Material) => {
    const l = lambert(m), key = l.color.getHexString() + '/' + l.emissive.getHexString();
    let o = matMap.get(key as unknown as THREE.Material);
    if (!o) { o = l; matMap.set(key as unknown as THREE.Material, o); ownedMats.push(o); } else l.dispose();
    return o;
  };
  // bake every source mesh into root space, group by (spinning?, material)
  const baked: { name: string; geo: THREE.BufferGeometry; mat: THREE.Material; spin: boolean; center: THREE.Vector3 }[] = [];
  gltf.scene.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld); g.deleteAttribute('uv'); g.deleteAttribute('tangent');
    baked.push({ name: m.name, geo: g.index ? g.toNonIndexed() : g, mat: m.material as THREE.Material, spin: SPIN.has(m.name), center: new THREE.Vector3() });
  });
  const platterSrc = baked.find(b => b.name === 'platter')!; platterSrc.geo.computeBoundingBox(); platterSrc.geo.boundingBox!.getCenter(platterSrc.center);
  const spinC = platterSrc.center.clone();
  const srcGeos = baked.map(b => b.geo);
  const spinVC = new THREE.MeshLambertMaterial({ vertexColors: true }), bodyVC = new THREE.MeshLambertMaterial({ vertexColors: true });
  ownedMats.push(spinVC, bodyVC);
  const hitMatShared = new THREE.MeshBasicMaterial({ visible: false }); ownedMats.push(hitMatShared);

  const decks: Deck[] = [];
  for (let i = 0; i < 2; i++) {
    const def = DECKS[i], song = SONGS[def.song];
    const group = new THREE.Group(); group.name = 'dj-deck-' + def.id; group.position.set(i === 0 ? -DECK_X : DECK_X, TABLE_H, DECK_Z); root.add(group);
    const spin = new THREE.Group(); spin.position.copy(spinC); group.add(spin);
    const knob: THREE.Object3D[] = [], startBtn: THREE.Object3D[] = []; let led: THREE.MeshLambertMaterial | null = null;
    // bake each part's colour into vertex colours and merge: 1 draw call for the spinning record, 1 for the static body
    const groupsVC: THREE.BufferGeometry[][] = [[], []];
    for (const b of baked) {
      if (b.name === 'pitch_knob' || b.name === 'pitch_grip' || b.name === 'led') {
        const mat = b.name === 'led' ? lambert(b.mat) : conv(b.mat); if (b.name === 'led') { led = mat; ownedMats.push(mat); }
        const mesh = new THREE.Mesh(b.geo, mat); mesh.name = b.name;
        group.add(mesh); if (b.name !== 'led') knob.push(mesh);
        continue;
      }
      const g = b.geo.clone(); if (b.spin) g.translate(-spinC.x, -spinC.y, -spinC.z);
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      const col = conv(b.mat).color, cnt = g.attributes.position.count, arr = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) { arr[k * 3] = col.r; arr[k * 3 + 1] = col.g; arr[k * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      groupsVC[b.spin ? 0 : 1].push(g);
    }
    groupsVC.forEach((gs, gi) => {
      const g = gs.length > 1 ? mergeGeometries(gs, false)! : gs[0]; if (gs.length > 1) gs.forEach(x => x.dispose());
      owned.push(g); const mesh = new THREE.Mesh(g, gi === 0 ? spinVC : bodyVC); mesh.name = gi === 0 ? 'spin' : 'body'; (gi === 0 ? spin : group).add(mesh);
    });
    // invisible hit targets for the physical start/stop button (ray + poke)
    const sbGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.02, 12); owned.push(sbGeo);
    const sb = new THREE.Mesh(sbGeo, hitMatShared); sb.name = 'start-hit'; sb.position.set(START.x, START.y, START.z); group.add(sb); startBtn.push(sb);
    // invisible platter hit disc (ray target only)
    const hitGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.03, 24); owned.push(hitGeo);
    const hit = new THREE.Mesh(hitGeo, hitMatShared); hit.name = 'platter-hit'; hit.position.copy(spinC); hit.position.y += 0.012; group.add(hit);
    hit.userData.deck = i;

    // audio chain: worklet -> filter -> volume -> crossfade -> mixer master (-> LAB bus)
    const node = null;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 20000; filter.Q.value = 0.9;
    const volGain = ctx.createGain(); volGain.gain.value = 0.8 * 0.8;
    const xfGain = ctx.createGain();
    const an = ctx.createAnalyser(); an.fftSize = 1024;
    filter.connect(volGain); volGain.connect(xfGain); xfGain.connect(an);
    decks.push({ i, id: def.id, title: song.title, bpm: song.bpm, color: def.color, group, spin, knob, led, startBtn, angle: 0, playing: false, pos: 0, dur: 0, pitch: 0,
      cue: 0, vol: 0.8, bassKill: false, lowCut: false, scratching: false, scratchRate: 0, loaded: false, node, filter, volGain, xfGain, an, panel: null as unknown as Panel, level: 0 });
  }
  // source GLB geometry + materials are no longer referenced (each deck owns merged copies / shared copies)
  const sharedGeos = new Set<THREE.BufferGeometry>();
  for (const d of decks) for (const k of [...d.knob, ...d.group.children.filter(o => o.name === 'led')]) sharedGeos.add((k as THREE.Mesh).geometry);
  for (const g of srcGeos) g.dispose();
  disposeGltf(gltf.scene, sharedGeos);
  for (const g of sharedGeos) owned.push(g);

  // ---------------- mixer ----------------
  const master = ctx.createGain(); master.gain.value = 0.9;
  for (const d of decks) d.an.connect(master);
  master.connect(eng.lab!.gain);
  let xf = 0.5;
  function applyXf() { const a = Math.cos(xf * Math.PI / 2), b = Math.sin(xf * Math.PI / 2); const t = ctx.currentTime; decks[0].xfGain.gain.setTargetAtTime(a, t, 0.01); decks[1].xfGain.gain.setTargetAtTime(b, t, 0.01); }
  applyXf();
  function applyFilter(d: Deck) {
    const t = ctx.currentTime;
    if (d.bassKill) { d.filter.type = 'highpass'; d.filter.frequency.setTargetAtTime(320, t, 0.01); }
    else if (d.lowCut) { d.filter.type = 'lowpass'; d.filter.frequency.setTargetAtTime(700, t, 0.01); }
    else { d.filter.type = 'lowpass'; d.filter.frequency.setTargetAtTime(20000, t, 0.01); }
  }

  // ---------------- deck transport ----------------
  const rate = (d: Deck) => 1 + d.pitch;
  function send(d: Deck, m: object) { d.node?.port.postMessage(m); }
  function play(d: Deck, on?: boolean) {
    if (!d.loaded) return;
    const want = on ?? !d.playing;
    if (want && d.pos >= d.dur - 0.05) { d.pos = 0; send(d, { t: 'seek', v: 0 }); }
    d.playing = want; send(d, { t: 'rate', v: rate(d) }); send(d, { t: 'play', v: want }); d.panel.dirty = true; mixerPanel.dirty = true;
  }
  function cue(d: Deck) {
    if (!d.loaded) return;
    if (d.playing) { d.playing = false; send(d, { t: 'play', v: false }); d.pos = d.cue; send(d, { t: 'seek', v: d.cue }); }
    else { d.cue = d.pos; }
    d.panel.dirty = true; mixerPanel.dirty = true;
  }
  function setPitch(d: Deck, v: number) { d.pitch = THREE.MathUtils.clamp(v, -1, 1) * PITCH_RANGE; send(d, { t: 'rate', v: rate(d) }); moveKnob(d); d.panel.dirty = true; mixerPanel.dirty = true; }
  // physical pitch knob: slot runs along the deck's local z (bob -Y..+Y). +8% = toward the DJ (+z)? keep simple: up-slider = faster, knob toward the back
  const knobBase = decks.map(d => d.knob.map(k => k.position.z));
  function moveKnob(d: Deck) { d.knob.forEach((k, j) => { k.position.z = knobBase[d.i][j] - (d.pitch / PITCH_RANGE) * 0.05; }); }
  function setVol(d: Deck, v: number) { d.vol = THREE.MathUtils.clamp(v, 0, 1); d.volGain.gain.setTargetAtTime(d.vol * d.vol, ctx.currentTime, 0.015); mixerPanel.dirty = true; }

  // ---------------- deck panels (front face of the booth, under each deck) ----------------
  function deckPanel(d: Deck) {
    const p = new Panel(512, 150, 0.56, 0, q => drawDeck(q, d));
    p.mesh.position.set(d.group.position.x, TABLE_H - 0.12, TD / 2 + 0.004);
    p.ctls.push(
      { id: 'dj-play-' + d.id, kind: 'button', x: 14, y: 50, w: 180, h: 86, onPress: () => play(d) },
      { id: 'dj-cue-' + d.id, kind: 'button', x: 204, y: 50, w: 120, h: 86, onPress: () => cue(d) },
      { id: 'dj-pitch-' + d.id, kind: 'hbar', x: 340, y: 56, w: 158, h: 76, onDrag: v => setPitch(d, v * 2 - 1) },
    );
    root.add(p.mesh); c.addPanel(p); panels.push(p); return p;
  }
  function drawDeck(p: Panel, d: Deck) {
    const g = p.g; rr(g, 4, 4, p.W - 8, p.H - 8, 18); g.fillStyle = 'rgba(5,8,20,0.94)'; g.fill(); g.lineWidth = 4; g.strokeStyle = d.color; g.stroke();
    txt(g, 'DECK ' + d.id, 18, 28, '400 24px Cinzel', d.color);
    txt(g, d.loaded ? d.title : loadMsg, 120, 28, 'italic 400 24px "Playfair Display"', CREAM);
    txt(g, clock(d.pos), p.W - 18, 28, '400 24px Outfit', CREAM, 'right');
    const c1 = (id: string) => p.ctls.find(x => x.id === id)!;
    button(p, c1('dj-play-' + d.id), d.playing ? '❚❚ PAUSE' : '▶ PLAY', { on: d.playing, color: d.color, font: '400 24px Cinzel' });
    button(p, c1('dj-cue-' + d.id), 'CUE', { font: '400 24px Cinzel', color: d.color });
    const s = c1('dj-pitch-' + d.id), t = (d.pitch / PITCH_RANGE + 1) / 2;
    txt(g, 'PITCH ' + (d.pitch >= 0 ? '+' : '') + (d.pitch * 100).toFixed(1) + '%', s.x + s.w / 2, 70, '400 18px Cinzel', CREAM, 'center');
    rr(g, s.x, s.y + 40, s.w, 8, 4); g.fillStyle = 'rgba(245,240,232,0.2)'; g.fill();
    g.fillStyle = 'rgba(245,240,232,0.5)'; g.fillRect(s.x + s.w / 2 - 1, s.y + 34, 2, 20);
    rr(g, s.x + t * s.w - 9, s.y + 30, 18, 28, 5); g.fillStyle = p.hover === s.id ? CREAM : d.color; g.fill();
  }

  // ---------------- mixer panel (tilted, between the decks) + mixer body ----------------
  const mixerBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.5), new THREE.MeshLambertMaterial({ color: '#161821' }));
  mixerBody.position.set(0, TABLE_H + 0.025, DECK_Z + 0.02); root.add(mixerBody); owned.push(mixerBody.geometry); ownedMats.push(mixerBody.material as THREE.Material);
  const mixerPanel = new Panel(640, 760, 0.44, 2, drawMixer);
  mixerPanel.mesh.rotation.x = -Math.PI / 2 + 0.42; mixerPanel.mesh.position.set(0, TABLE_H + 0.05 + Math.sin(0.42) * 0.26, DECK_Z + 0.02 + Math.cos(0.42) * 0.26 - 0.06);
  const MX = 40, MW = 560;
  mixerPanel.ctls.push(
    { id: 'dj-xf', kind: 'hbar', x: MX, y: 560, w: MW, h: 90, onDrag: v => { xf = v; applyXf(); mixerPanel.dirty = true; } },
    { id: 'dj-vol-A', kind: 'vfader', x: 50, y: 289, w: 110, h: 302, onDrag: v => setVol(decks[0], v) },
    { id: 'dj-vol-B', kind: 'vfader', x: 480, y: 289, w: 110, h: 302, onDrag: v => setVol(decks[1], v) },
    { id: 'dj-bass-A', kind: 'button', x: 180, y: 300, w: 130, h: 70, onPress: () => { decks[0].bassKill = !decks[0].bassKill; applyFilter(decks[0]); mixerPanel.dirty = true; } },
    { id: 'dj-filt-A', kind: 'button', x: 180, y: 385, w: 130, h: 70, onPress: () => { decks[0].lowCut = !decks[0].lowCut; applyFilter(decks[0]); mixerPanel.dirty = true; } },
    { id: 'dj-bass-B', kind: 'button', x: 330, y: 300, w: 130, h: 70, onPress: () => { decks[1].bassKill = !decks[1].bassKill; applyFilter(decks[1]); mixerPanel.dirty = true; } },
    { id: 'dj-filt-B', kind: 'button', x: 330, y: 385, w: 130, h: 70, onPress: () => { decks[1].lowCut = !decks[1].lowCut; applyFilter(decks[1]); mixerPanel.dirty = true; } },
    { id: 'dj-play-A', kind: 'button', x: 180, y: 470, w: 130, h: 64, onPress: () => play(decks[0]) },
    { id: 'dj-play-B', kind: 'button', x: 330, y: 470, w: 130, h: 64, onPress: () => play(decks[1]) },
  );
  function drawMixer(p: Panel) {
    const g = p.g; rr(g, 4, 4, p.W - 8, p.H - 8, 22); g.fillStyle = 'rgba(5,8,20,0.95)'; g.fill(); g.lineWidth = 4; g.strokeStyle = GOLD; g.stroke();
    txt(g, 'DJ MIXER', p.W / 2, 36, '400 26px Cinzel', GOLD, 'center');
    // readout
    rr(g, 24, 60, p.W - 48, 210, 14); g.fillStyle = '#02030a'; g.fill();
    decks.forEach((d, k) => {
      const y = 92 + k * 76;
      txt(g, d.id, 44, y, '400 34px Cinzel', d.color);
      txt(g, d.title, 84, y - 12, 'italic 400 28px "Playfair Display"', CREAM);
      const pct = d.pitch * 100;
      txt(g, (d.bpm * (1 + d.pitch)).toFixed(1) + ' bpm · ' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '% · ' + clock(d.pos), 84, y + 20, '400 22px Outfit', 'rgba(245,240,232,0.8)');
      const st = !d.loaded ? 'LOAD' : d.scratching ? 'SCRATCH' : d.playing ? '▶ PLAY' : '❚❚ PAUSE';
      txt(g, st, p.W - 44, y, '400 24px Cinzel', d.playing || d.scratching ? GREEN : CREAM, 'right');
    });
    txt(g, 'CROSSFADER  ' + (xf < 0.5 ? 'A ' + Math.round((1 - xf * 2) * 100) + '%' : xf > 0.5 ? 'B ' + Math.round((xf * 2 - 1) * 100) + '%' : 'CENTER'), p.W / 2, 244, '400 22px Cinzel', GOLD, 'center');
    const c1 = (id: string) => p.ctls.find(x => x.id === id)!;
    decks.forEach(d => {
      const f = c1('dj-vol-' + d.id), cx = f.x + f.w / 2;
      txt(g, 'VOL ' + d.id, cx, 282 - 0, '400 20px Cinzel', d.color, 'center');
      g.fillStyle = 'rgba(245,240,232,0.18)'; g.fillRect(cx - 4, 305, 8, 270);
      const ky = 575 - d.vol * 270; // same travel the shared vfader mapping uses (mixer: 305..575)
      rr(g, cx - 34, ky - 12, 68, 24, 6); g.fillStyle = p.hover === f.id ? CREAM : d.color; g.fill();
      button(p, c1('dj-bass-' + d.id), 'BASS KILL', { on: d.bassKill, color: d.color, font: '400 18px Cinzel' });
      button(p, c1('dj-filt-' + d.id), 'FILTER', { on: d.lowCut, color: d.color, font: '400 20px Cinzel' });
      button(p, c1('dj-play-' + d.id), d.playing ? '❚❚ ' + d.id : '▶ ' + d.id, { on: d.playing, color: d.color, font: '400 22px Cinzel' });
    });
    txt(g, 'EQ', p.W / 2, 280, '400 18px Cinzel', 'rgba(245,240,232,0.6)', 'center');
    // crossfader
    const s = c1('dj-xf');
    txt(g, 'A', s.x - 4, s.y + 50, '400 28px Cinzel', GOLD, 'right'); txt(g, 'B', s.x + s.w + 4, s.y + 50, '400 28px Cinzel', CYAN);
    rr(g, s.x, s.y + 44, s.w, 12, 6); g.fillStyle = 'rgba(245,240,232,0.2)'; g.fill();
    g.fillStyle = 'rgba(245,240,232,0.5)'; g.fillRect(s.x + s.w / 2 - 1, s.y + 36, 2, 28);
    rr(g, s.x + xf * s.w - 16, s.y + 18, 32, 64, 8); g.fillStyle = p.hover === s.id ? CREAM : GOLD; g.fill();
    txt(g, 'grab a platter to scratch · nudge', p.W / 2, 700, '400 22px Outfit', 'rgba(245,240,232,0.6)', 'center');
  }
  root.add(mixerPanel.mesh); c.addPanel(mixerPanel); panels.push(mixerPanel);
  for (const d of decks) d.panel = deckPanel(d);

  if (disposed) { cleanup(); throw new Error('dj decks switched off while loading'); }
  c.scene.add(root);

  // ---------------- load audio ----------------
  let loadMsg = 'loading…', bytes = 0;
  const loadState = { state: 'loading' as 'loading' | 'ready' | 'error', error: '' };
  void (async () => {
    try {
      await registerWorklet(ctx);
      const tracks = await Promise.all(DECKS.map(d => loadTrack(d.song)));
      if (disposed) return;
      tracks.forEach((t, i) => {
        const d = decks[i]; bytes += t.bytes;
        const node = new AudioWorkletNode(ctx, 'mn-dj-deck', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
        node.port.onmessage = e => { const m = e.data as { pos: number; playing: boolean }; d.pos = m.pos; if (d.playing && !m.playing) { d.playing = false; d.panel.dirty = true; mixerPanel.dirty = true; } };
        const L = t.buf.getChannelData(0).slice(), R = (t.buf.numberOfChannels > 1 ? t.buf.getChannelData(1) : t.buf.getChannelData(0)).slice();
        node.port.postMessage({ t: 'load', L, R, sr: t.buf.sampleRate }, [L.buffer, R.buffer]);
        node.connect(d.filter); d.node = node; d.dur = t.buf.duration; d.loaded = true; d.panel.dirty = true;
      });
      loadState.state = 'ready'; mixerPanel.dirty = true;
    } catch (e) { loadState.state = 'error'; loadState.error = String((e as Error)?.message || e); loadMsg = 'load failed'; console.warn('dj decks audio', e); for (const d of decks) d.panel.dirty = true; }
  })();

  // ---------------- platter scratch / nudge + physical buttons (rays + poke) ----------------
  const hits: { mesh: THREE.Object3D; deck: number; kind: 'platter' | 'start' | 'pitch' }[] = [];
  decks.forEach(d => d.group.traverse(o => {
    if (o.name === 'platter-hit') hits.push({ mesh: o, deck: d.i, kind: 'platter' });
    if (o.name === 'start-hit') hits.push({ mesh: o, deck: d.i, kind: 'start' });
    if (d.knob.includes(o)) hits.push({ mesh: o, deck: d.i, kind: 'pitch' });
  }));
  // start ring isn't merged with the button? start_button bucket name is start_button. ok
  interface Grab { deck: number; kind: 'platter' | 'pitch'; lastA: number; lastT: number; vel: number; pitch0: number; z0: number; moved: number }
  const grabs = new Map<string, Grab>();
  const tmp = new THREE.Vector3();
  function platterAngle(d: Deck, rc: THREE.Raycaster) {
    d.group.updateMatrixWorld(true);
    const c0 = d.group.localToWorld(spinC.clone()), n = new THREE.Vector3(0, 1, 0).transformDirection(d.group.matrixWorld);
    const p = rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, c0), new THREE.Vector3()); if (!p) return null;
    d.group.worldToLocal(p); return Math.atan2(p.z - spinC.z, p.x - spinC.x);
  }
  function pickHit(rc: THREE.Raycaster) {
    const list = hits.map(h => h.mesh); const r = rc.intersectObjects(list, false)[0]; if (!r) return null;
    // panels in front of the deck win
    for (const p of panels) { const h = p.pick(rc); if (h && h.distance < r.distance) return null; }
    return { ...hits.find(h => h.mesh === r.object)!, distance: r.distance };
  }
  function platterScratch(d: Deck, on: boolean, v = 0) { d.scratching = on; send(d, on ? { t: 'scratch', on: true, v } : { t: 'scratch', on: false }); mixerPanel.dirty = true; }
  function press(pid: string, rc: THREE.Raycaster): boolean {
    if (disposed || !root.visible) return false;
    const h = pickHit(rc); if (!h) return false; eng.resume();
    const d = decks[h.deck];
    if (h.kind === 'start') { play(d); return true; }
    if (h.kind === 'pitch') { const q = pitchLocal(d, rc); grabs.set(pid, { deck: d.i, kind: 'pitch', lastA: 0, lastT: performance.now(), vel: 0, pitch0: d.pitch, z0: q ?? 0, moved: 0 }); return true; }
    const a = platterAngle(d, rc); if (a === null) return false;
    grabs.set(pid, { deck: d.i, kind: 'platter', lastA: a, lastT: performance.now(), vel: 0, pitch0: 0, z0: 0, moved: 0 });
    platterScratch(d, true, 0); return true;
  }
  function pitchLocal(d: Deck, rc: THREE.Raycaster) {
    d.group.updateMatrixWorld(true);
    const k = d.knob[0]; const c0 = new THREE.Vector3().setFromMatrixPosition(k.matrixWorld); c0.y = d.group.localToWorld(new THREE.Vector3(0, 0.085, 0)).y;
    const n = new THREE.Vector3(0, 1, 0).transformDirection(d.group.matrixWorld);
    const p = rc.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, c0), tmp); if (!p) return null;
    return d.group.worldToLocal(p.clone()).z;
  }
  function drag(pid: string, rc: THREE.Raycaster) {
    const g = grabs.get(pid); if (!g) return; const d = decks[g.deck], now = performance.now();
    if (g.kind === 'pitch') { const z = pitchLocal(d, rc); if (z !== null) setPitch(d, (g.pitch0 / PITCH_RANGE) - (z - g.z0) / 0.05); return; }
    const a = platterAngle(d, rc); if (a === null) return;
    let da = a - g.lastA; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const dt = Math.max(0.008, (now - g.lastT) / 1000);
    // angle here is atan2(z, x); the record spins clockwise seen from above = decreasing atan2
    const revs = -da / (2 * Math.PI), inst = revs / dt / REV_PER_SEC;
    g.vel = g.vel * 0.4 + inst * 0.6; g.moved += Math.abs(da); g.lastA = a; g.lastT = now;
    d.angle += da;
    platterScratch(d, true, THREE.MathUtils.clamp(g.vel, -4, 4));
  }
  function release(pid: string) {
    const g = grabs.get(pid); if (!g) return false; grabs.delete(pid);
    if (g.kind === 'platter') platterScratch(decks[g.deck], false);
    return true;
  }
  // poke: fingertip / controller tip near the physical start button
  const armed = [true, true];
  function poke(points: THREE.Vector3[]) {
    if (disposed || !root.visible) return;
    decks.forEach((d, i) => {
      const b = d.startBtn[0]; if (!b || !points.length) return;
      const c0 = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld);
      const dist = Math.min(...points.map(p => p.distanceTo(c0)));
      if (dist < 0.06 && armed[i]) { armed[i] = false; play(d); } else if (dist > 0.12) armed[i] = true;
    });
  }

  // ---------------- frame ----------------
  let last = performance.now(), meterT = 0;
  const meterBuf = new Float32Array(1024);
    function tick() {
    if (disposed) return; const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const d of decks) {
      let r = 0;
      if (d.scratching) { const g = [...grabs.values()].find(x => x.deck === d.i && x.kind === 'platter'); if (g) { if (now - g.lastT > 90) { g.vel *= 0.8; send(d, { t: 'srate', v: g.vel }); } r = g.vel; } }
      else if (d.playing) r = rate(d);
      d.angle -= r * REV_PER_SEC * 2 * Math.PI * dt; d.spin.rotation.y = d.angle;
      if (d.led) d.led.emissiveIntensity = d.playing ? 1 : 0.35;
      if (d.playing || d.scratching) { d.panel.dirty = true; mixerPanel.dirty = true; }
    }
    if (now - meterT > 60) {
      meterT = now;
      for (const d of decks) { d.an.getFloatTimeDomainData(meterBuf); let m = 0; for (let j = 0; j < meterBuf.length; j++) m = Math.max(m, Math.abs(meterBuf[j])); d.level = m; }
    }
    for (const p of panels) p.redraw(now / 1000, 0.1);
  }

  function cleanup() {
    for (const d of decks) {
      d.playing = false;
      if (d.node) { d.node.port.postMessage({ t: 'play', v: false }); d.node.port.postMessage({ t: 'scratch', on: false }); d.node.port.onmessage = null; d.node.disconnect(); d.node = null; }
      for (const n of [d.filter, d.volGain, d.xfGain, d.an]) n.disconnect();
    }
    master.disconnect();
    for (const p of panels) { c.removePanel(p); p.dispose(); }
    disposeTree(root);
    for (const g of owned) g.dispose();
    for (const m of ownedMats) m.dispose();
    grabs.clear();
  }
  function dispose() { if (disposed) return; disposed = true; cleanup(); }

  const api = {
    root, decks, loadState,
    state: () => ({
      load: loadState.state, error: loadState.error, bytes, xf: +xf.toFixed(3),
      xfGains: decks.map(d => +d.xfGain.gain.value.toFixed(3)),
      decks: decks.map(d => ({ id: d.id, title: d.title, loaded: d.loaded, playing: d.playing, pos: +d.pos.toFixed(2), dur: +d.dur.toFixed(1), pitch: +(d.pitch * 100).toFixed(2),
        rate: +rate(d).toFixed(3), cue: +d.cue.toFixed(2), vol: d.vol, bassKill: d.bassKill, filter: d.lowCut, filterType: d.filter.type, filterHz: Math.round(d.filter.frequency.value),
        scratching: d.scratching, angle: +d.angle.toFixed(3), level: +d.level.toFixed(3), visible: d.group.visible })),
    }),
    play: (i: number, on?: boolean) => play(decks[i], on), cue: (i: number) => cue(decks[i]), setPitch: (i: number, v: number) => setPitch(decks[i], v),
    setXf: (v: number) => { xf = v; applyXf(); },
    ctlWorld(id: string) {
      for (const p of panels) { const k = p.ctls.find(x => x.id === id); if (k) return p.worldAt(k.x + k.w / 2, k.y + k.h / 2); }
      throw new Error('no dj ctl ' + id);
    },
    ctlPoint(id: string, f: number) {
      for (const p of panels) { const k = p.ctls.find(x => x.id === id); if (!k) continue; return k.kind === 'vfader' ? p.worldAt(k.x + k.w / 2, 575 - f * 270) : p.worldAt(k.x + f * k.w, k.y + k.h / 2); }
      throw new Error('no dj ctl ' + id);
    },
    platterWorld(i: number) { const d = decks[i]; d.group.updateMatrixWorld(true); return d.group.localToWorld(spinC.clone().add(new THREE.Vector3(0.09, 0.03, 0))); },
    startWorld(i: number) { const b = decks[i].startBtn[0]; return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); },
    deckInfo() {
      return decks.map(d => { const b = new THREE.Box3().setFromObject(d.group); return { id: d.id, min: b.min.toArray().map(v => +v.toFixed(2)), max: b.max.toArray().map(v => +v.toFixed(2)), meshes: d.group.children.length }; });
    },
    bounds() { const b = new THREE.Box3().setFromObject(root); return { min: b.min.toArray().map(v => +v.toFixed(2)), max: b.max.toArray().map(v => +v.toFixed(2)) }; },
    meshes() { let n = 0; root.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible && (o as THREE.Mesh).material && ((o as THREE.Mesh).material as THREE.Material).visible !== false) n++; }); return n; },
  };
  return { panels, tick, dispose, api, press, drag, release, poke, dragging: (pid: string) => grabs.has(pid) } as LabTool;
}

function disposeGltf(scene: THREE.Object3D, keep?: Set<THREE.BufferGeometry>) {
  scene.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    if (!keep?.has(m.geometry)) m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
  });
}
