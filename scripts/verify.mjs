// Headless check: page loads with no console / page errors, scene renders, per-stop draw calls + triangles,
// and the Enter VR button requests an immersive-vr session with the right features (via a stub navigator.xr).
// Usage: node scripts/verify.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';
const url = process.argv[2] ?? 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = { url, errors: [], warnings: [], failed: [], stops: [], xr: null };
async function run(stubXR) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', m => { const t = m.text(); if (m.type() === 'error') report.errors.push(t); else if (m.type() === 'warning') report.warnings.push(t); });
  page.on('pageerror', e => report.errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => report.failed.push(r.url() + ' ' + r.failure()?.errorText));
  page.on('response', r => { if (r.status() >= 400) report.failed.push(r.status() + ' ' + r.url()); });
  // STRIP=1: simulate an old Quest Browser that lacks these APIs (the page's polyfills must cover them)
  if (process.env.STRIP) await page.addInitScript(() => {
    delete CanvasRenderingContext2D.prototype.roundRect; delete Path2D.prototype.roundRect;
    delete Array.prototype.at; delete String.prototype.at; delete Array.prototype.findLast; delete Object.hasOwn;
    delete String.prototype.replaceAll; delete window.structuredClone;
    window.__stripped = typeof CanvasRenderingContext2D.prototype.roundRect === 'undefined';
  });
  if (stubXR) await page.addInitScript(() => {
    window.__xrCalls = [];
    Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async m => m === 'immersive-vr', requestSession: (mode, init) => { window.__xrCalls.push({ mode, init }); return new Promise(() => {}); }, addEventListener() {}, removeEventListener() {} } });
  });
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__vr, null, { timeout: 180000 });
  return page;
}
const page = await run(false);
await page.waitForTimeout(1500);
await page.screenshot({ path: out + '/desktop.png' });
report.optStats = await page.evaluate(() => window.__vr.optStats);
report.compat = await page.evaluate(() => ({ stripped: window.__stripped ?? null, roundRectPolyfilled: !/native code/.test(String(CanvasRenderingContext2D.prototype.roundRect)), path2d: typeof Path2D.prototype.roundRect }));
const n = await page.evaluate(() => window.__vr.stops.length);
for (let i = 0; i < n; i++) {
  const s = await page.evaluate(i => window.__vr.still(i), i);
  report.stops.push(s);
  await page.screenshot({ path: out + '/stop-' + String(i + 1).padStart(2, '0') + '-' + s.stop + '.png' });
}
await page.close();
const xp = await run(true);
const label = await xp.evaluate(() => document.getElementById('vrbutton')?.textContent);
await xp.click('#vrbutton');
await xp.waitForTimeout(300);
report.xr = { buttonLabel: label, calls: await xp.evaluate(() => window.__xrCalls) };
await browser.close();
fs.writeFileSync(out + '/verify.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ compat: report.compat, errors: report.errors, failed: report.failed, warnings: report.warnings.length, xr: report.xr, stops: report.stops, optStats: report.optStats }, null, 1));
