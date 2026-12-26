// Headless check for Stop 6 (Room Mix: 3D spatial HRTF stem orbs, AudioListener sync,
// closest-stem readout, orb grab/move + reset layout, mute/solo, spatial/flat A/B, and Quest 2 draw-call budget).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:4330/mesa-nights-vr/';
const out = process.argv[3] || 'proof/room-mix';
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', 
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();

const R = { url, errors: [], failed: [], checks: [], perf: {} };
const ok = (name, pass, detail) => {
  R.checks.push({ name, pass: !!pass, detail });
  if (!pass) console.error('FAIL:', name, JSON.stringify(detail));
};
page.on('console', m => { if (m.type() === 'error') R.errors.push(m.text()); });
page.on('pageerror', e => R.errors.push('pageerror: ' + e.message));
page.on('requestfailed', req => R.failed.push(req.url() + ' · ' + (req.failure()?.errorText || '')));

async function clickPodium(id) {
  const pt = await page.evaluate(id => {
    const w = window.__roommix.ctlWorld(id);
    window.__vr.face(w);
    return window.__vr.toScreen(w);
  }, id);
  if (!pt.onScreen) throw new Error('podium ctl offscreen: ' + id);
  await page.mouse.click(pt.x, pt.y);
  await sleep(180);
}

try {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => document.body.classList.contains('ready') && window.__vr && window.__roommix, null, { timeout: 60000 });
  await sleep(400);

  // 1. Verify stop ordering: Control Room (3) -> Vocal Booth (4) -> Room Mix (5 / Stop 6) -> Rights Office (6 / Stop 7)
  const order = await page.evaluate(() => ({
    stops: window.__vr.stops,
    studio: window.__vr.stops.indexOf('studio'),
    booth: window.__vr.stops.indexOf('booth'),
    roomMix: window.__vr.stops.indexOf('room-mix'),
    rights: window.__vr.stops.indexOf('rights'),
  }));
  ok('Stop ordering puts Room Mix right after Vocal Booth and before Rights Office',
    order.studio === 3 && order.booth === 4 && order.roomMix === 5 && order.rights === 6,
    order);

  // 2. Check Stop 4 before entering Room Mix: spatial bypassed, draw calls <= 150
  const stop4Before = await page.evaluate(async () => {
    const s = await window.__vr.still(3);
    return { s, spatial: window.__audio.engine.spatial, rmActive: window.__roommix.getState().active };
  });
  R.perf.stop4Before = stop4Before.s;
  ok('Stop 4 (Control Room) keeps Room Mix inactive, spatial off, draw calls <= 150',
    !stop4Before.spatial && !stop4Before.rmActive && stop4Before.s.calls <= 150,
    stop4Before);

  // 3. Jump to Stop 6 (Room Mix), resume animation loop, wait for stems to load
  const stop6 = await page.evaluate(async () => {
    const idx = window.__vr.stops.indexOf('room-mix');
    const s = await window.__vr.still(idx);
    window.__vr.resume();
    return { idx, s, state: window.__roommix.getState() };
  });
  R.perf.roomMix = stop6.s;
  ok('Stop 6 (Room Mix) loads active with < 60 draw calls (Quest 2 budget)',
    stop6.state.active && stop6.s.calls < 60,
    { calls: stop6.s.calls, triangles: stop6.s.triangles });

  await page.waitForFunction(() => window.__audio.engine.loadState === 'ready', null, { timeout: 60000 });
  await sleep(250);

  // 4. Start playback via real mouse ray on podium PLAY button, then seek to 35s (full chorus)
  await clickPodium('rm-play');
  await page.evaluate(() => window.__audio.engine.seek(35));
  await sleep(700);

  // Capture overview screenshot looking at the front stem orbs + radial floor + podium
  await page.evaluate(() => {
    window.__vr.moveTo(80, 0, -58.4);
    window.__vr.look(0, -10);
  });
  await sleep(300);
  await page.screenshot({ path: out + '/room-mix-overview.png' });

  // Return to center sweet spot for spatial checks
  await page.evaluate(() => {
    window.__vr.moveTo(80, 0, -60.0);
    window.__vr.look(0, -8);
  });
  await sleep(400);

  const playState = await page.evaluate(() => window.__roommix.getState());
  const all6Ids = ['vocals', 'drums', 'bass', 'guitar', 'keys', 'other'];
  const pulsingCount = playState.orbs.filter(o => o.level > 0.001 && o.coreScale > 1.0 && o.haloScale > 1.0).length;
  const pannersMatch = playState.orbs.every(o =>
    o.pannerConnected &&
    (o.pannerModel === 'HRTF' || o.pannerModel === 'equalpower') &&
    Math.hypot(o.pos[0] - o.pannerPos[0], o.pos[1] - o.pannerPos[1], o.pos[2] - o.pannerPos[2]) < 0.01
  );
  ok('All 6 stem orbs render, pulse to live audio, and match HRTF PannerNode positions',
    playState.playing &&
    playState.spatial &&
    playState.orbs.length === 6 &&
    all6Ids.every((id, i) => playState.orbs[i].id === id) &&
    pulsingCount >= 4 &&
    pannersMatch,
    { playing: playState.playing, pulsingCount, pannersMatch, levels: playState.orbs.map(o => [o.id, o.level, o.coreScale]) });

  // 5. Move right next to VOCALS orb and check AudioListener sync + closest-stem readout + relative attenuation
  const beforeListener = playState.listener.pos;
  await page.evaluate(() => {
    window.__vr.moveTo(80.45, 0, -61.35);
    window.__vr.face({ x: 80.0, y: 1.38, z: -62.4 });
  });
  await sleep(350);
  await page.screenshot({ path: out + '/room-mix-close.png' });

  const nearVocals = await page.evaluate(() => window.__roommix.getState());
  const vOrb = nearVocals.orbs.find(o => o.id === 'vocals');
  const gOrb = nearVocals.orbs.find(o => o.id === 'guitar');
  const listenerMoved = Math.hypot(
    nearVocals.listener.pos[0] - beforeListener[0],
    nearVocals.listener.pos[2] - beforeListener[2],
  ) > 1.3 && Math.abs(nearVocals.listener.pos[2] - (-61.35)) < 0.05;
  ok('AudioListener tracks camera movement next to VOCALS and updates closest-stem + attenuation',
    listenerMoved &&
    nearVocals.closest.id === 'vocals' &&
    vOrb.distance < 1.3 &&
    gOrb.distance > 3.5 &&
    vOrb.attenuation > gOrb.attenuation * 2,
    { beforeListener, afterListener: nearVocals.listener.pos, closest: nearVocals.closest, vocals: { d: vOrb.distance, att: vOrb.attenuation }, guitar: { d: gOrb.distance, att: gOrb.attenuation } });

  // 6. Test desktop WASD walking moves the rig & AudioListener
  const preWasdZ = nearVocals.listener.pos[2];
  await page.keyboard.down('KeyS');
  await sleep(450);
  await page.keyboard.up('KeyS');
  await sleep(150);
  const postWasd = await page.evaluate(() => window.__roommix.getState());
  ok('Desktop WASD walking moves listener across the listening floor',
    postWasd.listener.pos[2] > preWasdZ + 0.4,
    { preWasdZ, postWasdZ: postWasd.listener.pos[2] });

  // Return to center sweet spot facing podium for orb drag + podium tests
  await page.evaluate(() => {
    window.__vr.moveTo(80.0, 0, -60.0);
    window.__vr.look(0, -10);
  });
  await sleep(250);

  // 7. Grab & move VOCALS orb, verify PannerNode tracks it, then RESET LAYOUT via podium click
  await page.evaluate(() => {
    window.__roommix.setOrbPosition(0, 82.8, 1.65, -62.9);
  });
  await sleep(150);
  const movedState = await page.evaluate(() => window.__roommix.getState());
  const mv = movedState.orbs[0];
  ok('Moving VOCALS orb updates its 3D coordinates and PannerNode position',
    Math.abs(mv.pos[0] - 82.8) < 0.02 &&
    Math.abs(mv.pos[1] - 1.65) < 0.02 &&
    Math.abs(mv.pos[2] - (-62.9)) < 0.02 &&
    Math.hypot(mv.pos[0] - mv.pannerPos[0], mv.pos[1] - mv.pannerPos[1], mv.pos[2] - mv.pannerPos[2]) < 0.01,
    { pos: mv.pos, pannerPos: mv.pannerPos });

  await clickPodium('rm-reset');
  const resetState = await page.evaluate(() => window.__roommix.getState());
  const rv = resetState.orbs[0];
  ok('RESET LAYOUT restores orb and PannerNode back to home circle',
    Math.hypot(rv.pos[0] - rv.home[0], rv.pos[1] - rv.home[1], rv.pos[2] - rv.home[2]) < 0.01 &&
    Math.hypot(rv.pannerPos[0] - rv.home[0], rv.pannerPos[1] - rv.home[1], rv.pannerPos[2] - rv.home[2]) < 0.01,
    { pos: rv.pos, home: rv.home, pannerPos: rv.pannerPos });

  // 8. Toggle MUTE on selected stem via podium click
  await clickPodium('rm-stem-vocals');
  await clickPodium('rm-mute');
  await sleep(120);
  const mutedState = await page.evaluate(() => ({
    mute: window.__roommix.getState().orbs[0].mute,
    gain: +window.__audio.engine.strips[0].gain.gain.value.toFixed(4),
  }));
  await clickPodium('rm-mute');
  await sleep(120);
  const unmutedState = await page.evaluate(() => ({
    mute: window.__roommix.getState().orbs[0].mute,
    gain: +window.__audio.engine.strips[0].gain.gain.value.toFixed(4),
  }));
  ok('MUTE toggle mutes and unmutes the selected stem orb cleanly',
    mutedState.mute === true && mutedState.gain < 0.05 && unmutedState.mute === false && unmutedState.gain > 0.4,
    { mutedState, unmutedState });

  // 9. Toggle SPATIAL / FLAT A/B button via podium click
  await clickPodium('rm-spatial');
  const flatState = await page.evaluate(() => window.__roommix.getState());
  await clickPodium('rm-spatial');
  const spatialAgain = await page.evaluate(() => window.__roommix.getState());
  ok('SPATIAL / FLAT A/B button toggles HRTF panners off and back on cleanly',
    flatState.spatial === false &&
    flatState.orbs.every(o => !o.pannerConnected) &&
    spatialAgain.spatial === true &&
    spatialAgain.orbs.every(o => o.pannerConnected),
    { flat: flatState.spatial, spatialAgain: spatialAgain.spatial });

  // 10. Stop playback, leave to Stop 4, verify spatial bypassed and Stop 4 unchanged
  await clickPodium('rm-stop');
  const stop4After = await page.evaluate(async () => {
    const s = await window.__vr.still(3);
    return { s, spatial: window.__audio.engine.spatial, playing: window.__audio.engine.playing, rmActive: window.__roommix.getState().active };
  });
  R.perf.stop4After = stop4After.s;
  ok('Leaving Room Mix for Stop 4 bypasses spatial routing and keeps draw calls <= 150',
    !stop4After.spatial && !stop4After.playing && !stop4After.rmActive && stop4After.s.calls <= 150,
    stop4After);

  ok('Zero console/page errors and zero failed network requests',
    R.errors.length === 0 && R.failed.length === 0,
    { errors: R.errors, failed: R.failed });
} finally {
  writeFileSync(out + '/report.json', JSON.stringify(R, null, 2));
  await browser.close();
}

const passed = R.checks.filter(c => c.pass).length;
console.log(`room-mix-test: ${passed}/${R.checks.length} passed | calls(room-mix)=${R.perf.roomMix?.calls} calls(stop4)=${R.perf.stop4After?.calls} | errors=${R.errors.length} failed=${R.failed.length}`);
if (passed !== R.checks.length) process.exit(1);
