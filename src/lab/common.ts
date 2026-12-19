// Shared pieces for the Music Lab tools (lazy-loaded chunks): context, tool contract, music theory, small synth voices.
import type * as THREE from 'three';
import type { Engine } from '../audio/engine';
import type { Panel } from '../audio/panel';
import { SONG } from '../audio/song';

export interface Transport {
  readonly bpm: number; readonly stepDur: number;   // 16th-note steps
  /** Called slightly ahead of time with the absolute step index (song-locked) and its audio-clock time. Returns unsubscribe. */
  on(fn: (step: number, time: number) => void): () => void;
  running(): boolean;
  /** Step index sounding right now (for playheads), or -1 when stopped. */
  currentStep(): number;
}
export interface LabCtx { eng: Engine; ctx: AudioContext; transport: Transport; out: GainNode; group: THREE.Group; addPanel(p: Panel): void; removePanel(p: Panel): void }
export interface LabTool {
  panels: Panel[]; tick?(now: number): void; dispose(): void; api: Record<string, unknown>;
  /** Optional 3D (non-panel) input, used by DJ DECKS: rays on meshes + poke points. */
  press?(pid: string, rc: THREE.Raycaster): boolean; drag?(pid: string, rc: THREE.Raycaster): void; release?(pid: string): boolean;
  dragging?(pid: string): boolean; poke?(points: THREE.Vector3[]): void;
}

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const keyName = () => NAMES[SONG.key.root] + (SONG.key.minor ? ' minor' : ' major');
/** Tonic around middle C. */
export const tonic = () => { const m = 60 + SONG.key.root; return m > 64 ? m - 12 : m; };
/** 8 pentatonic notes in the song's key, low to high (minor pentatonic for minor keys): always sounds good. */
export function pentatonic(): number[] {
  const steps = SONG.key.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], t = tonic(), out: number[] = [];
  for (let i = 0; out.length < 8; i++) out.push(t + steps[i % 5] + 12 * Math.floor(i / 5));
  return out;
}
/** The 6 most useful diatonic triads of the song's key, with roman numerals and names. */
export function chords(): { roman: string; name: string; notes: number[] }[] {
  const sc = SONG.key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const degs = SONG.key.minor ? [0, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5];
  const romanM = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'], romanm = ['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII'];
  const t = tonic() - 12;
  return degs.map(d => {
    const n = [0, 2, 4].map(k => t + sc[(d + k) % 7] + 12 * Math.floor((d + k) / 7));
    const third = (n[1] - n[0] + 12) % 12, fifth = (n[2] - n[0] + 12) % 12;
    const q = third === 3 ? (fifth === 6 ? 'dim' : 'm') : '';
    return { roman: (SONG.key.minor ? romanm : romanM)[d], name: NAMES[(n[0] % 12 + 12) % 12] + q, notes: n };
  });
}
/** Soft mallet/pluck voice: triangle + sine an octave up, quick decay. */
export function pluck(ctx: BaseAudioContext, out: AudioNode, time: number, midi: number, vel = 0.8, dur = 0.5) {
  const f = midiHz(midi), g = ctx.createGain(); g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(0.28 * vel, time + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, time + dur); g.connect(out);
  const a = ctx.createOscillator(), b = ctx.createOscillator(), gb = ctx.createGain(); a.type = 'triangle'; a.frequency.value = f; b.type = 'sine'; b.frequency.value = f * 2; gb.gain.value = 0.25;
  a.connect(g); b.connect(gb); gb.connect(g); a.start(time); b.start(time); a.stop(time + dur + 0.05); b.stop(time + dur + 0.05);
  a.onended = () => { g.disconnect(); gb.disconnect(); };
}
/** Warm synth note: two detuned saws through a closing low-pass. */
export function synthNote(ctx: BaseAudioContext, out: AudioNode, time: number, midi: number, vel = 0.7, dur = 0.35) {
  const f = midiHz(midi), lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.Q.value = 2;
  lp.frequency.setValueAtTime(400 + 3200 * vel, time); lp.frequency.exponentialRampToValueAtTime(500, time + dur);
  g.gain.setValueAtTime(0.0001, time); g.gain.exponentialRampToValueAtTime(0.16 * vel, time + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  lp.connect(g); g.connect(out);
  for (const d of [-7, 7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(time); o.stop(time + dur + 0.05); o.onended = () => o.disconnect(); }
  setTimeout(() => { lp.disconnect(); g.disconnect(); }, (time - ctx.currentTime + dur + 0.2) * 1000);
}
/** Play a rendered one-shot (drum voice) at time. */
export function shot(ctx: BaseAudioContext, out: AudioNode, buf: AudioBuffer | undefined, time: number, vel = 0.8) {
  if (!buf) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = 0.12 + 0.88 * vel; s.connect(g); g.connect(out); s.start(time); s.onended = () => g.disconnect();
}
