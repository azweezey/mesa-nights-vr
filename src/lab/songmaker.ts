// SONG MAKER (modeled on the Chrome Music Lab idea, our own code): 16 steps x 8 pentatonic notes in the song's key + 2 percussion rows.
import { createGrid, type GridRow } from './grid';
import { pentatonic, pluck, synthNote, shot, type LabCtx, type LabTool } from './common';
import { loadVoices, type Voice } from '../audio/drumvoices';

const HUES = ['#ff5f6d', '#ff9a4d', '#ffd24d', '#8fe36b', '#4dd6c9', '#5aa9ff', '#9b7bff', '#e07bff'];
const NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function create(c: LabCtx): LabTool {
  const notes = pentatonic().reverse(); // top row = highest
  let synth = false, voices: Partial<Record<Voice, AudioBuffer>> = {};
  void loadVoices().then(v => (voices = v));
  const rows: GridRow[] = notes.map((m, i) => ({ label: NOTE[m % 12] + Math.floor(m / 12 - 1), color: HUES[(notes.length - 1 - i) % HUES.length],
    play: (t, v) => (synth ? synthNote(c.ctx, c.out, t, m, v, 0.3) : pluck(c.ctx, c.out, t, m, v, 0.55)) }));
  rows.push({ label: 'KICK', color: '#f5c56b', play: (t, v) => shot(c.ctx, c.out, voices.kick, t, v) });
  rows.push({ label: 'SNARE', color: '#f5f0e8', play: (t, v) => shot(c.ctx, c.out, voices.snare, t, v) });
  const g = createGrid(c, 'SONG MAKER', rows, [{ id: 'sound', label: () => (synth ? 'SOUND: SYNTH' : 'SOUND: MARIMBA'), onPress: () => { synth = !synth; } }]);
  c.group.add(g.panel.mesh); c.addPanel(g.panel);
  return { panels: [g.panel], tick: g.tick, dispose: () => { c.removePanel(g.panel); g.dispose(); },
    api: { cells: g.cells, stats: g.stats, set: (r: number, s: number, v: boolean) => { g.cells[r][s] = v; g.panel.dirty = true; } } };
}
