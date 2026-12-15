import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.goto(process.argv[2]); await p.waitForFunction(() => window.__vr, null, { timeout: 180000 });
for (const i of [4, 5, 7, 8]) { await p.evaluate(i => window.__vr.still(i), i); console.log(i, JSON.stringify(await p.evaluate(() => window.__vr.heavy().slice(0, 8)))); }
await b.close();
