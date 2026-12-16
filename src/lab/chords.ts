// CHORDS & ARPS (modeled on Chrome Music Lab's Chords/Arpeggios idea, our own code): pick a chord in the song's key,
// then ARP UP, ARP UP-DOWN or STRUM, locked to the shared transport. PROGRESSION walks a 4-chord loop, one chord per bar.
import { Panel, bg, button, txt } from '../audio/panel';
import { chords, keyName, synthNote, pluck, type LabCtx, type LabTool } from './common';

type Pattern = 'up' | 'updown' | 'strum';
export function create(c: LabCtx): LabTool {
  const ch = chords(), prog = [0, 4, 5, 3]; // I V vi IV (minor key: i v VI iv)
  let sel = 0, pattern: Pattern = 'up', progOn = false, octave = 0;
  const stats = { events: 0, notes: 0, chord: 0 };
  const panel = new Panel(1024, 470, 0.82, 0, draw);
  const cw = (1024 - 48 - 5 * 12) / 6;
  ch.forEach((_, i) => panel.ctls.push({ id: 'ch' + i, kind: 'button', x: 24 + i * (cw + 12), y: 96, w: cw, h: 110, onPress: () => { sel = i; progOn = false; panel.dirty = true; } }));
  const pats: [Pattern, string][] = [['up', 'ARP UP'], ['updown', 'ARP UP-DOWN'], ['strum', 'STRUM']];
  pats.forEach(([id, _l], i) => panel.ctls.push({ id: 'pat-' + id, kind: 'button', x: 24 + i * 250, y: 236, w: 236, h: 64, onPress: () => { pattern = id; panel.dirty = true; } }));
  panel.ctls.push({ id: 'prog', kind: 'button', x: 774, y: 236, w: 226, h: 64, onPress: () => { progOn = !progOn; panel.dirty = true; } });
  panel.ctls.push({ id: 'oct-', kind: 'button', x: 24, y: 330, w: 120, h: 58, onPress: () => { octave = Math.max(-1, octave - 1); panel.dirty = true; } });
  panel.ctls.push({ id: 'oct+', kind: 'button', x: 300, y: 330, w: 120, h: 58, onPress: () => { octave = Math.min(1, octave + 1); panel.dirty = true; } });
  function draw(p: Panel) {
    const g = p.g; bg(p, 'CHORDS & ARPS', keyName());
    const ct = (id: string) => p.ctls.find(x => x.id === id)!;
    ch.forEach((k, i) => { const b = ct('ch' + i), on = i === stats.chord && (progOn || i === sel); button(p, b, '', { on }); txt(g, k.roman, b.x + b.w / 2, b.y + 40, '400 40px "Playfair Display"', on ? '#050814' : '#f5c56b', 'center'); txt(g, k.name, b.x + b.w / 2, b.y + 82, '400 26px Outfit', on ? '#050814' : '#f5f0e8', 'center'); });
    pats.forEach(([id, l]) => button(p, ct('pat-' + id), l, { on: pattern === id, font: '400 24px Cinzel' }));
    button(p, ct('prog'), 'PROGRESSION', { on: progOn, font: '400 22px Cinzel' });
    button(p, ct('oct-'), 'OCT −'); button(p, ct('oct+'), 'OCT +'); txt(g, (octave > 0 ? '+' : '') + octave, 222, 359, '400 30px Outfit', '#f5f0e8', 'center');
    txt(g, c.transport.running() ? (progOn ? 'Progression: ' + prog.map(i => ch[i].roman).join(' – ') : 'Pick a chord') : 'press ▶ PLAY on the wall (or play the song)', 1000, 359, '400 22px Outfit', 'rgba(245,240,232,0.7)', 'right');
    txt(g, 'Chords of the song\u2019s key, estimated from the stems', 512, 430, '400 20px Outfit', 'rgba(245,240,232,0.5)', 'center');
  }
  const off = c.transport.on((step, time) => {
    stats.events++;
    const idx = progOn ? prog[Math.floor(step / 16) % prog.length] : sel;
    if (idx !== stats.chord) { stats.chord = idx; panel.dirty = true; }
    const n = ch[idx].notes.map(m => m + 12 * octave), tones = [n[0], n[1], n[2], n[0] + 12];
    if (pattern === 'strum') {
      if (step % 4 === 0 || step % 8 === 6) tones.forEach((m, k) => { synthNote(c.ctx, c.out, time + k * 0.018, m, step % 4 === 0 ? 0.75 : 0.5, 0.6); stats.notes++; });
      if (step % 16 === 0) { synthNote(c.ctx, c.out, time, n[0] - 12, 0.6, 0.9); stats.notes++; }
    } else {
      const seq = pattern === 'up' ? tones : [...tones, tones[2], tones[1]], m = seq[((step % seq.length) + seq.length) % seq.length];
      pluck(c.ctx, c.out, time, m + 12, 0.7, 0.3); stats.notes++;
      if (step % 8 === 0) { synthNote(c.ctx, c.out, time, n[0] - 12, 0.45, 0.5); stats.notes++; }
    }
  });
  c.group.add(panel.mesh); c.addPanel(panel);
  let wasRunning = false;
  return { panels: [panel],
    tick(now) { const run = c.transport.running(); if (run !== wasRunning) { wasRunning = run; panel.dirty = true; } panel.redraw(now, 0.08); },
    dispose() { off(); c.removePanel(panel); panel.dispose(); },
    api: { stats, chords: ch, select: (i: number) => { sel = i; progOn = false; panel.dirty = true; }, setPattern: (p: Pattern) => { pattern = p; panel.dirty = true; } } };
}
