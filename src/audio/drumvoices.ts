// Synthesized drum voices, shared by the drum kit and the Music Lab (rhythm, song maker). Rendered once per page with
// OfflineAudioContext: oscillators, filtered noise and pitch envelopes. No samples, so no third-party licenses.
export type Voice = 'kick' | 'snare' | 'hihat' | 'hihatOpen' | 'tom1' | 'tom2' | 'crash' | 'ride';
const SR = 48000;
async function render(dur: number, build: (c: OfflineAudioContext, noise: AudioBuffer) => void) {
  const c = new OfflineAudioContext(1, Math.ceil(dur * SR), SR);
  const noise = c.createBuffer(1, Math.ceil(dur * SR), SR), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  build(c, noise); return c.startRendering();
}
function env(c: BaseAudioContext, peak: number, decay: number, attack = 0.001) { const g = c.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.exponentialRampToValueAtTime(peak, attack); g.gain.exponentialRampToValueAtTime(0.0001, attack + decay); g.connect(c.destination); return g; }
function noiseSrc(c: OfflineAudioContext, n: AudioBuffer) { const s = c.createBufferSource(); s.buffer = n; s.start(0); return s; }
function filt(c: BaseAudioContext, type: BiquadFilterType, f: number, q = 0.7) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function tone(c: OfflineAudioContext, type: OscillatorType, f0: number, f1: number, glide: number, out: AudioNode, dur: number) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, 0); o.frequency.exponentialRampToValueAtTime(f1, glide); o.connect(out); o.start(0); o.stop(dur); }
function metal(c: OfflineAudioContext, out: AudioNode, dur: number) { for (const r of [2, 3, 4.16, 5.43, 6.79, 8.21]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = 40 * r * 1.7; o.connect(out); o.start(0); o.stop(dur); } }
const SOUNDS: Record<Voice, () => Promise<AudioBuffer>> = {
  kick: () => render(0.5, (c, n) => { tone(c, 'sine', 160, 42, 0.12, env(c, 1, 0.45), 0.5); const f = filt(c, 'lowpass', 3000); noiseSrc(c, n).connect(f); f.connect(env(c, 0.25, 0.01)); }),
  snare: () => render(0.35, (c, n) => { const f = filt(c, 'highpass', 1400); noiseSrc(c, n).connect(f); f.connect(env(c, 0.7, 0.22)); tone(c, 'triangle', 200, 160, 0.08, env(c, 0.6, 0.12), 0.3); }),
  hihat: () => render(0.12, (c, n) => { const h = filt(c, 'highpass', 7500), b = filt(c, 'bandpass', 10000, 0.8); noiseSrc(c, n).connect(h); h.connect(b); b.connect(env(c, 0.55, 0.06)); const m = filt(c, 'highpass', 8000); metal(c, m, 0.12); m.connect(env(c, 0.08, 0.05)); }),
  hihatOpen: () => render(0.6, (c, n) => { const h = filt(c, 'highpass', 7000), b = filt(c, 'bandpass', 9500, 0.7); noiseSrc(c, n).connect(h); h.connect(b); b.connect(env(c, 0.5, 0.5)); const m = filt(c, 'highpass', 7500); metal(c, m, 0.6); m.connect(env(c, 0.08, 0.45)); }),
  tom1: () => render(0.6, (c, n) => { tone(c, 'sine', 210, 125, 0.25, env(c, 0.9, 0.5), 0.6); const f = filt(c, 'bandpass', 1200); noiseSrc(c, n).connect(f); f.connect(env(c, 0.15, 0.03)); }),
  tom2: () => render(0.7, (c, n) => { tone(c, 'sine', 150, 88, 0.3, env(c, 0.95, 0.6), 0.7); const f = filt(c, 'bandpass', 900); noiseSrc(c, n).connect(f); f.connect(env(c, 0.15, 0.03)); }),
  crash: () => render(2.2, (c, n) => { const h = filt(c, 'highpass', 4500); noiseSrc(c, n).connect(h); h.connect(env(c, 0.5, 2.0, 0.002)); const m = filt(c, 'highpass', 6000); metal(c, m, 2.2); m.connect(env(c, 0.07, 1.4, 0.002)); }),
  ride: () => render(1.8, (c, n) => { const b = filt(c, 'bandpass', 5200, 1.2); metal(c, b, 1.8); b.connect(env(c, 0.18, 1.6)); const h = filt(c, 'highpass', 8000); noiseSrc(c, n).connect(h); h.connect(env(c, 0.12, 0.5)); tone(c, 'sine', 2900, 2850, 1, env(c, 0.06, 1.2), 1.8); }),
};


let cache: Promise<Record<Voice, AudioBuffer>> | null = null;
/** All voices, rendered once and cached (48 kHz mono AudioBuffers). */
export function loadVoices(): Promise<Record<Voice, AudioBuffer>> {
  if (!cache) cache = Promise.all((Object.keys(SOUNDS) as Voice[]).map(async id => [id, await SOUNDS[id]()] as const)).then(e => Object.fromEntries(e) as Record<Voice, AudioBuffer>);
  cache.catch(() => { cache = null; }); return cache;
}
