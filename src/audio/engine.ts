// Web Audio stem player + mic recorder for the control room and vocal booth. No libraries, no server.
import { SONG, type StemDef } from './song';

const BASE = import.meta.env.BASE_URL;
export interface Strip { def: StemDef; buf: AudioBuffer | null; gain: GainNode; an: AnalyserNode; fader: number; mute: boolean; solo: boolean; level: number; src: AudioBufferSourceNode | null }
type Listener = () => void;
// 2048-sample window (~43 ms) read ~20x a second: catches short peaks, still trivial CPU
const tmp = new Float32Array(2048);
function peak(an: AnalyserNode) { an.getFloatTimeDomainData(tmp); let m = 0; for (let i = 0; i < an.fftSize; i++) { const a = Math.abs(tmp[i]); if (a > m) m = a; } return m; }
const decode = (ctx: AudioContext, ab: ArrayBuffer) => new Promise<AudioBuffer>((res, rej) => { ctx.decodeAudioData(ab, res, e => rej(e || new Error('Could not decode audio'))); });

export class Engine {
  ctx: AudioContext | null = null;
  strips: Strip[] = [];
  master!: GainNode; masterAn!: AnalyserNode; masterFader = 0.85; masterLevel = 0;
  loadState: 'idle' | 'loading' | 'ready' | 'error' = 'idle'; loadPct = 0; loadError = '';
  duration = 0; playing = false; offset = 0; startCtx = 0; vocalsOff = false;
  private job: Promise<void> | null = null; private listeners: Listener[] = [];
  onChange(fn: Listener) { this.listeners.push(fn); }
  changed() { for (const f of this.listeners) f(); }

  ensureCtx(): AudioContext {
    if (this.ctx) return this.ctx;
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    let ctx: AudioContext; try { ctx = new C({ latencyHint: 'interactive', sampleRate: 48000 }); } catch { ctx = new C({ latencyHint: 'interactive' }); } this.ctx = ctx;
    this.master = ctx.createGain(); this.masterAn = ctx.createAnalyser(); this.masterAn.fftSize = 2048;
    this.master.connect(this.masterAn); this.masterAn.connect(ctx.destination);
    this.strips = SONG.stems.map(def => { const gain = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 2048; gain.connect(an); an.connect(this.master); return { def, buf: null, gain, an, fader: 0.8, mute: false, solo: false, level: 0, src: null }; });
    { const gain = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 2048; gain.connect(an); an.connect(this.master); this.take = { def: { id: 'drumtake', label: 'DRUM TAKE', file: '', color: '#ff5fa2' }, buf: null, gain, an, fader: 0.8, mute: false, solo: false, level: 0, src: null }; }
    { const gain = ctx.createGain(), an = ctx.createAnalyser(); an.fftSize = 2048; gain.connect(an); an.connect(this.master); this.lab = { def: { id: 'lab', label: 'LAB', file: '', color: '#6fd3ff' }, buf: null, gain, an, fader: 0.8, mute: false, solo: false, level: 0, src: null }; }
    this.applyGains(); return ctx;
  }
  /** Recorded drum take, placed at song time 'offset'; plays with the stems and has its own mixer strip. */
  take: Strip | null = null; takeOffset = 0; takeOff = false;
  /** Music Lab output (all lab tools + lab take playback feed lab.gain). Inactive (greyed) while no lab tool is on. */
  lab: Strip | null = null; labActive = false;
  setLabActive(v: boolean) { if (this.labActive === v) return; this.labActive = v; this.applyGains(); this.changed(); }
  setTake(buf: AudioBuffer | null, offset: number) { this.ensureCtx(); this.take!.buf = buf; this.takeOffset = offset; this.applyGains(); this.changed(); }
  setTakeOff(v: boolean) { this.takeOff = v; this.applyGains(); }
  private all(): Strip[] { const a = [...this.strips]; if (this.take) a.push(this.take); if (this.lab) a.push(this.lab); return a; }
  /** A strip that currently has something to play (stems always; DRUM TAKE once recorded; LAB while a lab tool is on). */
  active(s: Strip) { return s === this.take ? !!s.buf && !this.takeOff : s === this.lab ? this.labActive : true; }
  /** Audio may only start after a user gesture (a click, a trigger pull, Enter VR). */
  resume() { const c = this.ensureCtx(); if (c.state === 'suspended') c.resume().catch(() => {}); }

  /** Fetch + decode the stems (lazily, the first time you reach the control room or booth). Retries after an error. */
  load(): Promise<void> {
    if (this.job) return this.job;
    const ctx = this.ensureCtx(); this.loadState = 'loading'; this.loadPct = 0; this.changed();
    const done = new Array(this.strips.length).fill(0);
    this.job = Promise.all(this.strips.map(async (s, i) => {
      const url = BASE + 'audio/' + SONG.slug + '/' + s.def.file;
      const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + url);
      const total = +(r.headers.get('content-length') || 0); let ab: ArrayBuffer;
      if (r.body && total) {
        const rd = r.body.getReader(), parts: Uint8Array[] = []; let got = 0;
        for (;;) { const { done: d, value } = await rd.read(); if (d) break; if (value) { parts.push(value); got += value.length; done[i] = got / total * 0.8; this.loadPct = done.reduce((a, b) => a + b, 0) / done.length; this.changed(); } }
        const u = new Uint8Array(got); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; } ab = u.buffer;
      } else ab = await r.arrayBuffer();
      s.buf = await decode(ctx, ab); done[i] = 1; this.loadPct = done.reduce((a, b) => a + b, 0) / done.length; this.changed();
    })).then(() => { this.duration = Math.max(...this.strips.map(s => s.buf!.duration)); this.loadState = 'ready'; this.changed(); },
      e => { this.loadState = 'error'; this.loadError = String((e && e.message) || e); this.job = null; this.changed(); console.warn('stems', e); });
    return this.job;
  }

  applyGains() {
    if (!this.ctx) return; const t = this.ctx.currentTime, anySolo = this.all().some(s => s.solo && this.active(s));
    for (const s of this.all()) { const on = !s.mute && (!anySolo || s.solo) && !(this.vocalsOff && s.def.vocal) && this.active(s); s.gain.gain.setTargetAtTime(on ? s.fader * s.fader : 0, t, 0.015); }
    this.master.gain.setTargetAtTime(this.masterFader * this.masterFader, t, 0.015);
  }
  position() { return this.playing && this.ctx ? Math.min(this.duration, this.offset + Math.max(0, this.ctx.currentTime - this.startCtx)) : this.offset; }
  /** Start all stems in sync at context time 'when' from song time 'from'. */
  startAt(when: number, from: number) {
    if (this.loadState !== 'ready' || !this.ctx) return; this.stopSources();
    from = Math.max(0, Math.min(from, this.duration - 0.05));
    for (const s of this.strips) { const src = this.ctx.createBufferSource(); src.buffer = s.buf; src.connect(s.gain); src.start(when, from); s.src = src; }
    const tk = this.take;
    if (tk && tk.buf) { const pos = from - this.takeOffset; if (pos < tk.buf.duration) { const src = this.ctx.createBufferSource(); src.buffer = tk.buf; src.connect(tk.gain); src.start(pos >= 0 ? when : when - pos, Math.max(0, pos)); tk.src = src; } }
    const first = this.strips[0].src!; first.onended = () => { if (this.strips[0].src === first && this.playing) { this.playing = false; this.offset = 0; this.changed(); } };
    this.offset = from; this.startCtx = when; this.playing = true; this.changed();
  }
  play() { if (this.loadState !== 'ready') return; this.resume(); this.startAt(this.ctx!.currentTime + 0.05, this.offset >= this.duration - 0.1 ? 0 : this.offset); }
  pause() { if (!this.playing) return; this.offset = this.position(); this.stopSources(); this.playing = false; this.changed(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  stop() { this.stopSources(); this.playing = false; this.offset = 0; this.changed(); }
  restart() { this.offset = 0; this.play(); }
  seek(t: number) { t = Math.max(0, Math.min(t, this.duration)); if (this.playing) this.startAt(this.ctx!.currentTime + 0.03, t); else { this.offset = t; this.changed(); } }
  private stopSources() { for (const s of this.all()) { if (s.src) { s.src.onended = null; try { s.src.stop(); } catch { /* not started */ } s.src.disconnect(); s.src = null; } } }
  setVocalsOff(v: boolean) { this.vocalsOff = v; this.applyGains(); }
  /** 3D spatial HRTF routing for Stop 6 (Room Mix). Bypassed everywhere else so stereo stays 100% unchanged. */
  spatial = false;
  panners: PannerNode[] = [];
  private pannerPos: [number, number, number][] = [];
  private listenerState = {
    pos: [0, 1.6, 0] as [number, number, number],
    fwd: [0, 0, -1] as [number, number, number],
    up: [0, 1, 0] as [number, number, number],
  };

  private ensurePanners() {
    const ctx = this.ensureCtx();
    if (this.panners.length === this.strips.length) return;
    this.panners = this.strips.map((_, i) => {
      const p = ctx.createPanner();
      try { p.panningModel = 'HRTF'; } catch { p.panningModel = 'equalpower'; }
      p.distanceModel = 'inverse';
      p.refDistance = 1.2;
      p.maxDistance = 14;
      p.rolloffFactor = 1.8;
      p.coneInnerAngle = 360;
      p.coneOuterAngle = 360;
      p.coneOuterGain = 1;
      const pos = this.pannerPos[i];
      if (pos) this.applyPannerPos(p, pos[0], pos[1], pos[2]);
      return p;
    });
  }

  private applyPannerPos(p: PannerNode, x: number, y: number, z: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    try {
      if (p.positionX) {
        p.positionX.setValueAtTime(x, t);
        p.positionY.setValueAtTime(y, t);
        p.positionZ.setValueAtTime(z, t);
      } else if (typeof p.setPosition === 'function') {
        p.setPosition(x, y, z);
      }
    } catch { /* fallback for older Web Audio implementations */ }
  }

  setSpatialMode(enabled: boolean) {
    this.ensureCtx();
    if (this.spatial === enabled) return;
    this.spatial = enabled;
    if (enabled) {
      this.ensurePanners();
      this.strips.forEach((s, i) => {
        try { s.an.disconnect(); } catch { /* */ }
        try { this.panners[i].disconnect(); } catch { /* */ }
        s.an.connect(this.panners[i]);
        this.panners[i].connect(this.master);
        const pos = this.pannerPos[i];
        if (pos) this.applyPannerPos(this.panners[i], pos[0], pos[1], pos[2]);
      });
    } else {
      this.strips.forEach((s, i) => {
        try { s.an.disconnect(); } catch { /* */ }
        if (this.panners[i]) { try { this.panners[i].disconnect(); } catch { /* */ } }
        s.an.connect(this.master);
      });
    }
    this.changed();
  }

  setStemPosition(i: number, x: number, y: number, z: number) {
    this.pannerPos[i] = [x, y, z];
    if (this.panners[i]) this.applyPannerPos(this.panners[i], x, y, z);
  }

  syncListener(px: number, py: number, pz: number, fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) {
    this.listenerState.pos = [px, py, pz];
    this.listenerState.fwd = [fx, fy, fz];
    this.listenerState.up = [ux, uy, uz];
    if (!this.ctx) return;
    const L = this.ctx.listener, t = this.ctx.currentTime;
    try {
      if (L.positionX) {
        L.positionX.setValueAtTime(px, t);
        L.positionY.setValueAtTime(py, t);
        L.positionZ.setValueAtTime(pz, t);
      } else if (typeof L.setPosition === 'function') {
        L.setPosition(px, py, pz);
      }
      if (L.forwardX && L.upX) {
        L.forwardX.setValueAtTime(fx, t);
        L.forwardY.setValueAtTime(fy, t);
        L.forwardZ.setValueAtTime(fz, t);
        L.upX.setValueAtTime(ux, t);
        L.upY.setValueAtTime(uy, t);
        L.upZ.setValueAtTime(uz, t);
      } else if (typeof L.setOrientation === 'function') {
        L.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    } catch { /* older Web Audio listener fallback */ }
  }

  getSpatialDebug() {
    const L = this.ctx?.listener;
    const lPos: [number, number, number] = L && L.positionX
      ? [L.positionX.value, L.positionY.value, L.positionZ.value]
      : this.listenerState.pos;
    const lFwd: [number, number, number] = L && L.forwardX
      ? [L.forwardX.value, L.forwardY.value, L.forwardZ.value]
      : this.listenerState.fwd;
    const lUp: [number, number, number] = L && L.upX
      ? [L.upX.value, L.upY.value, L.upZ.value]
      : this.listenerState.up;
    return {
      spatial: this.spatial,
      listener: { pos: lPos, fwd: lFwd, up: lUp },
      panners: this.strips.map((s, i) => {
        const p = this.panners[i];
        const pos: [number, number, number] = p && p.positionX
          ? [p.positionX.value, p.positionY.value, p.positionZ.value]
          : (this.pannerPos[i] || [0, 0, 0]);
        return {
          id: s.def.id,
          connected: this.spatial && !!p,
          model: p ? p.panningModel : 'none',
          distanceModel: p ? p.distanceModel : 'none',
          refDistance: p ? p.refDistance : 0,
          maxDistance: p ? p.maxDistance : 0,
          rolloffFactor: p ? p.rolloffFactor : 0,
          pos,
        };
      }),
    };
  }

  /** Cheap peak meters (called a few times a second, not per sample). */
  meter() {
    if (!this.ctx) return;
    for (const s of this.all()) s.level = Math.max(peak(s.an), s.level * 0.8);
    this.masterLevel = Math.max(peak(this.masterAn), this.masterLevel * 0.8);
  }
}

// ---------------- vocal booth recorder ----------------
const WORKLET = 'class R extends AudioWorkletProcessor{constructor(){super();this.on=false;this.b=new Float32Array(4096);this.n=0;this.f=0;this.port.onmessage=e=>{this.on=e.data;if(!this.on)this.flush()}}' +
  'flush(){if(this.n){this.port.postMessage({frame:this.f,data:this.b.slice(0,this.n)});this.n=0}}' +
  'process(i){const c=i[0]&&i[0][0];if(this.on&&c){if(!this.n)this.f=currentFrame;this.b.set(c,this.n);this.n+=c.length;if(this.n>4096-128)this.flush()}return true}}registerProcessor("mn-rec",R)';

export type MicState = 'off' | 'asking' | 'ready' | 'denied' | 'nomic' | 'unsupported' | 'error';
export class Recorder {
  state: MicState = 'off'; message = ''; clean = true; level = 0;
  stream: MediaStream | null = null;
  private src: MediaStreamAudioSourceNode | null = null; private an: AnalyserNode | null = null; private node: AudioNode | null = null; private sink: GainNode | null = null;
  private post: ((on: boolean) => void) | null = null;
  private chunks: { frame: number; data: Float32Array }[] = [];
  recording = false; recStartFrame = 0;
  constructor(private eng: Engine) {}

  async open(): Promise<boolean> {
    if (this.state === 'ready') return true;
    const ctx = this.eng.ensureCtx(); this.eng.resume();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { this.state = 'unsupported'; this.message = 'This browser has no microphone access (it needs HTTPS and a recent browser).'; this.eng.changed(); return false; }
    this.state = 'asking'; this.message = ''; this.eng.changed();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: this.clean, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    } catch (e) {
      const n = (e as { name?: string }).name || '';
      if (n === 'NotAllowedError' || n === 'SecurityError') { this.state = 'denied'; this.message = 'Mic is blocked. Exit VR, tap the lock icon next to the address, allow Microphone, then reload.'; }
      else if (n === 'NotFoundError' || n === 'OverconstrainedError') { this.state = 'nomic'; this.message = 'No microphone found.'; }
      else { this.state = 'error'; this.message = 'Mic error: ' + ((e as Error).message || n); }
      this.eng.changed(); return false;
    }
    this.src = ctx.createMediaStreamSource(this.stream);
    this.an = ctx.createAnalyser(); this.an.fftSize = 2048; this.src.connect(this.an);
    this.sink = ctx.createGain(); this.sink.gain.value = 0; this.sink.connect(ctx.destination);
    let node: AudioNode | null = null;
    try {
      if (!ctx.audioWorklet) throw new Error('no worklet');
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      const w = new AudioWorkletNode(ctx, 'mn-rec', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      w.port.onmessage = e => { if (this.recording || e.data) this.chunks.push(e.data as { frame: number; data: Float32Array }); };
      this.post = on => w.port.postMessage(on); node = w;
    } catch {
      // fallback for browsers without AudioWorklet
      const sp = ctx.createScriptProcessor(2048, 1, 1); let on = false;
      sp.onaudioprocess = e => { if (!on) return; const t = e.playbackTime - 2048 / ctx.sampleRate; this.chunks.push({ frame: Math.round(t * ctx.sampleRate), data: e.inputBuffer.getChannelData(0).slice() }); };
      this.post = v => { on = v; }; node = sp;
    }
    this.src.connect(node); node.connect(this.sink); this.node = node;
    this.state = 'ready'; this.eng.changed(); return true;
  }
  close() {
    this.stopRec();
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    for (const n of [this.src, this.an, this.node, this.sink]) n?.disconnect();
    this.stream = null; this.src = this.an = null; this.node = this.sink = null; this.post = null;
    if (this.state === 'ready' || this.state === 'asking') this.state = 'off'; this.level = 0; this.eng.changed();
  }
  async setClean(v: boolean) { this.clean = v; if (this.state === 'ready') { this.close(); await this.open(); } else this.eng.changed(); }
  meter() { this.level = this.an ? Math.max(peak(this.an), this.level * 0.8) : 0; }
  /** Begin capturing at context time 'when' (sample-accurate with the AudioWorklet). */
  startRec(when: number) { if (!this.post || !this.eng.ctx) return; this.chunks = []; this.recStartFrame = Math.round(when * this.eng.ctx.sampleRate); this.recording = true; this.post(true); }
  stopRec() { if (!this.recording) return; this.recording = false; this.post?.(false); }
  /** Stitch the captured chunks into one mono take that starts exactly at the record start time. */
  async take(): Promise<Float32Array> {
    await new Promise(r => setTimeout(r, 150)); // let the last worklet chunk arrive
    let end = 0; for (const c of this.chunks) end = Math.max(end, c.frame + c.data.length - this.recStartFrame);
    const out = new Float32Array(Math.max(0, end));
    for (const c of this.chunks) { const o = c.frame - this.recStartFrame; const from = Math.max(0, -o); if (from < c.data.length) out.set(c.data.subarray(from), o + from); }
    this.chunks = []; return out;
  }
}

/** 16-bit PCM WAV: one array = mono, two = stereo (interleaved). */
export function wav(input: Float32Array | Float32Array[], rate: number): Blob {
  const chs = Array.isArray(input) ? input : [input], nc = chs.length, n = chs[0].length, bytes = n * nc * 2;
  const b = new ArrayBuffer(44 + bytes), v = new DataView(b);
  const s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2 * nc, true); v.setUint16(32, 2 * nc, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, bytes, true);
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const x = Math.max(-1, Math.min(1, chs[c][i])); v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2; }
  return new Blob([b], { type: 'audio/wav' });
}
