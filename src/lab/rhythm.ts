// RHYTHM: 16-step drum machine using the same synthesized voices as the drum kit.
import { createGrid, type GridRow } from './grid';
import { shot, type LabCtx, type LabTool } from './common';
import { loadVoices, type Voice } from '../audio/drumvoices';

const ROWS: [string, Voice, string][] = [['KICK', 'kick', '#f5c56b'], ['SNARE', 'snare', '#f5f0e8'], ['HI-HAT', 'hihat', '#8fe3b0'], ['OPEN HAT', 'hihatOpen', '#4dd6c9'], ['TOM', 'tom1', '#ff9a4d'], ['RIDE', 'ride', '#9b7bff']];
const BEATS: Record<string, string[]> = {
  beat1: ['x.......x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', '................', '................', '................'],
  beat2: ['x..x..x...x..x..', '....x.......x..x', '..x...x...x...x.', 'x.......x.......', '..............xx', '................'],
};
export function create(c: LabCtx): LabTool {
  let voices: Partial<Record<Voice, AudioBuffer>> = {};
  void loadVoices().then(v => (voices = v));
  const rows: GridRow[] = ROWS.map(([label, v, color]) => ({ label, color, play: (t, vel) => shot(c.ctx, c.out, voices[v], t, vel) }));
  let g: ReturnType<typeof createGrid> | null = null;
  const preset = (k: string) => BEATS[k].forEach((row, r) => { for (let s = 0; s < 16; s++) g!.cells[r][s] = row[s] === 'x'; });
  g = createGrid(c, 'RHYTHM', rows, [{ id: 'beat1', label: () => 'BEAT 1', onPress: () => preset('beat1') }, { id: 'beat2', label: () => 'BEAT 2', onPress: () => preset('beat2') }]);
  c.group.add(g.panel.mesh); c.addPanel(g.panel);
  const gg = g;
  return { panels: [gg.panel], tick: gg.tick, dispose: () => { c.removePanel(gg.panel); gg.dispose(); },
    api: { cells: gg.cells, stats: gg.stats, preset: (k: string) => { preset(k); gg.panel.dirty = true; } } };
}
