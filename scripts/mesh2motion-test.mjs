// Headless Playwright test: Mesh2Motion CC0 rigged animated Rights Officer (Stop 6 / 'rights').
// Usage: node scripts/mesh2motion-test.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://127.0.0.1:4337/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof/mesh2motion';
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const R = { url, checks: [], consoleErrors: [], pageErrors: [], failed: [], m2mRequests: [], mpfbRequests: [], perf: {} };
const ok = (name, pass, detail) => { R.checks.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(detail)); };
page.on('console', m => { if (m.type() === 'error') R.consoleErrors.push(m.text()); });
page.on('pageerror', e => R.pageErrors.push(e.message));
page.on('request', req => {
  if (req.url().includes('rights-officer-mesh2motion.glb')) R.m2mRequests.push(req.url());
  if (req.url().includes('rights-officer-mpfb.glb')) R.mpfbRequests.push(req.url());
});
page.on('requestfailed', r => R.failed.push(r.url() + ' ' + r.failure()?.errorText));
page.on('response', r => { if (r.status() >= 400) R.failed.push(r.status() + ' ' + r.url()); });

const fallbackMode = process.argv.includes('--fallback');
if (fallbackMode) await page.route('**/rights-officer-mesh2motion.glb', r => r.fulfill({ status: 404, body: 'missing' }));
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__vr && window.__rights, null, { timeout: 180000 });
const npc = () => page.evaluate(() => window.__rights.getState().npc);

// 1. Before Stop 6: nothing fetched
const before = await page.evaluate(async () => { const s = await window.__vr.still(3); return { s, n: window.__rights.getState().npc }; });
R.perf.stop4Before = before.s;
ok('Mesh2Motion .glb NOT fetched before entering the Rights Office (lazy load kept)', R.m2mRequests.length === 0 && !before.n.avatarLoaded, { req: R.m2mRequests.length });
ok('Stop 4 draw calls within Quest budget (<= 150)', before.s.calls <= 150, before.s);

// 2. Enter Rights Office
await page.evaluate(async () => { await window.__vr.still(window.__vr.stops.indexOf('rights')); window.__vr.resume(); });
await page.waitForFunction(() => { const n = window.__rights.getState().npc; return n.avatarLoaded || n.avatarError; }, null, { timeout: 60000 });
await sleep(300);
let n = await npc();
const stop6 = await page.evaluate(() => window.__vr.frameInfo());
R.perf.stop6 = stop6;
ok('Rights Office visible', await page.evaluate(() => window.__rights.getState().visible));
if (!fallbackMode) {
  ok('Mesh2Motion rigged .glb loaded as the Rights Officer (source mesh2motion, no fallback)',
    R.m2mRequests.length >= 1 && n.avatarLoaded && n.avatarSource === 'mesh2motion' && !n.mesh2motionError && R.mpfbRequests.length === 0,
    { req: R.m2mRequests.length, mpfb: R.mpfbRequests.length, source: n.avatarSource, err: n.mesh2motionError, loadErr: n.avatarError });
  ok('Rigged: non-zero SkinnedMesh count and 60+ bones', n.skinnedMeshCount >= 1 && n.boneCount >= 60, { skinned: n.skinnedMeshCount, bones: n.boneCount });
  ok('AnimationMixer active with idle + talking clips, idle playing', n.mixerActive && n.clips.includes('idle') && n.clips.includes('talking') && n.currentClip === 'idle' && n.idleRunning, n);
} else {
  ok('FALLBACK: when the Mesh2Motion .glb fails (404), the previous MPFB avatar loads instead',
    n.avatarLoaded && n.avatarSource === 'mpfb-fallback' && R.mpfbRequests.length >= 1 && !!n.mesh2motionError && n.skinnedMeshCount >= 1,
    { source: n.avatarSource, mpfb: R.mpfbRequests.length, m2mErr: n.mesh2motionError, skinned: n.skinnedMeshCount });
}

if (fallbackMode) {
  await page.evaluate(() => { window.__vr.face({ x: 41.8, y: 1.3, z: -60.9 }); });
  await sleep(500);
  await page.screenshot({ path: out + '/rights-office-fallback-mpfb.png' });
  const left = await page.evaluate(async () => { await window.__vr.still(3); return window.__rights.getState().npc; });
  ok('FALLBACK: leaving unloads the fallback avatar', !left.avatarLoaded && left.skinnedMeshCount === 0, left);
  const unexpected = R.consoleErrors.filter(e => !/404/.test(e));
  ok('FALLBACK: 0 page errors and no console errors other than the browser-generated 404 log for the blocked .glb', unexpected.length === 0 && R.pageErrors.length === 0, { c: R.consoleErrors, p: R.pageErrors });
  R.passed = R.checks.filter(c => c.pass).length; R.total = R.checks.length;
  fs.writeFileSync(out + '/report-fallback.json', JSON.stringify(R, null, 2));
  console.log(`${R.passed}/${R.total} passed`);
  await browser.close();
  process.exit(R.passed === R.total ? 0 : 1);
}

// 3. Animation time advances + skeleton actually moves while idle
const t0 = await npc();
const hands = new Set();
for (let i = 0; i < 10; i++) { await sleep(150); hands.add((await npc()).handHeight); }
const t1 = await npc();
ok('Idle animation time advances', t1.mixerTime > t0.mixerTime && t1.idleTime !== t0.idleTime, { mixer0: t0.mixerTime, mixer1: t1.mixerTime, idle0: t0.idleTime, idle1: t1.idleTime });
ok('Skeleton moves between frames (left hand height changes)', hands.size >= 3, { samples: [...hands] });

await page.evaluate(() => { window.__vr.face({ x: 41.8, y: 1.3, z: -60.9 }); });
await sleep(300);
await page.screenshot({ path: out + '/rights-office-mesh2motion.png' });
await page.evaluate(() => { window.__vr.moveTo(41.32, 0, -60.05); window.__vr.face({ x: 42.05, y: 1.2, z: -61.18 }); });
await sleep(400);
await page.screenshot({ path: out + '/rights-officer-idle-closeup.png' });
await sleep(900);
await page.screenshot({ path: out + '/rights-officer-idle-closeup-later.png' });

// 4. Ask the officer -> speaking -> crossfade to talking
await page.evaluate(() => { window.__vr.moveTo(40.0, 0, -58.25); window.__vr.face({ x: 41.8, y: 1.2, z: -60.9 }); });
await sleep(200);
const pt = await page.evaluate(() => window.__vr.toScreen(window.__rights.ctlWorld('npc', 'npc-gaps')));
await page.mouse.click(pt.x, pt.y);
let sawTalking = false, talkAdvance = false, bubble = false;
let talkStart = -1;
for (let i = 0; i < 40; i++) {
  await sleep(100);
  const s = await npc();
  if (s.bubbleVisible) bubble = true;
  if (s.currentClip === 'talking') {
    if (!sawTalking) { sawTalking = true; talkStart = s.talkingTime; await sleep(500); await page.screenshot({ path: out + '/rights-officer-talking.png' }); }
    else if (Math.abs(s.talkingTime - talkStart) > 0.2) talkAdvance = true;
  }
  if (sawTalking && talkAdvance && i > 5) break;
}
const speaking = await npc();
ok('Quick-ask opens the speech bubble', bubble, speaking);
ok('Speaking crossfades to the Mesh2Motion talking clip and it advances', sawTalking && talkAdvance, { sawTalking, talkAdvance, speaking });

// 5. After speech ends -> back to idle
await page.waitForFunction(() => { const s = window.__rights.getState().npc; return !s.speaking && s.currentClip === 'idle'; }, null, { timeout: 120000 }).catch(() => {});
await page.waitForFunction(() => { const s = window.__rights.getState().npc; return s.currentClip === 'idle' && s.talkingWeight < 0.05 && s.idleWeight > 0.95; }, null, { timeout: 60000 }).catch(() => {});
const after = await npc();
ok('After speaking, blends back to idle (talking weight ~0)', after.currentClip === 'idle' && after.talkingWeight < 0.05 && after.idleWeight > 0.95, after);
await page.screenshot({ path: out + '/rights-office-after-answer.png' });
R.perf.stop6After = await page.evaluate(() => window.__vr.frameInfo());

// 6. Leave -> disposed
const left = await page.evaluate(async () => { const s = await window.__vr.still(3); return { s, n: window.__rights.getState().npc }; });
R.perf.stop4After = left.s;
ok('Leaving the Rights Office unloads the avatar and mixer, and frees its GPU geometry + textures',
  !left.n.avatarLoaded && !left.n.mixerActive && left.n.skinnedMeshCount === 0 && left.s.geometries < R.perf.stop6After.geometries && left.s.textures < R.perf.stop6After.textures,
  { loaded: R.perf.stop6After, afterLeave: left.s, n: left.n });
// 7. Re-enter -> loads again
await page.evaluate(async () => { await window.__vr.still(window.__vr.stops.indexOf('rights')); window.__vr.resume(); });
await page.waitForFunction(() => { const n = window.__rights.getState().npc; return n.avatarLoaded || n.avatarError; }, null, { timeout: 60000 });
const re = await npc();
ok('Re-entering the Rights Office reloads the Mesh2Motion avatar with mixer', re.avatarLoaded && re.avatarSource === 'mesh2motion' && re.mixerActive, re);

ok('0 console errors', R.consoleErrors.length === 0, R.consoleErrors);
ok('0 page errors', R.pageErrors.length === 0, R.pageErrors);
ok('0 failed requests / HTTP >= 400', R.failed.length === 0, R.failed);

R.passed = R.checks.filter(c => c.pass).length; R.total = R.checks.length;
fs.writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
console.log(`${R.passed}/${R.total} passed`, JSON.stringify(R.perf));
await browser.close();
process.exit(R.passed === R.total ? 0 : 1);
