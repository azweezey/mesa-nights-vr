// Emulate a Quest 2 browser roughly: Quest UA, 6x CPU throttle via CDP, SwiftShader GL. Measures time until the scene is
// interactive (body.ready) and logs the loader text over time + any console errors.
// Usage: node scripts/quest-timing.mjs <url> [throttle=6] [timeoutSec=300]
import { chromium } from 'playwright';
const url = process.argv[2], rate = +(process.argv[3] ?? 6), limit = +(process.argv[4] ?? 300) * 1000;
const UA = 'Mozilla/5.0 (X11; Linux x86_64; Quest 2) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/37.0.0.0 SamsungBrowser/4.0 Chrome/134.0.6998.135 VR Safari/537.36';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ userAgent: UA, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const p = await ctx.newPage();
const errs = [];
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
p.on('pageerror', e => errs.push('pageerror: ' + e.message));
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
const cdp = await ctx.newCDPSession(p);
await cdp.send('Emulation.setCPUThrottlingRate', { rate });
const t0 = Date.now();
await p.goto(url, { waitUntil: 'commit' });
let last = '', ready = false, firstFrame = null;
while (Date.now() - t0 < limit) {
  const s = await p.evaluate(() => ({ status: document.getElementById('status')?.textContent ?? '', ready: document.body?.classList.contains('ready') ?? false, all: !!window.__allRoomsBuilt })).catch(() => null);
  if (s) {
    if (s.status !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(s.status.slice(0, 160))); last = s.status; }
    if (s.ready && !ready) { ready = true; firstFrame = (Date.now() - t0) / 1000; console.log('INTERACTIVE at', firstFrame.toFixed(1) + 's'); }
    if (ready && s.all) { console.log('ALL ROOMS at', ((Date.now() - t0) / 1000).toFixed(1) + 's'); break; }
    if (ready && process.env.STOP_AT_READY) break;
    if (ready && Date.now() - t0 > 240000) break;
  }
  await new Promise(r => setTimeout(r, 500));
}
console.log(JSON.stringify({ rate, interactive_s: firstFrame, errors: errs }));
await b.close();
