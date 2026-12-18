// Headless Playwright test for Stop 6: Rights Office.
// Usage: node scripts/rights-test.mjs <url> [outDir]
import { chromium } from 'playwright';
import fs from 'node:fs';

const url = process.argv[2] ?? 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] ?? 'proof/rights';
fs.mkdirSync(out, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const R = { url, checks: [], errors: [], failed: [], perf: {}, state: {} };
const ok = (name, pass, detail) => {
  R.checks.push({ name, pass: !!pass, detail });
  if (!pass) console.error('FAIL:', name, detail);
};

page.on('console', m => { if (m.type() === 'error') R.errors.push(m.text()); });
page.on('pageerror', e => R.errors.push('pageerror: ' + e.message));
page.on('requestfailed', r => R.failed.push(r.url() + ' ' + r.failure()?.errorText));
page.on('response', r => { if (r.status() >= 400) R.failed.push(r.status() + ' ' + r.url()); });

await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.__vr && window.__rights, null, { timeout: 180000 });

async function clickRights(panel, id) {
  const pt = await page.evaluate(({ panel, id }) => {
    const w = window.__rights.ctlWorld(panel, id);
    return window.__vr.toScreen(w);
  }, { panel, id });
  if (!pt.onScreen) throw new Error('Control off screen: ' + panel + '/' + id + ' ' + JSON.stringify(pt));
  await page.mouse.click(pt.x, pt.y);
  await sleep(160);
}

// 1. Check Stop 4 (studio) draw calls & Rights Office hidden there
const stop4 = await page.evaluate(async () => {
  const s = await window.__vr.still(3);
  const r = window.__rights.getState();
  return { s, visible: r.visible };
});
R.perf.stop4 = stop4.s;
ok('Stop 4 (studio) keeps Rights Office hidden and draw calls unchanged (<= 100)', !stop4.visible && stop4.s.calls <= 100, stop4);

// 2. Jump to Stop 6 (rights, index 5) and resume loop
const stop6 = await page.evaluate(async () => {
  const idx = window.__vr.stops.indexOf('rights');
  const s = await window.__vr.still(idx);
  window.__vr.resume();
  return { idx, s, state: window.__rights.getState() };
});
R.perf.stop6 = stop6.s;
ok('Stop 6 is "rights" at index 5', stop6.idx === 5 && stop6.state.visible, { idx: stop6.idx, visible: stop6.state.visible });
ok('Stop 6 draw calls < 100 (Quest 2 budget)', stop6.s.calls < 100, stop6.s);

// 3. Catalog + initial ALL view
const S = stop6.state.summary;
ok('Loaded registered catalog workbook (20 songs: 0 cleared, 20 with gaps)',
  S.total === 20 && S.cleared === 0 && S.withGaps === 20 && stop6.state.isSampleData === false && /Registered Catalog/.test(stop6.state.source),
  S);
ok('Gap breakdown matches workbook: 18 BMI registered, 1 BMI pending, 1 BMI missing, 1 MLC registered, 19 MLC pending, 5 open splits notes, 20 Content ID not confirmed',
  S.bmiRegistered === 18 && S.bmiPending === 1 && S.missingBmi === 1 && S.mlcRegistered === 1 && S.pendingMlc === 19 && S.pendingSplits === 5 && S.missingCid === 20,
  S);
ok('Initial ALL view shows 5 rows on page 1 of 4 with BMI/MLC/Content ID and NOT CLEARED status',
  stop6.state.filter === 'all' && stop6.state.page === 0 && stop6.state.pageCount === 4 && stop6.state.visibleRows.length === 5 &&
  stop6.state.visibleRows.every(r => r.cleared === false) &&
  stop6.state.visibleRows[0].title === 'Mesa Nights' && stop6.state.visibleRows[0].bmi === 'Registered' && stop6.state.visibleRows[0].mlc === 'Registered' && stop6.state.visibleRows[0].contentId === 'Pending',
  stop6.state.visibleRows);

// 4. Pagination via real mouse ray: walk all 4 pages and collect every row
const seen = stop6.state.visibleRows.map(r => r.title + '|' + r.id);
const pagesSeen = [stop6.state.visibleRows.length];
for (let k = 0; k < 3; k++) {
  await clickRights('wall', 'page-next');
  const st = await page.evaluate(() => window.__rights.getState());
  pagesSeen.push(st.visibleRows.length);
  seen.push(...st.visibleRows.map(r => r.title + '|' + r.id));
}
const pLast = await page.evaluate(() => window.__rights.getState());
ok('NEXT walks pages 1-4 (5 + 5 + 5 + 5 rows) and reaches all 20 distinct songs',
  pLast.page === 3 && JSON.stringify(pagesSeen) === '[5,5,5,5]' && new Set(seen).size === 20,
  { pagesSeen, distinct: new Set(seen).size, last: pLast.visibleRows.map(r => r.title) });
await page.screenshot({ path: out + '/rights-wall-page4.png' });
for (let k = 0; k < 3; k++) await clickRights('wall', 'page-prev');
const p1 = await page.evaluate(() => window.__rights.getState());
ok('PREV returns to page 1 (5 rows)', p1.page === 0 && p1.visibleRows.length === 5, { page: p1.page, count: p1.visibleRows.length });

// 5. Filter buttons via real mouse ray
await clickRights('wall', 'filter-cleared');
const fCleared = await page.evaluate(() => window.__rights.getState());
ok('CLEARED filter shows only cleared tracks (0 right now) and never an uncleared row',
  fCleared.filter === 'cleared' && fCleared.visibleRows.length === 0 && fCleared.visibleRows.every(r => r.cleared),
  fCleared.visibleRows);
await page.screenshot({ path: out + '/rights-filter-cleared.png' });

await clickRights('wall', 'filter-gaps');
const fGaps = await page.evaluate(() => window.__rights.getState());
ok('GAPS ONLY filter shows only tracks with gaps (5 on page 1, 4 pages)',
  fGaps.filter === 'gaps' && fGaps.visibleRows.length === 5 && fGaps.pageCount === 4 && fGaps.visibleRows.every(r => !r.cleared),
  { len: fGaps.visibleRows.length, pages: fGaps.pageCount });

await clickRights('wall', 'filter-all');
const fAll = await page.evaluate(() => window.__rights.getState());
ok('ALL filter restores full catalog view', fAll.filter === 'all' && fAll.visibleRows.length === 5 && fAll.pageCount === 4, { len: fAll.visibleRows.length });

// 6. Select row 1 (@ 2AM) -> updates Track Inspector
await clickRights('wall', 'row-1');
const sel = await page.evaluate(() => window.__rights.getState());
ok('Clicking a track row updates Track Inspector (@ 2AM with MLC pending + BMI split fix gaps)',
  sel.selectedId === '2am' && sel.selectedTrack?.title === '@ 2AM' && sel.selectedTrack?.cleared === false &&
  sel.selectedTrack?.gaps.includes('MLC registration pending') && sel.selectedTrack?.gaps.includes('BMI publisher split fix pending'),
  sel.selectedTrack);

// Screenshot 1: Rights Wall Board + Gate Plaque + Track Inspector
await page.evaluate(() => { window.__vr.look(12, -2); });
await sleep(200);
await page.screenshot({ path: out + '/rights-wall.png' });

// 7. Turn to Rights Officer NPC & click quick-ask prompts
await page.evaluate(() => { window.__vr.face({ x: 41.8, y: 1.48, z: -60.9 }); });
await sleep(200);
const beforeNpc = await page.evaluate(() => window.__rights.getState().npc);

await clickRights('npc', 'npc-gaps');
let maxJaw = 0;
for (let i = 0; i < 10; i++) {
  const st = await page.evaluate(() => window.__rights.getState().npc);
  if (st.jawOpen > maxJaw) maxJaw = st.jawOpen;
  await sleep(60);
}
const afterNpc = await page.evaluate(() => window.__rights.getState().npc);
ok('Rights Officer prompt opens speech bubble with catalog-derived gap answer',
  afterNpc.bubbleVisible === true && afterNpc.answer.includes('20 of 20') && afterNpc.answer.includes('19 with MLC pending'),
  afterNpc);
ok('Rights Officer turns toward user and animates jaw while speaking',
  Math.abs(afterNpc.yaw - beforeNpc.yaw) > 0.01 || Math.abs(afterNpc.targetYaw - beforeNpc.baseYaw) > 0.01,
  { beforeYaw: beforeNpc.yaw, afterYaw: afterNpc.yaw, targetYaw: afterNpc.targetYaw, maxJaw });
ok('Rights Officer jaw viseme animation moves jaw open > 0.05', maxJaw > 0.05, { maxJaw });

// Screenshot 2: Rights Officer NPC + Speech Bubble + Desk Console
await sleep(150);
await page.screenshot({ path: out + '/rights-npc.png' });

// Check other prompts
await clickRights('npc', 'npc-sync');
const syncAns = await page.evaluate(() => window.__rights.getState().npc.answer);
ok('"Cleared for sync?" answers that no track is cleared yet, names the Content ID blocker, and states the sync gate rule',
  syncAns.includes('No tracks are cleared') && syncAns.includes('Content ID') && syncAns.includes('never pitches uncleared'),
  syncAns);

await clickRights('npc', 'npc-splits');
const splitsAns = await page.evaluate(() => window.__rights.getState().npc.answer);
ok('"Splits rule" states read-only Josh gate + paid Suno / Mesa Nights Productions LLC',
  splitsAns.includes('only Josh') && splitsAns.includes('Mesa Nights Productions LLC'),
  splitsAns);

await clickRights('npc', 'npc-summary');
const sumAns = await page.evaluate(() => window.__rights.getState().npc.answer);
ok('"Summary" reports the 20-song registered catalog (18 BMI registered, 1 MLC registered, 0 cleared)',
  sumAns.includes('20 songs') && sumAns.includes('18 registered at BMI') && sumAns.includes('1 registered at the MLC') && sumAns.includes('0 fully cleared'),
  sumAns);

ok('Zero console / page errors and zero failed requests', R.errors.length === 0 && R.failed.length === 0, { errors: R.errors, failed: R.failed });

R.state = await page.evaluate(() => window.__rights.getState());
await browser.close();

fs.writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
const passed = R.checks.filter(c => c.pass).length;
console.log(JSON.stringify({ url, passed, total: R.checks.length, perf: R.perf, errors: R.errors, failed: R.failed, checks: R.checks.map(c => ({ name: c.name, pass: c.pass })) }, null, 2));
if (passed !== R.checks.length) process.exit(1);
