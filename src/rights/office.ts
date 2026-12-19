// Stop 6: Rights Office interactive controller.
// Renders the Rights Wall Board (filter + paginate + select), Track Inspector,
// Read-Only Gate plaque, and the Rights Officer NPC + 4 quick-ask prompts.
import * as THREE from 'three';
import { Panel, rr, txt, button, GOLD, CREAM, type Ctl } from '../audio/panel';
import type { StudioAudio } from '../audio/studio';
import {
  RIGHTS_CATALOG,
  CATALOG_SOURCE,
  IS_SAMPLE_DATA,
  RIGHTS_GATE_RULE,
  getClearedTracks,
  getGapTracks,
  getRightsSummary,
  type RightsTrack,
} from './catalog';
import { RightsOfficerNPC } from './npc';

export type RightsFilter = 'all' | 'cleared' | 'gaps';
const PAGE_SIZE = 5;
const GREEN = '#5bff8a';
const AMBER = '#ffaa3b';
const RED = '#ff5447';

function statusColor(s: string): string {
  if (s === 'Registered' || s === 'Active' || s === 'Confirmed') return GREEN;
  if (s === 'Pending') return AMBER;
  return RED;
}

function trunc(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

export function createRightsOffice(scene: THREE.Scene, audio: StudioAudio, getHeadWorld: () => THREE.Vector3) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  let filter: RightsFilter = 'all';
  let page = 0;
  let selectedId: string = RIGHTS_CATALOG[0]?.id ?? '';
  let lastNow = 0;

  function filteredTracks(): RightsTrack[] {
    if (filter === 'cleared') return getClearedTracks();
    if (filter === 'gaps') return getGapTracks();
    return [...RIGHTS_CATALOG];
  }

  function pageCount(): number {
    return Math.max(1, Math.ceil(filteredTracks().length / PAGE_SIZE));
  }

  function visibleRows(): RightsTrack[] {
    const list = filteredTracks();
    const maxP = Math.max(0, Math.ceil(list.length / PAGE_SIZE) - 1);
    if (page > maxP) page = maxP;
    return list.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  }

  function selectedTrack(): RightsTrack | null {
    return RIGHTS_CATALOG.find(t => t.id === selectedId) ?? RIGHTS_CATALOG[0] ?? null;
  }

  function markDirty() {
    wall.dirty = true;
    inspector.dirty = true;
    updateStatusLights();
  }

  function setFilter(next: RightsFilter) {
    filter = next;
    page = 0;
    const rows = visibleRows();
    if (rows.length && !rows.some(r => r.id === selectedId)) {
      selectedId = rows[0].id;
    }
    markDirty();
  }

  function selectRow(rowIndex: number) {
    const rows = visibleRows();
    const tr = rows[rowIndex];
    if (!tr) return;
    selectedId = tr.id;
    markDirty();
  }

  function changePage(delta: number) {
    const next = Math.max(0, Math.min(pageCount() - 1, page + delta));
    if (next === page) return;
    page = next;
    markDirty();
  }

  // ---------------- 1. Rights Wall Board ----------------
  // Overlay has PAGE_SIZE glowing status lights (green CLEARED / red-amber NOT CLEARED)
  const wall = new Panel(1536, 940, 2.65, PAGE_SIZE, drawWall);
  wall.mesh.position.set(39.65, 1.58, -61.85);
  root.add(wall.mesh);

  const ROW_Y0 = 230;
  const ROW_H = 104;
  const ROW_GAP = 12;

  const wallCtls: Ctl[] = [
    { id: 'filter-all', kind: 'button', x: 34, y: 108, w: 220, h: 60, onPress: () => setFilter('all') },
    { id: 'filter-cleared', kind: 'button', x: 268, y: 108, w: 250, h: 60, onPress: () => setFilter('cleared') },
    { id: 'filter-gaps', kind: 'button', x: 532, y: 108, w: 260, h: 60, onPress: () => setFilter('gaps') },
    { id: 'page-prev', kind: 'button', x: 1126, y: 108, w: 170, h: 60, enabled: () => page > 0, onPress: () => changePage(-1) },
    { id: 'page-next', kind: 'button', x: 1332, y: 108, w: 170, h: 60, enabled: () => page < pageCount() - 1, onPress: () => changePage(1) },
  ];
  for (let i = 0; i < PAGE_SIZE; i++) {
    wallCtls.push({
      id: 'row-' + i,
      kind: 'button',
      x: 34,
      y: ROW_Y0 + i * (ROW_H + ROW_GAP),
      w: 1468,
      h: ROW_H,
      enabled: () => i < visibleRows().length,
      onPress: () => selectRow(i),
    });
  }
  wall.ctls.push(...wallCtls);

  function updateStatusLights() {
    const rows = visibleRows();
    for (let i = 0; i < PAGE_SIZE; i++) {
      const tr = rows[i];
      if (!tr) {
        wall.bar(i, 0, 0, 0, 0, '#000000');
      } else {
        const y = ROW_Y0 + i * (ROW_H + ROW_GAP);
        wall.bar(i, 1288, y + 36, 22, 32, tr.cleared ? GREEN : AMBER);
      }
    }
    wall.commitBars();
  }

  function drawWall(p: Panel) {
    const g = p.g;
    const sum = getRightsSummary();
    rr(g, 6, 6, p.W - 12, p.H - 12, 28);
    g.fillStyle = 'rgba(5,8,20,0.94)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = GOLD;
    g.stroke();

    txt(g, 'RIGHTS OFFICE · CATALOG CLEARANCE', 34, 48, '600 32px Cinzel', GOLD);
    const badge = IS_SAMPLE_DATA ? 'SAMPLE DATA — connect Rights Master Workbook' : CATALOG_SOURCE;
    txt(g, badge, p.W - 34, 48, '400 22px Outfit', IS_SAMPLE_DATA ? AMBER : 'rgba(245,240,232,0.72)', 'right');

    const ct = (id: string) => p.ctls.find(c => c.id === id)!;
    button(p, ct('filter-all'), 'ALL (' + sum.total + ')', { on: filter === 'all', font: '600 24px Cinzel' });
    button(p, ct('filter-cleared'), 'CLEARED (' + sum.cleared + ')', { on: filter === 'cleared', color: GREEN, font: '600 24px Cinzel' });
    button(p, ct('filter-gaps'), 'GAPS ONLY (' + sum.withGaps + ')', { on: filter === 'gaps', color: AMBER, font: '600 24px Cinzel' });

    txt(g, 'PAGE ' + (page + 1) + ' / ' + pageCount(), 1020, 138, '400 24px Outfit', CREAM, 'center');
    button(p, ct('page-prev'), '◀ PREV', { font: '600 22px Cinzel' });
    button(p, ct('page-next'), 'NEXT ▶', { font: '600 22px Cinzel' });

    // Column headers
    const hy = 200;
    txt(g, 'TRACK', 56, hy, '600 20px Cinzel', GOLD);
    txt(g, 'SPLITS / LICENSE', 485, hy, '600 20px Cinzel', GOLD);
    txt(g, 'BMI', 765, hy, '600 20px Cinzel', GOLD, 'center');
    txt(g, 'MLC', 935, hy, '600 20px Cinzel', GOLD, 'center');
    txt(g, 'CONTENT ID', 1125, hy, '600 20px Cinzel', GOLD, 'center');
    txt(g, 'CLEARANCE', 1390, hy, '600 20px Cinzel', GOLD, 'center');

    const rows = visibleRows();
    if (!rows.length) {
      txt(g, 'No tracks match this filter.', p.W / 2, 460, '400 30px Outfit', CREAM, 'center');
    } else {
      rows.forEach((tr, i) => {
        const y = ROW_Y0 + i * (ROW_H + ROW_GAP);
        const sel = tr.id === selectedId;
        const hov = p.hover === 'row-' + i;
        rr(g, 34, y, 1468, ROW_H, 16);
        g.fillStyle = sel ? 'rgba(245,197,107,0.16)' : hov ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.035)';
        g.fill();
        g.lineWidth = sel ? 4 : hov ? 3 : 2;
        g.strokeStyle = sel ? GOLD : hov ? CREAM : 'rgba(245,197,107,0.28)';
        g.stroke();

        txt(g, trunc(tr.title, 28), 56, y + 36, '600 26px Outfit', CREAM);
        txt(g, tr.release || 'Mesa Nights Catalog', 56, y + 72, '400 20px Outfit', 'rgba(245,240,232,0.62)');

        txt(g, tr.splitsStatus, 485, y + 36, '600 22px Outfit', statusColor(tr.splitsStatus));
        txt(g, 'AI-assisted · Mesa Nights LLC', 485, y + 70, '400 18px Outfit', 'rgba(245,240,232,0.6)');

        txt(g, tr.bmi, 765, y + 52, '600 22px Outfit', statusColor(tr.bmi), 'center');
        txt(g, tr.mlc, 935, y + 52, '600 22px Outfit', statusColor(tr.mlc), 'center');
        txt(g, tr.contentId, 1125, y + 52, '600 22px Outfit', statusColor(tr.contentId), 'center');

        // Status pill (light sits at x=1288 via instanced overlay)
        rr(g, 1274, y + 22, 210, 60, 14);
        g.fillStyle = tr.cleared ? 'rgba(91,255,138,0.14)' : 'rgba(255,170,59,0.14)';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = tr.cleared ? GREEN : AMBER;
        g.stroke();
        txt(g, tr.cleared ? 'CLEARED' : 'NOT CLEARED', 1396, y + 52, '700 21px Cinzel', tr.cleared ? GREEN : AMBER, 'center');
      });
    }

    // Bottom Read-Only Gate bar
    rr(g, 34, 836, 1468, 74, 16);
    g.fillStyle = 'rgba(255,84,71,0.14)';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = RED;
    g.stroke();
    txt(g, 'LOCKED · ' + RIGHTS_GATE_RULE + ' · Read-only in VR', p.W / 2, 873, '600 24px Cinzel', CREAM, 'center');
  }

  // ---------------- 2. Prominent Gate Plaque above Wall ----------------
  const gatePlaque = new Panel(1152, 128, 2.25, 0, p => {
    const g = p.g;
    rr(g, 6, 6, p.W - 12, p.H - 12, 20);
    g.fillStyle = 'rgba(26,10,12,0.94)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = GOLD;
    g.stroke();
    txt(g, RIGHTS_GATE_RULE.toUpperCase(), p.W / 2, 50, '700 30px Cinzel', GOLD, 'center');
    txt(g, 'Splits & licenses are read-only here — Sync Pitch only pitches CLEARED tracks', p.W / 2, 92, '400 22px Outfit', CREAM, 'center');
  });
  gatePlaque.mesh.position.set(39.65, 2.54, -61.85);
  root.add(gatePlaque.mesh);

  // ---------------- 3. Track Inspector Board (left) ----------------
  const inspector = new Panel(960, 860, 1.48, 0, drawInspector);
  inspector.mesh.position.set(37.72, 1.54, -60.95);
  inspector.mesh.rotation.y = 0.52;
  root.add(inspector.mesh);

  function drawInspector(p: Panel) {
    const g = p.g;
    const tr = selectedTrack();
    rr(g, 6, 6, p.W - 12, p.H - 12, 28);
    g.fillStyle = 'rgba(5,8,20,0.94)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = GOLD;
    g.stroke();

    txt(g, 'TRACK INSPECTOR', 34, 48, '600 28px Cinzel', GOLD);
    txt(g, 'CLICK ANY ROW TO INSPECT', p.W - 34, 48, '400 20px Outfit', 'rgba(245,240,232,0.6)', 'right');
    if (!tr) return;

    txt(g, trunc(tr.title, 30), 34, 108, '700 34px Outfit', CREAM);
    txt(g, tr.release || 'Mesa Nights Productions', 34, 150, '400 22px Outfit', 'rgba(245,240,232,0.7)');

    // Sync Pitch Gate Banner
    rr(g, 34, 184, p.W - 68, 86, 18);
    g.fillStyle = tr.cleared ? 'rgba(91,255,138,0.16)' : 'rgba(255,170,59,0.16)';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = tr.cleared ? GREEN : AMBER;
    g.stroke();
    txt(
      g,
      tr.cleared ? 'CLEARED · SYNC PITCH ALLOWED' : 'NOT CLEARED · SYNC PITCH BLOCKED',
      p.W / 2,
      216,
      '700 26px Cinzel',
      tr.cleared ? GREEN : AMBER,
      'center',
    );
    txt(
      g,
      tr.cleared ? 'All rights checks pass for music supervisor pitching.' : tr.gaps.length + ' open gap(s) must be cleared before Sync Pitch can pitch.',
      p.W / 2,
      250,
      '400 20px Outfit',
      CREAM,
      'center',
    );

    // Checklist
    txt(g, 'CLEARANCE CHECKLIST', 34, 314, '600 22px Cinzel', GOLD);
    const items: [string, string][] = [
      ['Splits / License', tr.splitsStatus],
      ['BMI Registration', tr.bmi],
      ['The MLC Registration', tr.mlc],
      ['Content ID (DistroKid)', tr.contentId],
    ];
    items.forEach(([label, val], idx) => {
      const y = 342 + idx * 60;
      rr(g, 34, y, p.W - 68, 50, 12);
      g.fillStyle = 'rgba(255,255,255,0.045)';
      g.fill();
      const ok = val === 'Confirmed' || val === 'Registered' || val === 'Active';
      txt(g, (ok ? '✓  ' : '✕  ') + label, 54, y + 26, '500 24px Outfit', ok ? GREEN : AMBER);
      txt(g, val, p.W - 54, y + 26, '700 23px Outfit', statusColor(val), 'right');
    });

    // License line
    txt(g, 'LICENSE', 34, 608, '600 20px Cinzel', GOLD);
    txt(g, tr.licenseSummary, 34, 642, '400 22px Outfit', CREAM);

    // Flagged Gaps
    txt(g, 'FLAGGED GAPS', 34, 694, '600 20px Cinzel', tr.gaps.length ? AMBER : GREEN);
    if (!tr.gaps.length) {
      txt(g, 'None — track is cleared and ready for Sync Pitch.', 34, 730, '400 23px Outfit', GREEN);
    } else {
      tr.gaps.slice(0, 3).forEach((gap, idx) => {
        txt(g, '• ' + gap, 34, 728 + idx * 32, '400 22px Outfit', CREAM);
      });
    }

    txt(g, RIGHTS_GATE_RULE, 34, 830, '600 18px Cinzel', 'rgba(245,197,107,0.8)');
  }

  // ---------------- 4. Rights Officer NPC + Quick-Ask Desk Console ----------------
  const npc = new RightsOfficerNPC([42.05, 0, -61.18], -0.52);
  root.add(npc.group);

  function buildNpcAnswer(kind: 'gaps' | 'sync' | 'splits' | 'summary'): { label: string; text: string } {
    const sum = getRightsSummary();
    const cleared = getClearedTracks();
    const gaps = getGapTracks();
    const sel = selectedTrack();
    if (kind === 'gaps') {
      const names = gaps.slice(0, 4).map(t => t.title).join(', ');
      return {
        label: 'Flag gaps',
        text: sum.withGaps + ' of ' + sum.total + ' tracks have open gaps: ' + sum.pendingMlc + ' with MLC pending, ' + sum.bmiPending + ' with BMI pending, ' + sum.missingBmi + ' missing BMI, ' + sum.pendingSplits + ' with open splits notes, and ' + sum.missingCid + ' without confirmed Content ID. Examples: ' + names + '.',
      };
    }
    if (kind === 'sync') {
      const clearedNames = cleared.map(t => t.title).join(', ') || 'none yet';
      const selNote = sel ? (sel.cleared ? ' Selected track ' + sel.title + ' is cleared.' : ' Selected track ' + sel.title + ' is blocked: ' + sel.gaps[0] + '.') : '';
      return {
        label: 'Cleared for sync?',
        text: (sum.cleared === 0
          ? 'No tracks are cleared for Sync Pitch yet. ' + sum.blockedOnlyByContentId + ' track' + (sum.blockedOnlyByContentId === 1 ? ' is' : 's are') + ' clear on splits, BMI and MLC, but Content ID is not confirmed in the rights workbooks.'
          : sum.cleared + (sum.cleared === 1 ? ' track is' : ' tracks are') + ' cleared for Sync Pitch: ' + clearedNames + '.') + ' Sync Pitch never pitches uncleared tracks.' + selNote,
      };
    }
    if (kind === 'splits') {
      return {
        label: 'Splits rule',
        text: 'Hard gate: only Josh changes splits or licenses. This room is strictly read-only. Tracks are AI-assisted on a paid Suno plan with Mesa Nights Productions LLC as licensor.',
      };
    }
    return {
      label: 'Summary',
      text: 'Your registered catalog has ' + sum.total + ' songs: ' + sum.bmiRegistered + ' registered at BMI, ' + sum.mlcRegistered + ' registered at the MLC, and ' + sum.cleared + ' fully cleared. ' + sum.withGaps + ' still have gaps. Confirming Content ID and finishing MLC approvals are the biggest blockers.',
    };
  }

  let activePrompt = '';
  function askNpc(kind: 'gaps' | 'sync' | 'splits' | 'summary') {
    const { label, text } = buildNpcAnswer(kind);
    activePrompt = kind;
    npcPanel.dirty = true;
    npc.speak(label, text, lastNow, getHeadWorld());
  }

  const npcPanel = new Panel(920, 480, 1.14, 0, drawNpcPanel);
  npcPanel.mesh.position.set(41.52, 0.88, -60.22);
  npcPanel.mesh.rotation.order = 'YXZ';
  npcPanel.mesh.rotation.y = -0.52;
  npcPanel.mesh.rotation.x = -0.44;
  root.add(npcPanel.mesh);

  npcPanel.ctls.push(
    { id: 'npc-gaps', kind: 'button', x: 34, y: 120, w: 414, h: 128, onPress: () => askNpc('gaps') },
    { id: 'npc-sync', kind: 'button', x: 472, y: 120, w: 414, h: 128, onPress: () => askNpc('sync') },
    { id: 'npc-splits', kind: 'button', x: 34, y: 272, w: 414, h: 128, onPress: () => askNpc('splits') },
    { id: 'npc-summary', kind: 'button', x: 472, y: 272, w: 414, h: 128, onPress: () => askNpc('summary') },
  );

  function drawNpcPanel(p: Panel) {
    const g = p.g;
    rr(g, 6, 6, p.W - 12, p.H - 12, 26);
    g.fillStyle = 'rgba(5,8,20,0.94)';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = GOLD;
    g.stroke();

    txt(g, 'ASK THE RIGHTS OFFICER', 34, 48, '600 28px Cinzel', GOLD);
    txt(g, 'POINT + TRIGGER OR POKE', p.W - 34, 48, '400 20px Outfit', 'rgba(245,240,232,0.62)', 'right');
    txt(g, 'Live answers from your Mesa Nights clearance catalog', 34, 88, '400 22px Outfit', CREAM);

    const ct = (id: string) => p.ctls.find(c => c.id === id)!;
    button(p, ct('npc-gaps'), 'FLAG GAPS', { on: activePrompt === 'gaps', color: AMBER, font: '600 28px Cinzel' });
    button(p, ct('npc-sync'), 'CLEARED FOR SYNC?', { on: activePrompt === 'sync', color: GREEN, font: '600 26px Cinzel' });
    button(p, ct('npc-splits'), 'SPLITS RULE', { on: activePrompt === 'splits', font: '600 28px Cinzel' });
    button(p, ct('npc-summary'), 'SUMMARY', { on: activePrompt === 'summary', font: '600 28px Cinzel' });

    txt(g, RIGHTS_GATE_RULE, p.W / 2, 440, '600 19px Cinzel', 'rgba(245,197,107,0.78)', 'center');
  }

  // Register interactive panels with studio audio's unified raycaster/hover/click system
  audio.addPanel(wall);
  audio.addPanel(npcPanel);
  updateStatusLights();

  // ---------------- Hand poke support (8 cm proximity) ----------------
  const pokePanels = [wall, npcPanel];
  const armed = new Map<string, boolean>();
  const tmpPt = new THREE.Vector3();

  function poke(points: THREE.Vector3[]) {
    if (!root.visible || !points.length) return;
    for (const pan of pokePanels) {
      for (const c of pan.ctls) {
        if (c.enabled && !c.enabled()) continue;
        tmpPt.copy(pan.worldAt(c.x + c.w / 2, c.y + c.h / 2));
        let minD = Infinity;
        for (const pt of points) {
          const d = pt.distanceTo(tmpPt);
          if (d < minD) minD = d;
        }
        const wasArmed = armed.get(c.id) !== false;
        if (minD < 0.08 && wasArmed) {
          armed.set(c.id, false);
          c.onPress?.();
        } else if (minD > 0.14) {
          armed.set(c.id, true);
        }
      }
    }
  }

  function setStop(id: string) {
    const here = id === 'rights';
    root.visible = here;
    if (here) {
      wall.dirty = true;
      gatePlaque.dirty = true;
      inspector.dirty = true;
      npcPanel.dirty = true;
      updateStatusLights();
      void npc.load();
    } else {
      npc.unload();
    }
  }

  function tick(now: number, dt: number) {
    lastNow = now;
    if (!root.visible) return;
    wall.redraw(now, 0.05);
    gatePlaque.redraw(now, 0.25);
    inspector.redraw(now, 0.05);
    npcPanel.redraw(now, 0.05);
    npc.tick(now, dt);
  }

  function ctlWorld(panelName: 'wall' | 'npc', id: string) {
    const p = panelName === 'wall' ? wall : npcPanel;
    const c = p.ctls.find(x => x.id === id);
    if (!c) throw new Error('No rights control: ' + id);
    return p.worldAt(c.x + c.w / 2, c.y + c.h / 2);
  }

  return {
    root,
    wall,
    inspector,
    npcPanel,
    npc,
    setStop,
    tick,
    poke,
    ctlWorld,
    askNpc,
    setFilter,
    selectRow,
    getState: () => ({
      visible: root.visible,
      filter,
      page,
      pageCount: pageCount(),
      selectedId,
      selectedTrack: selectedTrack(),
      visibleRows: visibleRows().map(r => ({ id: r.id, title: r.title, cleared: r.cleared, bmi: r.bmi, mlc: r.mlc, contentId: r.contentId, gaps: r.gaps })),
      summary: getRightsSummary(),
      clearedCount: getClearedTracks().length,
      source: CATALOG_SOURCE,
      isSampleData: IS_SAMPLE_DATA,
      gateRule: RIGHTS_GATE_RULE,
      npc: npc.state,
    }),
  };
}

export type RightsOffice = ReturnType<typeof createRightsOffice>;
