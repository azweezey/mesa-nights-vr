// Headless check for DJ DECKS (Music Lab wall switch, stop 4): off by default, lazy chunk + Bob turntable GLB,
// two decks + mixer, play/pause, physical start button, cue, pitch, crossfader, volume, bass kill / filter,
// platter scratch (forward + reverse), LAB bus + lab recording, full disposal, leaving stop 4 unloads it.
// Usage: node scripts/dj-test.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';
const url = process.argv[2] ?? 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof/dj';
fs.mkdirSync(out, { recursive: true });
const R = { url, errors: [], failed: [], checks: {}, chunks: [], models: [], perf: {} };
const ok = (k, v, detail) => { R.checks[k] = { pass: !!v, ...(detail !== undefined ? { detail } : {}) }; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') R.errors.push(m.text()); });
page.on('pageerror', e => R.errors.push('pageerror: ' + e.message));
page.on('response', r => {
  if (r.status() >= 400) R.failed.push(r.status() + ' ' + r.url());
  const m = r.url().match(/assets\/(dj)-[^/]*\.js$/); if (m) R.chunks.push(m[1]);
  if (/models\/dj-turntable\.glb/.test(r.url())) R.models.push(r.status());
});
await page.addInitScript(() => {
  delete CanvasRenderingContext2D.prototype.roundRect; delete Path2D.prototype.roundRect;
  delete Array.prototype.at; delete String.prototype.at; delete Array.prototype.findLast; delete Object.hasOwn;
  delete String.prototype.replaceAll; delete window.structuredClone;
});
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__vr && window.__lab, null, { timeout: 180000 });
await page.waitForFunction(() => window.__allRoomsBuilt, null, { timeout: 180000 });
const stopIdx = () => page.evaluate(() => +document.getElementById('stopname').textContent.slice(0, 2) - 1);
const goStop = async n => { for (let k = 0; k < 14; k++) { const cur = await stopIdx(); if (cur === n) break; await page.keyboard.press(cur < n ? 'ArrowRight' : 'ArrowLeft'); await sleep(1800); } };
await goStop(3);
await page.waitForFunction(() => window.__audio.engine.loadState === 'ready', null, { timeout: 120000 });
await sleep(1500);
const info = () => page.evaluate(() => (window.__vr.frameInfo(), window.__vr.frameInfo()));
const status = id => page.evaluate(id => window.__lab.tools[id].status, id);
const state = () => page.evaluate(() => window.__dj && window.__dj.state());
const N = await page.evaluate(() => window.__audio.engine.strips.length);
const labStripOn = () => page.evaluate(n => window.__audio.mixer.ctls.find(c => c.id === 'fader' + (n + 1)).enabled(), N);
const clickWorld = async id => { const p = await page.evaluate(id => window.__vr.toScreen(window.__dj.ctlWorld(id)), id); await page.mouse.click(p.x, p.y); await sleep(250); return p; };
const dragCtl = async (id, f0, f1) => {
  const a = await page.evaluate(([id, f]) => window.__vr.toScreen(window.__dj.ctlPoint(id, f)), [id, f0]);
  const b = await page.evaluate(([id, f]) => window.__vr.toScreen(window.__dj.ctlPoint(id, f)), [id, f1]);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  for (let k = 1; k <= 8; k++) await page.mouse.move(a.x + (b.x - a.x) * k / 8, a.y + (b.y - a.y) * k / 8);
  await page.mouse.up(); await sleep(250);
};
const boothView = async (dist, h = 0.95) => { await page.evaluate(([d, h]) => { window.__vr.moveTo(-4.0, 0, -43.0 + d); window.__vr.face({ x: -4.0, y: h, z: -43.0 }); }, [dist, h]); await sleep(500); };
const labPeak = async (ms = 1200) => { let pk = 0; for (let i = 0; i < ms / 100; i++) { pk = Math.max(pk, await page.evaluate(() => window.__audio.engine.lab.level)); await sleep(100); } return +pk.toFixed(3); };

// ---- default: off ----
const def = await page.evaluate(() => ({ dj: window.__dj, status: window.__lab.tools.dj.status, enabled: window.__lab.wall.ctls.find(c => c.id === 'sw-dj').enabled(), booths: 0 }));
const idle = await info();
R.perf.idleStop4 = idle;
ok('DJ DECKS is enabled on the wall but OFF by default at stop 4 (nothing built, chunk + GLB not fetched)', def.dj === null && def.status === 'off' && def.enabled && R.chunks.length === 0 && R.models.length === 0, { ...def, chunks: R.chunks, models: R.models });
ok('stop 4 idle draw calls within the Quest 2 budget (<= 150)', idle.calls <= 150, idle);

// ---- switch on through the real mouse ray on the wall switch ----
await page.evaluate(() => window.__vr.look(90, -2)); await sleep(300);
const swp = await page.evaluate(() => window.__vr.toScreen(window.__lab.ctlWorld('sw-dj')));
await page.mouse.click(swp.x, swp.y);
await page.waitForFunction(() => window.__lab.tools.dj.status === 'on' || window.__lab.tools.dj.status === 'off' && window.__lab.tools.dj.error, null, { timeout: 30000 });
await page.waitForFunction(() => window.__dj && window.__dj.state().load !== 'loading', null, { timeout: 90000 });
await sleep(800);
const on0 = await state();
ok('DJ DECKS switch (mouse ray) turns it on, fetching its own chunk and models/dj-turntable.glb', (await status('dj')) === 'on' && R.chunks.includes('dj') && R.models.includes(200), { chunks: R.chunks, models: R.models });
ok('both deck tracks decoded: A = Barbie Is a Bitch, B = Show Me on the Floor (Josh\'s Mesa Nights stems)', on0.load === 'ready' && on0.decks[0].title === 'Barbie Is a Bitch' && on0.decks[1].title === 'Show Me on the Floor' && on0.decks.every(d => d.loaded && d.dur > 60), on0);
ok('mixer LAB strip becomes active while DJ DECKS is on', await labStripOn());
const layout = await page.evaluate(() => ({ decks: window.__dj.deckInfo(), bounds: window.__dj.bounds(), meshes: window.__dj.meshes() }));
R.layout = layout;
const [A, B] = layout.decks;
ok('Deck A sits left of Deck B, both seated on the booth top (bottom = 0.88 m), upright (height ~0.13 m)', A.min[0] < B.min[0] && Math.abs(A.min[1] - 0.88) < 0.01 && Math.abs(B.min[1] - 0.88) < 0.01 && A.max[1] - A.min[1] < 0.15 && A.max[1] - A.min[1] > 0.1, layout.decks);
// overlaps: console x -2.8..1.6 z -47.08..-45.88; lab wall x 0.2..3.19 z -44.24..-43.23; drum kit x 1.2..3.2 z -46.47..-44.3
const bb = layout.bounds;
ok('booth is clear of the mixing console, the Music Lab wall and the drum kit, inside the room walls', bb.max[0] < -2.8 && bb.max[2] < -40 && bb.min[0] > -6 && bb.min[2] > -52, bb);
const onDefault = await info(); R.perf.onStop4DefaultView = onDefault;
await boothView(2.0, 0.9); const onOverview = await info(); R.perf.onBoothOverview = onOverview;
await page.screenshot({ path: out + '/dj-decks-overview.png' });
await boothView(1.2, 0.95); const onClose = await info(); R.perf.onBoothCloseup = onClose;
await page.screenshot({ path: out + '/dj-decks-closeup.png' });

// ---- play / pause via deck panels (mouse ray) ----
await clickWorld('dj-play-A'); await sleep(1200);
let s = await state(); const a1 = s.decks[0];
ok('Deck A PLAY (deck panel, mouse ray): playing, position and platter angle advance', a1.playing && a1.pos > 0.8 && a1.angle < -1, a1);
const pkA = await labPeak();
ok('Deck A audio reaches the mixer LAB bus (LAB analyser moves)', pkA > 0.01, { pkA });
await clickWorld('dj-play-A'); await sleep(400);
s = await state(); const pausedPos = s.decks[0].pos; await sleep(800); s = await state();
ok('Deck A PAUSE: stops, position held', !s.decks[0].playing && Math.abs(s.decks[0].pos - pausedPos) < 0.05, { pausedPos, after: s.decks[0].pos });
// physical start/stop button on deck B
const sb = await page.evaluate(() => window.__vr.toScreen(window.__dj.startWorld(1)));
await page.mouse.click(sb.x, sb.y); await sleep(1200); s = await state();
ok('Deck B physical start/stop button (mouse ray on the deck) starts it; platter spins', s.decks[1].playing && s.decks[1].pos > 0.6 && s.decks[1].angle < -0.8, s.decks[1]);
await page.mouse.click(sb.x, sb.y); await sleep(400); s = await state();
ok('Deck B physical start/stop button again pauses it', !s.decks[1].playing, s.decks[1]);
await clickWorld('dj-play-B'); await sleep(600); s = await state(); const bPlay = s.decks[1].playing;
await clickWorld('dj-play-B'); await sleep(300);
ok('Deck B PLAY / PAUSE on its deck panel works', bPlay && !(await state()).decks[1].playing);

// ---- cue ----
await page.evaluate(() => { window.__dj.play(0, true); }); await sleep(1500);
await clickWorld('dj-play-A'); await sleep(300); await clickWorld('dj-cue-A'); s = await state(); const cueSet = s.decks[0].cue;
await page.evaluate(() => { window.__dj.play(0, true); }); await sleep(1500);
await clickWorld('dj-cue-A'); await sleep(300); s = await state();
ok('CUE: while paused sets the cue point; while playing jumps back to it and pauses', cueSet > 1 && !s.decks[0].playing && Math.abs(s.decks[0].pos - cueSet) < 0.15, { cueSet, after: s.decks[0] });

// ---- pitch ----
await dragCtl('dj-pitch-A', 0.5, 0.98); s = await state(); const pHi = s.decks[0].pitch;
await dragCtl('dj-pitch-B', 0.5, 0.02); s = await state(); const pLo = s.decks[1].pitch;
ok('PITCH sliders: A up to about +8 %, B down to about -8 % (rate follows)', pHi > 6.5 && pHi <= 8.01 && pLo < -6.5 && pLo >= -8.01 && Math.abs(s.decks[0].rate - (1 + pHi / 100)) < 0.002, { pHi, pLo, rates: s.decks.map(d => d.rate) });
const knob = await page.evaluate(() => window.__dj.decks.map(d => d.knob.map(k => +k.position.z.toFixed(4))));
R.pitchKnobs = knob;
await dragCtl('dj-pitch-A', 0.99, 0.5); await dragCtl('dj-pitch-B', 0.01, 0.5); s = await state();
ok('pitch back to 0 %', Math.abs(s.decks[0].pitch) < 1 && Math.abs(s.decks[1].pitch) < 1, s.decks.map(d => d.pitch));

// ---- crossfader + volume ----
await dragCtl('dj-xf', 0.5, 0.02); await sleep(300); s = await state(); const xfL = { xf: s.xf, g: s.xfGains };
await dragCtl('dj-xf', 0.02, 0.98); await sleep(300); s = await state(); const xfR = { xf: s.xf, g: s.xfGains };
await dragCtl('dj-xf', 0.98, 0.5); await sleep(300); s = await state(); const xfC = { xf: s.xf, g: s.xfGains };
ok('CROSSFADER: left = A only, right = B only, centre = equal power (0.707 / 0.707)', xfL.xf < 0.06 && xfL.g[0] > 0.99 && xfL.g[1] < 0.1 && xfR.xf > 0.94 && xfR.g[1] > 0.99 && xfR.g[0] < 0.1 && Math.abs(xfC.g[0] - 0.707) < 0.03 && Math.abs(xfC.g[1] - 0.707) < 0.03, { xfL, xfR, xfC });
await dragCtl('dj-vol-B', 0.8, 0.25); s = await state(); const vB = s.decks[1].vol;
await dragCtl('dj-vol-B', 0.25, 0.8); s = await state();
ok('Deck B volume fader moves down and back up', vB < 0.4 && s.decks[1].vol > 0.7, { vB, back: s.decks[1].vol });

// ---- filters ----
await clickWorld('dj-bass-A'); s = await state(); const bk = s.decks[0];
await clickWorld('dj-filt-B'); s = await state(); const fl = s.decks[1];
ok('BASS KILL (A) = high-pass 320 Hz, FILTER (B) = low-pass 700 Hz', bk.bassKill && bk.filterType === 'highpass' && Math.abs(bk.filterHz - 320) < 5 && fl.filter && fl.filterType === 'lowpass' && Math.abs(fl.filterHz - 700) < 10, { bk, fl });
await clickWorld('dj-bass-A'); await clickWorld('dj-filt-B'); s = await state();
ok('BASS KILL / FILTER toggle off again (flat)', !s.decks[0].bassKill && !s.decks[1].filter && s.decks[0].filterHz > 15000 && s.decks[1].filterHz > 15000, s.decks.map(d => [d.filterType, d.filterHz]));

// ---- platter scratch ----
const pt = (i, a) => page.evaluate(([i, a]) => { const d = window.__dj.decks[i]; d.group.updateMatrixWorld(true); const p = d.group.worldToLocal(window.__dj.platterWorld(i)); p.x -= 0.09; p.y -= 0.03; p.x += Math.cos(a) * 0.1; p.z += Math.sin(a) * 0.1; d.group.localToWorld(p); return window.__vr.toScreen(p); }, [i, a]);
await page.evaluate(() => window.__dj.play(0, true)); await sleep(1500);
const scratch = {};
for (const dir of [1, -1]) {
  const before = (await state()).decks[0].pos;
  const p0 = await pt(0, 0); await page.mouse.move(p0.x, p0.y); await page.mouse.down(); await sleep(80);
  const grabbed = (await state()).decks[0].scratching;
  for (let k = 1; k <= 14; k++) { const p = await pt(0, dir * k * 0.25); await page.mouse.move(p.x, p.y); await sleep(40); }
  const during = (await state()).decks[0];
  await page.mouse.up(); await sleep(200);
  const released = (await state()).decks[0]; await sleep(700);
  const after = (await state()).decks[0];
  scratch[dir === 1 ? 'clockwise' : 'counterclockwise'] = { before, grabbed, duringPos: during.pos, releasedScratching: released.scratching, afterPos: after.pos, playing: after.playing };
}
R.scratch = scratch;
const cw = scratch.clockwise, ccw = scratch.counterclockwise;
ok('platter grab (mouse drag on the vinyl) enters scratch; one direction scrubs backwards, the other forwards; releasing hands back to play', cw.grabbed && ccw.grabbed && cw.duringPos < cw.before - 0.2 && ccw.duringPos > ccw.before + 0.05 && !cw.releasedScratching && !ccw.releasedScratching && cw.playing, scratch);
await page.screenshot({ path: out + '/dj-decks-playing.png' });
await page.evaluate(() => { window.__dj.play(0, false); window.__dj.play(1, false); });

// ---- lab recording captures the DJ mix ----
await page.evaluate(() => { window.__dj.play(0, true); window.__dj.play(1, true); });
await page.evaluate(() => { window.__vr.moveTo(2.2, 0, -45.3); window.__vr.look(90, -2); }); await sleep(300);
const clickWall = async id => { const p = await page.evaluate(id => window.__vr.toScreen(window.__lab.ctlWorld(id)), id); await page.mouse.click(p.x, p.y); };
await clickWall('lab-rec');
await page.waitForFunction(() => window.__lab.rec.state === 'recording', null, { timeout: 15000 }).catch(() => {});
await sleep(3000); await clickWall('lab-rec');
await page.waitForFunction(() => window.__lab.rec.take, null, { timeout: 10000 }).catch(() => {});
const take = await page.evaluate(() => { const t = window.__lab.rec.take; if (!t) return null; let pk = 0; for (const v of t[0]) pk = Math.max(pk, Math.abs(v)); return { secs: +(t[0].length / 48000).toFixed(2), peak: +pk.toFixed(3) }; });
ok('Music Lab REC records the DJ mix (lab take non-silent)', take && take.peak > 0.02 && take.secs > 2, take);

// ---- leaving stop 4 unloads DJ DECKS ----
await goStop(4); await sleep(500);
ok('leaving stop 4 switches DJ DECKS off and frees it', (await status('dj')) === 'off' && (await page.evaluate(() => window.__dj)) === null);
await goStop(3); await sleep(1200);

// ---- switch off returns to baseline ----
// back at the default arrival view
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__vr && window.__lab, null, { timeout: 180000 });
await page.waitForFunction(() => window.__allRoomsBuilt, null, { timeout: 180000 });
await goStop(3); await sleep(1500);
// renderer.info.memory only counts resources once they are uploaded (first rendered), so measure the baseline
// from the same booth view used for ON, after glancing around so every visible room mesh is already uploaded
for (const y of [0, 90, 180, 270]) { await page.evaluate(y => window.__vr.look(y, -5), y); await sleep(300); }
await boothView(1.2); await sleep(500);
const base2 = await info();
await page.evaluate(() => window.__lab.toggle('dj', true));
await page.waitForFunction(() => window.__dj && window.__dj.state().load === 'ready', null, { timeout: 90000 });
await boothView(1.2); await sleep(500); const on2 = await info();
await page.evaluate(() => { window.__dj.play(0, true); window.__dj.play(1, true); }); await sleep(800);
await page.evaluate(() => window.__lab.toggle('dj', false)); await sleep(800);
await boothView(1.2); await sleep(800); // same booth view as the baseline
const off2 = await info();
R.perf.memory = { base: base2, on: on2, off: off2 };
ok('switching DJ DECKS off disposes everything: draw calls, geometries and textures back to the stop 4 baseline', off2.calls === base2.calls && off2.geometries === base2.geometries && off2.textures === base2.textures && on2.geometries > base2.geometries, R.perf.memory);
ok('DJ audio stopped on switch off (LAB strip inactive again)', !(await labStripOn()));
await browser.close();
R.pass = Object.values(R.checks).every(c => c.pass) && !R.errors.length && !R.failed.length;
fs.writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
for (const [k, v] of Object.entries(R.checks)) console.log(v.pass ? 'OK ' : 'XX ', k, v.pass ? '' : JSON.stringify(v.detail ?? '').slice(0, 500));
console.log('errors', JSON.stringify(R.errors), 'failed', JSON.stringify(R.failed));
console.log('perf', JSON.stringify(R.perf));
process.exit(R.pass ? 0 : 1);
