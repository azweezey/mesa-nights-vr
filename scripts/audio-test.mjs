// Headless audio check for stop 4 (mixer) and stop 5 (vocal booth), with a fake mic and the Quest-missing APIs deleted.
// Usage: node scripts/audio-test.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';
const url = process.argv[2] ?? 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof/audio';
fs.mkdirSync(out, { recursive: true });
const base = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream'];
const R = { url, errors: [], failed: [], checks: {} };
const ok = (k, v, detail) => { R.checks[k] = { pass: !!v, ...(detail !== undefined ? { detail } : {}) }; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(browser, extraInit) {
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
  if (extraInit) await page.addInitScript(extraInit);
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__vr && window.__audio, null, { timeout: 180000 });
  return page;
}
async function goStop(page, i) {
  for (let k = 0; k < 12; k++) {
    const cur = await page.evaluate(() => +document.getElementById('stopname').textContent.slice(0, 2) - 1);
    if (cur === i) return; await page.keyboard.press(cur < i ? 'ArrowRight' : 'ArrowLeft'); await sleep(1500);
  }
  throw new Error('could not reach stop ' + i);
}
const click = async (page, panel, id, fx, fy) => { const p = await page.evaluate(([a, b, c, d]) => window.__vr.ctlScreen(a, b, c, d), [panel, id, fx ?? 0.5, fy ?? 0.5]); await page.mouse.click(p.x, p.y); return p; };

// ---------- mic allowed ----------
let browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',  args: [...base, '--use-fake-ui-for-media-stream'] });
let page = await open(browser);
ok('quest APIs deleted + polyfilled', await page.evaluate(() => window.__stripped && typeof CanvasRenderingContext2D.prototype.roundRect === 'function'));
await goStop(page, 3);
await page.waitForFunction(() => ['ready', 'error'].includes(window.__audio.engine.loadState), null, { timeout: 120000 });
const ld = await page.evaluate(() => ({ state: window.__audio.engine.loadState, err: window.__audio.engine.loadError, dur: window.__audio.engine.duration, stems: window.__audio.engine.strips.map(s => s.def.id + ':' + (s.buf ? s.buf.duration.toFixed(1) + 's/' + s.buf.numberOfChannels + 'ch' : 'none')) }));
ok('stems load + decode', ld.state === 'ready', ld);
// PLAY through the real mouse ray on the in-world button
await click(page, 'mixer', 'play'); await sleep(2500);
const pl = await page.evaluate(() => { const e = window.__audio.engine; return { playing: e.playing, pos: +e.position().toFixed(2), ctx: e.ctx.state, levels: e.strips.map(s => +s.level.toFixed(3)), master: +e.masterLevel.toFixed(3) }; });
ok('PLAY button (mouse ray) starts all stems', pl.playing && pl.pos > 1 && pl.ctx === 'running', pl);
// fader drag through the mouse ray: drag the first fader to the bottom
const top = await page.evaluate(() => window.__vr.ctlScreen('mixer', 'fader0', 0.5, 0.5));
const bot = await page.evaluate(() => window.__vr.ctlScreen('mixer', 'fader0', 0.5, 1.2));
await page.mouse.move(top.x, top.y); await page.mouse.down(); await page.mouse.move(bot.x, bot.y, { steps: 5 }); await page.mouse.up(); await sleep(400);
const fd = await page.evaluate(() => { const s = window.__audio.engine.strips[0]; return { fader: s.fader, gain: +s.gain.gain.value.toFixed(4) }; });
ok('fader drag sets stem gain', fd.fader === 0 && fd.gain < 0.01, fd);
await page.evaluate(() => window.__audio.set('mixer', 'fader0', 0.8));
await click(page, 'mixer', 'solo1'); await sleep(300);
const so = await page.evaluate(() => window.__audio.engine.strips.map(s => +s.gain.gain.value.toFixed(3)));
ok('solo drums silences the others', so[1] > 0.3 && so.filter((g, i) => i !== 1).every(g => g < 0.01), so);
await click(page, 'mixer', 'solo1'); await click(page, 'mixer', 'mute2'); await sleep(300);
const mu = await page.evaluate(() => window.__audio.engine.strips.map(s => +s.gain.gain.value.toFixed(3)));
ok('mute bass', mu[2] < 0.01 && mu[0] > 0.3, mu);
await click(page, 'mixer', 'mute2');
await page.evaluate(() => window.__audio.set('mixer', 'scrub', 0.5)); await sleep(500);
const sk = await page.evaluate(() => +window.__audio.engine.position().toFixed(1));
ok('scrub seeks', Math.abs(sk - (await page.evaluate(() => window.__audio.engine.duration)) / 2) < 2, sk);
await sleep(1500);
// every stem's meter must move at some point (some stems are sparse), sampled at 3 spots in the song
const lv = { levels: [], master: 0 };
for (const f of [0.3, 0.5, 0.73, 0.745]) { // 0.725: Barbie's sparse OTHER stem only plays around 2:06-2:10 and the outro
  await page.evaluate(f => window.__audio.set('mixer', 'scrub', f), f); await sleep(300);
  for (let k = 0; k < 10; k++) { const m = await page.evaluate(() => ({ l: window.__audio.engine.strips.map(s => s.level), m: window.__audio.engine.masterLevel })); m.l.forEach((v, i) => (lv.levels[i] = Math.max(lv.levels[i] || 0, +v.toFixed(3)))); lv.master = Math.max(lv.master, +m.m.toFixed(3)); await sleep(150); }
}
ok('analysers read non-zero levels on every stem', lv.master > 0.01 && lv.levels.every(l => l > 0.001), lv);
await page.evaluate(() => window.__audio.set('mixer', 'scrub', 0.5)); await sleep(1200);
await page.screenshot({ path: out + '/stop-04-mixer.png' });
await click(page, 'mixer', 'play'); await sleep(200);
ok('PAUSE', !(await page.evaluate(() => window.__audio.engine.playing)));
await click(page, 'mixer', 'restart'); await sleep(800);
ok('RESTART plays from the top', await page.evaluate(() => window.__audio.engine.playing && window.__audio.engine.position() < 2));
// ---------- booth ----------
await goStop(page, 4);
ok('leaving the control room stops playback', !(await page.evaluate(() => window.__audio.engine.playing && window.__audio.booth.state === 'idle')));
R.beforeMic = await page.evaluate(() => ({ cls: document.body.className, status: document.getElementById('status').textContent.slice(0, 400), stop: document.getElementById('stopname').textContent, hidden: document.getElementById('micbtn').hidden }));
await page.click('#micbtn', { timeout: 8000 }).catch(e => { console.log(JSON.stringify(R, null, 1)); throw e; }); await page.waitForFunction(() => window.__audio.recorder.state !== 'asking', null, { timeout: 10000 }); await sleep(800);
let micPeak = 0; for (let k = 0; k < 25; k++) { micPeak = Math.max(micPeak, await page.evaluate(() => window.__audio.recorder.level)); await sleep(100); }
const mic = await page.evaluate(() => ({ state: window.__audio.recorder.state, btnHidden: document.getElementById('micbtn').hidden }));
ok('2D "allow mic" button opens the mic', mic.state === 'ready' && mic.btnHidden, mic);
ok('mic meter reads the fake mic', micPeak > 0.01, micPeak);
await click(page, 'booth', 'rec'); await sleep(800);
const ci = await page.evaluate(() => window.__audio.booth.state); await sleep(2000);
const rc = await page.evaluate(() => window.__audio.booth.state);
await sleep(3000); await page.screenshot({ path: out + '/stop-05-booth-recording.png' });
const p0 = await page.evaluate(() => window.__vr.ctlScreen('booth', 'rec'));
const expected = await page.evaluate(() => window.__audio.engine.ctx.currentTime - window.__audio.booth.tRec);
await page.mouse.click(p0.x, p0.y);
await page.waitForFunction(() => window.__audio.booth.take, null, { timeout: 10000 });
const tk = await page.evaluate(() => { const t = window.__audio.booth.take, sr = window.__audio.engine.ctx.sampleRate; let pk = 0; for (const v of t) pk = Math.max(pk, Math.abs(v)); return { secs: +(t.length / sr).toFixed(2), peak: +pk.toFixed(3), sr, n: window.__audio.booth.takeN }; });
ok('count-in then recording', ci === 'countin' && rc === 'recording', { ci, rc });
ok('take captured (length matches record time, non-silent)', Math.abs(tk.secs - expected) < 0.6 && tk.peak > 0.01, { ...tk, expected: +expected.toFixed(2) });
await click(page, 'booth', 'playtake'); await sleep(1500);
const pt = await page.evaluate(() => ({ state: window.__audio.booth.state, playing: window.__audio.engine.playing, vocalsGain: +window.__audio.engine.strips[0].gain.gain.value.toFixed(3), master: window.__audio.engine.masterLevel }));
ok('take plays back over the beat (vocals stem muted)', pt.state === 'playing' && pt.playing && pt.vocalsGain < 0.01 && pt.master > 0.01, pt);
await page.screenshot({ path: out + '/stop-05-booth.png' });
await click(page, 'booth', 'bstop'); await sleep(300);
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), click(page, 'booth', 'save')]);
const wavPath = out + '/test-take.wav'; await dl.saveAs(wavPath);
const b = fs.readFileSync(wavPath);
const hdr = { name: dl.suggestedFilename(), bytes: b.length, riff: b.toString('ascii', 0, 4), wave: b.toString('ascii', 8, 12), ch: b.readUInt16LE(22), rate: b.readUInt32LE(24), bits: b.readUInt16LE(34), secs: +((b.length - 44) / 2 / b.readUInt32LE(24)).toFixed(2) };
ok('SAVE WAV downloads a valid 16-bit mono WAV', hdr.riff === 'RIFF' && hdr.wave === 'WAVE' && hdr.ch === 1 && hdr.bits === 16 && Math.abs(hdr.secs - tk.secs) < 0.2, hdr);
R.song = await page.evaluate(() => window.__audio.engine.strips.map(s => s.def.label));
await browser.close();

// ---------- mic denied ----------
browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',  args: base });
// the exact error the Quest Browser throws when you tap Block on the mic prompt
page = await open(browser, () => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError')); });
await goStop(page, 4);
await click(page, 'booth', 'mic'); await page.waitForFunction(() => !['off', 'asking'].includes(window.__audio.recorder.state), null, { timeout: 15000 }); await sleep(600);
const dn = await page.evaluate(() => ({ state: window.__audio.recorder.state, msg: window.__audio.recorder.message }));
ok('mic denied shows a clear in-scene message', dn.state === 'denied' && /blocked/i.test(dn.msg), dn);
await page.screenshot({ path: out + '/stop-05-mic-denied.png' });
await browser.close();
R.errors = R.errors.filter(e => !/denied|NotAllowedError|Permission/i.test(e) || !e);
R.pass = Object.values(R.checks).every(c => c.pass) && !R.errors.length && !R.failed.length;
fs.writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
console.log(JSON.stringify(R, null, 1));
process.exit(R.pass ? 0 : 1);
