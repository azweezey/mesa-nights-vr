// Proves the on-screen boot guard: (1) app JS never arrives -> 15 s message, (2) app JS has a syntax error -> error shown.
import { chromium } from 'playwright';
const url = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const mode of ['abort', 'syntax']) {
  const p = await b.newPage();
  await p.route(/assets\/index-.*\.js$/, r => mode === 'abort' ? r.abort() : r.fulfill({ status: 200, contentType: 'text/javascript', body: 'const a = ;' }));
  await p.goto(url);
  await p.waitForTimeout(mode === 'abort' ? 16500 : 2000);
  const t = await p.evaluate(() => document.getElementById('status').textContent);
  await p.screenshot({ path: 'proof/guard-' + mode + '.png' });
  console.log('== ' + mode + '\n' + t.slice(0, 400));
  await p.close();
}
await b.close();
