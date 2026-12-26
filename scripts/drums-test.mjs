// Headless check for the drum kit at stop 4: 2D keys + mouse, scripted controller swings (hit detection, velocity,
// retrigger guard, haptics, grip kick), recording aligned to the beat, mixer DRUM TAKE strip, stereo WAV export.
// Quest-missing APIs deleted. Usage: node scripts/drums-test.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';
const url = process.argv[2] ?? 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof/drums';
fs.mkdirSync(out, { recursive: true });
const R = { url, errors: [], failed: [], checks: {} };
const ok = (k, v, detail) => { R.checks[k] = { pass: !!v, ...(detail !== undefined ? { detail } : {}) }; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') R.errors.push(m.text()); });
page.on('pageerror', e => R.errors.push('pageerror: ' + e.message));
page.on('response', r => { if (r.status() >= 400) R.failed.push(r.status() + ' ' + r.url()); });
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
ok('drum kit is off by default (not loaded)', await page.evaluate(() => window.__drums === null));
await page.evaluate(() => window.__lab.toggle('drums', true)); // the DRUM KIT switch on the lab wall
await page.waitForFunction(() => window.__drums && window.__drums.stats.loaded && window.__audio.engine.loadState === 'ready', null, { timeout: 120000 });
ok('drum sounds synthesized + stems loaded', true);
await page.evaluate(() => window.__vr.look(-100, -38)); await sleep(600);
await page.screenshot({ path: out + '/stop-04-drum-kit.png' });

// ---- 2D keys ----
const peakAfter = async fn => { await fn(); let pk = 0; for (let i = 0; i < 8; i++) { pk = Math.max(pk, await page.evaluate(() => window.__drums.level())); await sleep(40); } return pk; };
const keys = { ' ': 'kick', f: 'snare', h: 'hihat', g: 'hihatOpen', t: 'tom1', y: 'tom2', c: 'crash', r: 'ride' };
const levels = {};
for (const [k, id] of Object.entries(keys)) { levels[id] = +(await peakAfter(() => page.keyboard.press(k === ' ' ? 'Space' : k))).toFixed(3); await sleep(250); }
const by = await page.evaluate(() => window.__drums.stats.byPad);
ok('every 2D key plays its drum', Object.values(keys).every(id => by[id] >= 1), by);
ok('drum analyser reads levels for every drum', Object.values(levels).every(l => l > 0.01), levels);
ok('keys did not change the stop', await page.evaluate(() => document.getElementById('stopname').textContent.startsWith('04')));
// ---- mouse click on a pad ----
for (const id of ['tom2', 'hihat']) { // (the snare sits under the 2D page's stop bar at this camera angle)
  const p = await page.evaluate(id => window.__vr.toScreen(window.__drums.padScreenWorld(id)), id);
  await page.mouse.click(p.x, p.y); await sleep(150);
  ok('mouse click on ' + id + ' pad', await page.evaluate(id => window.__drums.stats.last === id, id), p);
}
await page.evaluate(() => window.__vr.look(-100, -14)); await sleep(400);
await page.screenshot({ path: out + '/stop-04-drum-panel.png' });
// ---- scripted controller swings through the real hit-detection code ----
const sw = await page.evaluate(() => {
  const d = window.__drums, v = window.__vr.vec, res = {}; let now = 1000;
  for (const id of ['snare', 'hihat', 'tom1', 'tom2', 'crash', 'ride']) {
    const { c, n } = d.padWorld(id); now += 1;
    const fast = d.step(0, c.clone().addScaledVector(n, 0.05), c.clone().addScaledVector(n, -0.02), 1 / 72, now);      // 5 m/s down
    const dbl = d.step(0, c.clone().addScaledVector(n, 0.05), c.clone().addScaledVector(n, -0.02), 1 / 72, now + 0.02); // same swing again 20 ms later
    const soft = d.step(1, c.clone().addScaledVector(n, 0.012), c.clone().addScaledVector(n, -0.004), 1 / 72, now + 0.5); // ~1.2 m/s
    const slow = d.step(1, c.clone().addScaledVector(n, 0.003), c.clone().addScaledVector(n, -0.001), 1 / 72, now + 0.9); // too slow
    const up = d.step(0, c.clone().addScaledVector(n, -0.02), c.clone().addScaledVector(n, 0.05), 1 / 72, now + 0.95);   // upward, no hit
    res[id] = { fast: fast && fast.pad, fastVel: fast && fast.vel, dbl: !!dbl, soft: soft && soft.vel, slow: !!slow, up: !!up };
  }
  void v; return res;
});
ok('downward swing hits the right pad', Object.entries(sw).every(([id, r]) => r.fast === id), sw);
ok('retrigger guard: no double hit within 70 ms', Object.values(sw).every(r => !r.dbl));
ok('velocity: soft swing quieter than fast; too-slow and upward swings ignored', Object.values(sw).every(r => r.soft && r.soft < r.fastVel && !r.slow && !r.up));
// fake XR controller (matrixWorld + gamepad with haptics) through stickFrame
const fk = await page.evaluate(() => {
  const d = window.__drums; window.__pulses = [];
  const { c, n } = d.padWorld('snare'); const STICK = 0.38;
  const mk = p => ({ updateMatrixWorld() {}, matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p.x, p.y, p.z + STICK, 1] } });
  const btn = pr => ({ pressed: pr, touched: pr, value: pr ? 1 : 0 });
  const src = grip => ({ handedness: 'right', gamepad: { buttons: [btn(false), btn(grip), btn(false), btn(false)], axes: [0, 0, 0, 0], hapticActuators: [{ pulse: (v, ms) => { window.__pulses.push([+v.toFixed(2), ms]); return Promise.resolve(true); } }] } });
  const before = d.stats.hits;
  d.stickFrame(0, mk(c.clone().addScaledVector(n, 0.06)), src(false), 1 / 72, 2000);
  d.stickFrame(0, mk(c.clone().addScaledVector(n, -0.02)), src(false), 1 / 72, 2000.014);
  const snare = d.stats.last;
  d.stickFrame(0, mk(c.clone().addScaledVector(n, 0.3)), src(true), 1 / 72, 2000.1); // right grip = kick
  return { hits: d.stats.hits - before, snare, kick: d.stats.last, pulses: window.__pulses };
});
ok('fake controller: stick tip through the snare plays it + haptic pulse; right grip = kick', fk.snare === 'snare' && fk.kick === 'kick' && fk.hits === 2 && fk.pulses.length === 2, fk);

// ---- recording ----
const recBtn = await page.evaluate(() => window.__vr.toScreen(window.__drums.ctlWorld('drec')));
await page.mouse.click(recBtn.x, recBtn.y); await sleep(300);
const st1 = await page.evaluate(() => window.__drums.rec.state);
await page.waitForFunction(() => window.__drums.rec.state === 'recording', null, { timeout: 10000 }).catch(async e => { console.log('DBG', st1, JSON.stringify(recBtn), JSON.stringify(await page.evaluate(() => ({ msg: window.__drums.rec.msg, st: window.__drums.rec.state })))); for (const [k, v] of Object.entries(R.checks)) console.log(v.pass ? 'OK ' : 'XX ', k, v.pass ? '' : JSON.stringify(v.detail ?? '').slice(0, 300)); console.log(R.errors); await page.screenshot({ path: out + '/dbg.png' }); throw e; });
// four snare hits ~0.6 s apart, logged on the audio clock relative to the record start
const hitTimes = await page.evaluate(async () => { const d = window.__drums, e = window.__audio.engine, out = []; await new Promise(r => setTimeout(r, 400)); for (let i = 0; i < 4; i++) { out.push(e.ctx.currentTime - d.rec.tRec); d.hit('snare', 1); await new Promise(r => setTimeout(r, 600)); } return out; });
await sleep(400);
await page.screenshot({ path: out + '/stop-04-drums-recording.png' });
const expected = await page.evaluate(() => window.__audio.engine.ctx.currentTime - window.__drums.rec.tRec);
await page.mouse.click(recBtn.x, recBtn.y);
await page.waitForFunction(() => window.__drums.rec.take, null, { timeout: 10000 });
const tk = await page.evaluate(times => {
  const t = window.__drums.rec.take, sr = window.__audio.engine.ctx.sampleRate, L = t[0];
  let pk = 0; for (const v of L) pk = Math.max(pk, Math.abs(v));
  const onsets = times.map(tt => { const s0 = Math.max(0, Math.round((tt - 0.05) * sr)); for (let i = s0; i < Math.min(L.length, s0 + sr * 0.3); i++) if (Math.abs(L[i]) > 0.05) return +((i / sr - tt) * 1000).toFixed(1); return null; });
  return { secs: +(L.length / sr).toFixed(2), peak: +pk.toFixed(3), sr, ch: t.length, onsetErrMs: onsets, mixerStrip: !!window.__audio.engine.take.buf };
}, hitTimes);
ok('count-in then recording (REC clicked through the mouse ray)', st1 === 'countin');
ok('drum take is non-silent and as long as the record time', tk.peak > 0.05 && Math.abs(tk.secs - expected) < 0.6, { ...tk, expected: +expected.toFixed(2) });
ok('hits land in the take where they were played (within 40 ms)', tk.onsetErrMs.every(x => x !== null && Math.abs(x) < 40), tk.onsetErrMs);
ok('take appears as the DRUM TAKE strip in the mixer', tk.mixerStrip);
await page.evaluate(() => window.__drums.tap('dplay'));
let tkLevel = 0; for (let i = 0; i < 30; i++) { tkLevel = Math.max(tkLevel, await page.evaluate(() => window.__audio.engine.take.level)); await sleep(100); }
ok('PLAY TAKE plays the drum take with the song (take strip meter moves)', tkLevel > 0.01 && await page.evaluate(() => window.__drums.rec.state === 'playing'), tkLevel);
await page.evaluate(() => window.__vr.look(0, -12)); await sleep(800);
await page.screenshot({ path: out + '/stop-04-mixer-drum-take.png' });
await page.evaluate(() => window.__drums.tap('dstop')); await sleep(300);
await page.evaluate(() => window.__vr.look(-100, -14)); await sleep(300);
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.evaluate(() => window.__drums.tap('dsave'))]);
const wavPath = out + '/test-drum-take.wav'; await dl.saveAs(wavPath);
const b = fs.readFileSync(wavPath);
const hdr = { name: dl.suggestedFilename(), bytes: b.length, riff: b.toString('ascii', 0, 4), wave: b.toString('ascii', 8, 12), ch: b.readUInt16LE(22), rate: b.readUInt32LE(24), bits: b.readUInt16LE(34), secs: +((b.length - 44) / 4 / b.readUInt32LE(24)).toFixed(2) };
ok('SAVE WAV: valid 16-bit 48 kHz stereo WAV named ..._drums_takeN.wav', hdr.riff === 'RIFF' && hdr.wave === 'WAVE' && hdr.ch === 2 && hdr.bits === 16 && hdr.rate === 48000 && /_drums_take\d+\.wav$/.test(hdr.name) && Math.abs(hdr.secs - tk.secs) < 0.2, hdr);
await page.screenshot({ path: out + '/stop-04-drum-kit-saved.png' });
R.drawCalls = await page.evaluate(async () => { const s = await window.__vr.still(3); window.__vr.look(-100, -14); window.__vr.resume(); return s; });
await browser.close();
R.pass = Object.values(R.checks).every(c => c.pass) && !R.errors.length && !R.failed.length;
fs.writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
for (const [k, v] of Object.entries(R.checks)) console.log(v.pass ? 'OK ' : 'XX ', k, v.pass ? '' : JSON.stringify(v.detail ?? '').slice(0, 300));
console.log('errors', JSON.stringify(R.errors), 'failed', JSON.stringify(R.failed), 'drawCalls', JSON.stringify(R.drawCalls));
process.exit(R.pass ? 0 : 1);
