// Headless check for the Music Lab wall at stop 4: switches (mouse ray), lazy chunks, tool audio, song-locked transport,
// GPU memory back to baseline after switching off, lab recorder + WAV. Quest-missing APIs deleted.
// Usage: node scripts/lab-test.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';
const url = process.argv[2] ?? 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof/lab';
fs.mkdirSync(out, { recursive: true });
const R = { url, errors: [], failed: [], checks: {}, chunks: [], perf: {} };
const ok = (k, v, detail) => { R.checks[k] = { pass: !!v, ...(detail !== undefined ? { detail } : {}) }; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') R.errors.push(m.text()); });
page.on('pageerror', e => R.errors.push('pageerror: ' + e.message));
page.on('response', r => { if (r.status() >= 400) R.failed.push(r.status() + ' ' + r.url()); const m = r.url().match(/assets\/(songmaker|rhythm|chords|spectrogram|drums|grid|common|drumvoices)-[^/]*\.js$/); if (m) R.chunks.push(m[1]); });
await page.addInitScript(() => {
  delete CanvasRenderingContext2D.prototype.roundRect; delete Path2D.prototype.roundRect;
  delete Array.prototype.at; delete String.prototype.at; delete Array.prototype.findLast; delete Object.hasOwn;
  delete String.prototype.replaceAll; delete window.structuredClone;
  window.__stripped = typeof CanvasRenderingContext2D.prototype.roundRect === 'undefined';
});
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__vr && window.__lab, null, { timeout: 180000 });
ok('quest APIs deleted + polyfilled', await page.evaluate(() => window.__stripped && typeof CanvasRenderingContext2D.prototype.roundRect === 'function'));
for (let k = 0; k < 12; k++) { const cur = await page.evaluate(() => +document.getElementById('stopname').textContent.slice(0, 2) - 1); if (cur === 3) break; await page.keyboard.press('ArrowRight'); await sleep(1500); }
await page.waitForFunction(() => window.__audio.engine.loadState === 'ready', null, { timeout: 120000 });
await sleep(1500);
const VIEW = { forward: [0, -12], wall: [90, -2], kit: [-100, -14] };
const look = async v => { await page.evaluate(([y, p]) => window.__vr.look(y, p), VIEW[v]); await sleep(250); };
const info = async v => { if (typeof v === 'string' && VIEW[v]) await look(v); else await faceTool(v); await page.evaluate(() => window.__vr.frameInfo()); return page.evaluate(() => window.__vr.frameInfo()); };
const N = await page.evaluate(() => window.__audio.engine.strips.length);
const labStripOn = () => page.evaluate(n => window.__audio.mixer.ctls.find(c => c.id === 'fader' + (n + 1)).enabled(), N);
const status = id => page.evaluate(id => window.__lab.tools[id].status, id);
const waitOn = id => page.waitForFunction(id => window.__lab.tools[id].status === 'on', id, { timeout: 20000 });
const clickWorld = async fn => { const p = await page.evaluate(fn); await page.mouse.click(p.x, p.y); return p; };
const clickWall = async id => { await look('wall'); return clickWorld0(id); };
const clickWorld0 = id => clickWorld(new Function('return window.__vr.toScreen(window.__lab.ctlWorld(' + JSON.stringify(id) + '))'));
const faceTool = async id => { await page.evaluate(id => { const g = window.__lab.tools[id].group; const v = g.getWorldPosition(g.position.clone()); v.y -= 0.05; window.__vr.face(v); }, id); await sleep(250); };
const clickToolCtl = async (tool, id) => { await faceTool(tool); return clickWorld(new Function('const p = window.__lab.tool(' + JSON.stringify(tool) + ').panels[0]; const c = p.ctls.find(x => x.id === ' + JSON.stringify(id) + '); return window.__vr.toScreen(p.worldAt(c.x + c.w / 2, c.y + c.h / 2));')); };
const labPeak = async (ms = 1500) => { let pk = 0; for (let i = 0; i < ms / 100; i++) { pk = Math.max(pk, await page.evaluate(() => window.__audio.engine.lab.level)); await sleep(100); } return +pk.toFixed(3); };

// ---- defaults ----
const def = await page.evaluate(() => ({ kit: window.__drums, tools: Object.fromEntries(Object.entries(window.__lab.tools).map(([k, v]) => [k, v.status])) }));
ok('by default only the mixer + wall are out: every tool off, drum kit not loaded, no tool chunks fetched', def.kit === null && Object.values(def.tools).every(s => s === 'off') && R.chunks.length === 0, { ...def, chunks: [...R.chunks] });
ok('mixer LAB strip inactive while no lab tool is on', !(await labStripOn()));
R.perf.idle = { forward: await info('forward'), wall: await info('wall') };
await look('wall'); await page.screenshot({ path: out + '/lab-wall-idle.png' });

// ---- SONG MAKER via the real mouse ray on its switch ----
await clickWall('sw-songmaker'); await waitOn('songmaker');
ok('SONG MAKER switch (mouse ray) turns it on and fetches its chunk on demand', R.chunks.includes('songmaker'), [...R.chunks]);
ok('mixer LAB strip becomes active', await labStripOn());
await clickToolCtl('songmaker', 'c2_0'); await sleep(100);
ok('tapping a song-maker cell toggles it', await page.evaluate(() => window.__lab.tool('songmaker').api.cells[2][0] === true));
await page.evaluate(() => { const a = window.__lab.tool('songmaker').api; [[0, 4], [3, 8], [5, 12], [1, 6], [8, 0], [8, 8], [9, 4], [9, 12]].forEach(([r, s]) => a.set(r, s, true)); });
await clickWall('lab-play');
const smPeak = await labPeak(2000);
const smStats = await page.evaluate(() => ({ ...window.__lab.tool('songmaker').api.stats }));
ok('wall PLAY runs the transport; song maker notes reach the LAB analyser', smPeak > 0.01 && smStats.notes > 3, { smPeak, smStats });
// ---- RHYTHM on too ----
await clickWall('sw-rhythm'); await waitOn('rhythm');
await clickToolCtl('rhythm', 'beat1'); await sleep(1200);
ok('RHYTHM: BEAT 1 preset fills the grid and plays', await page.evaluate(() => window.__lab.tool('rhythm').api.stats.notes > 2 && window.__lab.tool('rhythm').api.cells[0][0]));
R.perf.twoTools = { forward: await info('forward'), wall: await info('wall') };
await page.evaluate(() => window.__vr.look(110, -14)); await sleep(400); await page.screenshot({ path: out + '/lab-songmaker-rhythm.png' });
await clickWall('lab-play'); await sleep(300);

// ---- transport locked to the song ----
await page.evaluate(() => { window.__audio.engine.play(); }); await sleep(1500);
await page.evaluate(() => window.__audio.engine.seek(50)); await sleep(1500);
const sync = await page.evaluate(() => {
  const e = window.__audio.engine, a = e.startCtx - e.offset, sd = window.__lab.transport.stepDur;
  const recent = window.__lab.log.filter(x => Math.abs(x.anchor - a) < 1e-9);
  const errs = recent.map(x => { const k = (x.time - a) / sd; return Math.abs(k - Math.round(k)) * sd * 1000; });
  const gaps = recent.slice(1).map((x, i) => (x.time - recent[i].time) / sd);
  const steps = recent.map(x => x.step), songStepNow = Math.floor(e.position() / sd);
  return { n: recent.length, maxErrMs: Math.max(...errs), gapsAll1: gaps.every(g => Math.abs(g - 1) < 1e-6), stepsMatchTime: recent.every(x => x.step === Math.round((x.time - a) / sd)), lastStep: steps[steps.length - 1], songStepNow };
});
ok('transport follows the song: every step lands on the song 16th-note grid (after a seek too)', sync.n > 8 && sync.maxErrMs < 0.01 && sync.gapsAll1 && sync.stepsMatchTime && Math.abs(sync.lastStep - sync.songStepNow) <= 4, sync);
await page.evaluate(() => window.__audio.engine.stop());

// ---- CHORDS + SPECTROGRAM ----
await clickWall('sw-songmaker'); await page.waitForFunction(() => window.__lab.tools.songmaker.status === 'off');
await clickWall('sw-rhythm'); await page.waitForFunction(() => window.__lab.tools.rhythm.status === 'off');
await page.evaluate(() => window.__lab.toggle('chords', true)); await waitOn('chords');
await page.evaluate(() => window.__lab.toggle('spectrogram', true)); await waitOn('spectrogram');
await clickToolCtl('chords', 'ch3'); await clickToolCtl('chords', 'pat-strum');
await page.evaluate(() => window.__audio.engine.play());
const chPeak = await labPeak(2000);
const ch = await page.evaluate(() => ({ stats: { ...window.__lab.tool('chords').api.stats }, names: window.__lab.tool('chords').api.chords.map(c => c.roman + ' ' + c.name) }));
ok('CHORDS: chord + STRUM buttons work, notes reach the LAB analyser', chPeak > 0.01 && ch.stats.chord === 3 && ch.stats.notes > 3, { chPeak, ...ch });
const sp = await page.evaluate(() => ({ ...window.__lab.tool('spectrogram').api.stats }));
ok('SPECTROGRAM scrolls with energy from the master output', sp.columns > 10 && sp.lastColumnEnergy > 0.05, sp);
await faceTool('chords'); await sleep(400); await page.screenshot({ path: out + '/lab-chords.png' });
await faceTool('spectrogram'); await sleep(600); await page.screenshot({ path: out + '/lab-spectrogram.png' });
await page.evaluate(() => window.__audio.engine.stop());
await page.evaluate(() => { window.__lab.toggle('chords', false); window.__lab.toggle('spectrogram', false); });

// ---- placeholders ----
await clickWall('sw-guitar'); await sleep(300);
ok('GUITAR is greyed "coming soon" (switch does nothing); DJ DECKS is enabled and off by default', (await status('guitar')) === 'off' && (await page.evaluate(() => window.__lab.wall.ctls.find(c => c.id === 'sw-dj').enabled())) && (await status('dj')) === 'off');

// ---- GPU memory back to baseline after each tool is switched off ----
const mem = {};
for (const id of ['songmaker', 'rhythm', 'chords', 'spectrogram', 'drums']) {
  // look where the tool appears (drums: the kit), so its meshes are actually drawn and uploaded
  await page.evaluate(id => window.__lab.toggle(id, true), id); await waitOn(id); await sleep(300);
  if (id === 'drums') await look('kit'); else await faceTool(id);
  const view = await page.evaluate(() => window.__vr.camYawPitch ? window.__vr.camYawPitch() : null);
  await page.evaluate(id => window.__lab.toggle(id, false), id); await sleep(200);
  const base = await page.evaluate(() => (window.__vr.frameInfo(), window.__vr.frameInfo()));
  await page.evaluate(id => window.__lab.toggle(id, true), id); await waitOn(id); await sleep(500);
  const on = await page.evaluate(() => (window.__vr.frameInfo(), window.__vr.frameInfo())); void view;
  await page.evaluate(id => window.__lab.toggle(id, false), id); await sleep(200);
  const off = await page.evaluate(() => (window.__vr.frameInfo(), window.__vr.frameInfo()));
  mem[id] = { base: [base.geometries, base.textures], on: [on.geometries, on.textures, on.calls], off: [off.geometries, off.textures] };
}
ok('switching a tool off frees its geometries + textures (renderer.info.memory back to baseline)', Object.values(mem).every(m => m.off[0] === m.base[0] && m.off[1] === m.base[1] && (m.on[0] > m.base[0] || m.on[1] > m.base[1])), mem);
R.perf.memory = mem;
ok('drum kit switch loads and unloads the kit (separate chunk)', R.chunks.includes('drums') && await page.evaluate(() => window.__drums === null));

// ---- lab recorder ----
await page.evaluate(() => window.__lab.toggle('rhythm', true)); await waitOn('rhythm');
await page.evaluate(() => window.__lab.tool('rhythm').api.preset('beat1'));
await look('wall');
await clickWall('lab-rec'); await sleep(300);
const c1 = await page.evaluate(() => window.__lab.rec.state);
try { await page.waitForFunction(() => window.__lab.rec.state === 'recording', null, { timeout: 10000 }); } catch (e) { console.log('REC DEBUG', c1, JSON.stringify(await page.evaluate(() => ({ st: window.__lab.rec.state, msg: window.__lab.rec.msg, pt: window.__vr.toScreen(window.__lab.ctlWorld('lab-rec')), en: window.__lab.wall.ctls.find(c => c.id === 'lab-rec').enabled(), hover: window.__lab.wall.hover })))); await page.screenshot({ path: '/tmp/recfail.png' }); throw e; }
await sleep(2500);
await page.screenshot({ path: out + '/lab-recording.png' });
const expected = await page.evaluate(() => window.__audio.engine.ctx.currentTime - window.__lab.rec.tRec);
await clickWall('lab-rec');
await page.waitForFunction(() => window.__lab.rec.take, null, { timeout: 10000 });
const tk = await page.evaluate(() => {
  const t = window.__lab.rec.take, sr = window.__audio.engine.ctx.sampleRate, L = t[0], sd = window.__lab.transport.stepDur, st = window.__lab.rec.startAt;
  let pk = 0, first = -1; for (let i = 0; i < L.length; i++) { const v = Math.abs(L[i]); if (v > pk) pk = v; if (first < 0 && v > 0.02) first = i; }
  const songT = st + first / sr, k = songT / sd;
  return { secs: +(L.length / sr).toFixed(2), peak: +pk.toFixed(3), firstOnsetSongTime: +songT.toFixed(4), gridErrMs: +(Math.abs(k - Math.round(k)) * sd * 1000).toFixed(2) };
});
ok('count-in, then the lab take records (non-silent, length = record time)', c1 === 'countin' && tk.peak > 0.05 && Math.abs(tk.secs - expected) < 0.6, { ...tk, expected: +expected.toFixed(2) });
ok('first hit in the take sits on the song 16th-note grid (within 15 ms)', tk.gridErrMs < 15, tk);
const ev0 = await page.evaluate(() => window.__lab.tool('rhythm').api.stats.events);
await clickWall('lab-take');
const tpk = await labPeak(1500);
const ev1 = await page.evaluate(() => window.__lab.tool('rhythm').api.stats.events);
ok('PLAY TAKE plays the lab take (LAB meter moves, live tools paused)', tpk > 0.01 && ev1 - ev0 <= 3, { tpk, liveEvents: ev1 - ev0 });
await clickWall('lab-stop'); await sleep(300);
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), clickWall('lab-save')]);
const wavPath = out + '/test-lab-take.wav'; await dl.saveAs(wavPath);
const b = fs.readFileSync(wavPath);
const hdr = { name: dl.suggestedFilename(), riff: b.toString('ascii', 0, 4), wave: b.toString('ascii', 8, 12), ch: b.readUInt16LE(22), rate: b.readUInt32LE(24), bits: b.readUInt16LE(34), secs: +((b.length - 44) / 4 / b.readUInt32LE(24)).toFixed(2) };
ok('SAVE LAB WAV: valid 16-bit 48 kHz stereo, ..._lab_takeN.wav', hdr.riff === 'RIFF' && hdr.wave === 'WAVE' && hdr.ch === 2 && hdr.bits === 16 && hdr.rate === 48000 && /_lab_take\d+\.wav$/.test(hdr.name) && Math.abs(hdr.secs - tk.secs) < 0.2, hdr);
await page.evaluate(() => window.__lab.toggle('rhythm', false)); await sleep(200);
R.perf.allOffAgain = { forward: await info('forward'), wall: await info('wall') };
await browser.close();
R.pass = Object.values(R.checks).every(c => c.pass) && !R.errors.length && !R.failed.length;
fs.writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
for (const [k, v] of Object.entries(R.checks)) console.log(v.pass ? 'OK ' : 'XX ', k, v.pass ? '' : JSON.stringify(v.detail ?? '').slice(0, 400));
console.log('errors', JSON.stringify(R.errors), 'failed', JSON.stringify(R.failed));
console.log('perf', JSON.stringify(R.perf));
process.exit(R.pass ? 0 : 1);
