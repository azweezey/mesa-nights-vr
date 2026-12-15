# Mesa Nights · label walk-through (VR)

A WebXR (immersive-vr) version of Effects Lab's Mesa Nights label walk-through, built for Josh's **Meta Quest 2**.
You stand at each stop of the original route and teleport between them: front doors → reception → hall of records →
control room → vocal booth → marketing room → the stage (it builds itself in front of you) → showtime → backstage lounge.

**Live:** https://azweezey.github.io/mesa-nights-vr/  (type it into the Quest Browser, tap **Enter VR**)

![QR code for the live URL](qr.png)

Repo: https://github.com/azweezey/mesa-nights-vr (GitHub Pages from `main` / `docs/`). Free hosting, nothing paid.

## Controls
| | controllers | hands (optional) |
|---|---|---|
| next / previous stop | point at the gold **NEXT STOP / PREVIOUS** buttons (in front of you, chest height) and pull the **trigger**, or press **A/X** (next), **B/Y** (previous) | point and **pinch** on the buttons |
| teleport nearby | push the **thumbstick forward**, aim the gold arc, release. Or point at the floor and hold/release the **trigger** | point at the floor, pinch and release |
| turn | thumbstick **left / right** = 45° snap turn | turn your body |

Comfort: no smooth locomotion and no camera motion you don't trigger. Every teleport is a short fade to black.
Each stop shows a title card (Cinzel eyebrow, Playfair Display italic headline, Outfit body) with copy from mesanights.vip.

Desktop / no headset: a 3D preview. Drag to look; ◀ ▶ or arrow keys change stops. The **Enter VR** button is three.js's
VRButton: `requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'layers', 'hand-tracking'] })`.

## What's at each stop
1. **The entrance** · gold wire-lattice passage under the MESA NIGHTS wordmark; the front doors swing open after a moment.
2. **Reception** · gold neon rings, the desk with a receptionist, MESA NIGHTS on the floor, the wall of framed records.
3. **The hall** · records and Mesa Nights cover art along the hall.
4. **The control room** · the hero console (61-key keyboard, faders, knobs, LED meter bridge, DAW screens, nearfields).
5. **The vocal booth** · felt tiles, the nickel condenser in its spider mount, pop filter, headphones.
6. **Marketing** · the screens with the single and the holiday album; the back wall slides open onto the venue.
7. **The stage** · from an aisle in the seats: work lights, truss, line arrays and gear pop in, the arches light row by row, the crowd fills (about 14 s).
8. **Showtime** · stage lit, crowd in, from a lower aisle.
9. **Backstage** · the lounge where the duo (Quaternius CC0 figures) sits with the album; the card lists where to stream it.

## What was cut or simplified vs. the original (and why)
- **Scroll camera + GSAP gone.** Replaced by standing spots and teleport (comfort, and VR owns the camera).
- **post.ts gone entirely:** no EffectComposer, N8AO, bloom, depth of field, grain or vignette (Quest 2 can't afford full-screen passes at 72 fps).
- **God-ray / beam cones and haze planes removed** (big additive transparent cones are fill-rate killers).
- **Lighting:** the original's 6 point lights + 2 shadowed spot lights + 3 HDRI environments → one hemisphere light + one directional light per stop, retinted from each room's original light colors. No shadows, no HDRIs.
- **Materials:** every PBR material becomes MeshLambert with only its color map (normal / roughness maps not shipped). Metals read flatter than the original.
- **Draw calls:** each room's static meshes are merged per material at load (BufferGeometryUtils.mergeGeometries), including inside animated groups (`src/optimize.ts`); repeats were already InstancedMesh. Only the rooms you can see from the current stop are drawn.
- **Polycount:** Poly Haven GLBs simplified with meshoptimizer and textures cut to 512 px (`scripts/simplify-models.sh`, originals in `models-src/`): potted plant 70k → 8k tris, flood lights 64k → 10k. Booth felt tiles are flat boxes instead of rounded (300 → 12 tris × 504). Crowd cut from 720 to 100 figures.
- **Stage orbit** → the stage builds itself in place while you stand in the seats.
- **Album links** can't be clicked inside VR (that would exit the session); they're listed on the last card.
- No audio in v1. Photoreal Joshua/Bree keyframes from the video version are not used.

## Numbers (headless Chromium, SwiftShader, desktop camera at each stop, per eye)
Live-site run, Dec 15 2026 (`proof/live/verify.json`, screenshots in `proof/live/`):

| stop | draw calls | triangles |
|---|---|---|
| 1 entrance (doors open) | 58 | 83k |
| 2 reception | 78 | 121k |
| 3 hall | 34 | 39k |
| 4 control room | 95 | 68k |
| 5 vocal booth | 68 | 140k |
| 6 marketing (wall open) | 104 | 187k |
| 7 stage (built) | 61 | 357k |
| 8 showtime | 61 | 419k |
| 9 backstage | 36 | 35k |

Plus 700 star points everywhere. Bundle: one 796 KB JS file (214 KB gzipped, three.js included); whole site 5.5 MB
(models 2.3 MB, textures 2.0 MB, fonts 0.3 MB).
In the headset three.js renders each eye separately, so the GPU sees roughly 2× the calls.

## Build / verify
```
npm install
npm run build            # tsc + vite build → dist/ (base /mesa-nights-vr/)
rm -rf docs && cp -r dist docs && touch docs/.nojekyll   # what GitHub Pages serves
npm run preview          # http://127.0.0.1:4330/mesa-nights-vr/
node scripts/verify.mjs <url> proof   # console/page errors, per-stop draw calls, screenshots, stubbed XR session request
```
Source of the rooms: copied from /workspace/effects-lab/sites/mesa-nights-label (commit 4c3c4c4), adapted here; the original is untouched.

## Credits
Copy and cover art: mesanights.vip (Mesa Nights Productions). 3D textures, lighting and furniture: Poly Haven (CC0).
People: Quaternius (CC0). Fonts: Cinzel, Playfair Display, Outfit (SIL OFL). Original scene: Effects Lab.

## Status / what's next
- Only checked in a headless browser so far. **Not yet tried in the headset**: comfort, readability of the cards, frame rate, controller and hand input are unverified until Josh tries it.
- Next: tune card size / button height from Josh's feedback; per-stop lighting polish; optional ambient audio from Josh's own Mesa Nights tracks; a "tap to open in Spotify" exit at the last stop.

## Loading on the headset (Dec 15 2026 fix)
Josh's first try on the Quest 2 sat on the plain "Loading…" text, so the app script never got to its first loader update.
What changed:
- **On-screen boot guard** (inline classic script in index.html, runs before the app): any script error, failed file or unhandled promise rejection is written into the loader with message, stack, file:line, last step, browser UA and WebGL info. If nothing finishes in 15 s, the loader says whether the app script ever started.
- **Build target** lowered to es2020 / chrome100 (was es2022). Module preload polyfill off.
- **No img.decode()**: cover images load with onload/onerror and a 15 s timeout. Font loading is capped at 5 s and never blocks.
- **Lazy rooms**: only the rooms needed for stop 1 build before the scene appears (with a % loader); the rest build one at a time in the background. Changing stops waits behind the fade if that stop isn't built yet.
- WebGL context loss shows a message instead of freezing.
- Time to interactive, 6x CPU throttle + Quest UA (headless, scripts/quest-timing.mjs): 10.0 s before → 3.2–5.2 s after. All rooms done at 12–19 s.
- scripts/guard-test.mjs proves the guard: a blocked app script and a broken one both show readable errors.
