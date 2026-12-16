// Step-grid panel shared by SONG MAKER and RHYTHM: one canvas plane (all cells, 1 draw call) + one overlay quad playhead.
import { Panel, bg, button, txt, rr, GOLD } from '../audio/panel';
import { SONG } from '../audio/song';
import type { LabCtx } from './common';

export interface GridRow { label: string; color: string; play(time: number, vel: number): void }
export interface GridBtn { id: string; label: () => string; onPress: () => void; on?: () => boolean }

export function createGrid(c: LabCtx, title: string, rows: GridRow[], extra: GridBtn[], steps = 16, widthM = 0.86) {
  const R = rows.length, rowH = Math.min(44, Math.floor(400 / R)), top = 84, x0 = 150, x1 = 1000, cw = (x1 - x0) / steps;
  const H = top + R * rowH + 96;
  const cells = rows.map(() => new Array<boolean>(steps).fill(false));
  const stats = { events: 0, notes: 0, lastStep: -1, lastTime: 0 };
  const panel = new Panel(1024, H, widthM, 1, draw);
  rows.forEach((_, r) => { for (let s = 0; s < steps; s++) panel.ctls.push({ id: 'c' + r + '_' + s, kind: 'button', x: x0 + s * cw, y: top + r * rowH, w: cw, h: rowH, onPress: () => { cells[r][s] = !cells[r][s]; panel.dirty = true; } }); });
  const by = top + R * rowH + 22;
  panel.ctls.push({ id: 'clear', kind: 'button', x: 24, y: by, w: 170, h: 56, onPress: () => { cells.forEach(row => row.fill(false)); panel.dirty = true; } });
  extra.forEach((b, i) => panel.ctls.push({ id: b.id, kind: 'button', x: 210 + i * 220, y: by, w: 205, h: 56, onPress: () => { b.onPress(); panel.dirty = true; } }));
  function draw(p: Panel) {
    const g = p.g; bg(p, title, SONG.bpm + ' bpm');
    for (let r = 0; r < R; r++) {
      txt(g, rows[r].label, 24, top + r * rowH + rowH / 2, '400 ' + Math.min(22, rowH - 12) + 'px Outfit', rows[r].color);
      for (let s = 0; s < steps; s++) {
        const on = cells[r][s], hov = p.hover === 'c' + r + '_' + s;
        rr(g, x0 + s * cw + 2, top + r * rowH + 2, cw - 4, rowH - 4, 6);
        g.fillStyle = on ? rows[r].color : Math.floor(s / 4) % 2 ? '#1c2440' : '#141a30'; g.fill();
        if (hov) { g.lineWidth = 3; g.strokeStyle = GOLD; g.stroke(); }
      }
    }
    const ct = (id: string) => p.ctls.find(x => x.id === id)!;
    button(p, ct('clear'), 'CLEAR'); extra.forEach(b => button(p, ct(b.id), b.label(), { on: b.on?.(), font: '400 22px Cinzel' }));
    txt(g, c.transport.running() ? '' : 'press ▶ PLAY on the wall (or play the song)', 1000, by + 28, '400 20px Outfit', 'rgba(245,240,232,0.6)', 'right');
  }
  const off = c.transport.on((step, time) => {
    const s = ((step % steps) + steps) % steps; stats.events++; stats.lastStep = step; stats.lastTime = time;
    for (let r = 0; r < R; r++) if (cells[r][s]) { rows[r].play(time, s % 4 === 0 ? 0.9 : 0.7); stats.notes++; }
  });
  let lastCol = -2, wasRunning = false;
  return {
    panel, cells, stats,
    tick(now: number) {
      const st = c.transport.currentStep(), col = st < 0 ? -1 : st % steps;
      if (col !== lastCol) { lastCol = col; panel.bar(0, col < 0 ? 0 : x0 + col * cw + 4, top + R * rowH + 4, col < 0 ? 0 : cw - 8, 8, GOLD); panel.commitBars(); }
      const run = c.transport.running(); if (run !== wasRunning) { wasRunning = run; panel.dirty = true; }
      panel.redraw(now, 0.06);
    },
    dispose() { off(); panel.dispose(); },
  };
}
