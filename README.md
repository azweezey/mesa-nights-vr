## Rights Officer: Mesh2Motion rigged animated human (Dec 27 2026)

The Rights Officer in the Rights Office (stop `07 / 11 · Rights Office`) is now a genuine Mesh2Motion CC0 rigged human, driven by a three.js `AnimationMixer`. Other rooms and NPCs are unchanged until Josh confirms how it looks in the headset.

- **Asset:** `public/avatars/rights-officer-mesh2motion.glb` (297 KB, meshopt-compressed, 1 skinned mesh, 13,757 triangles, 66 joints, 1 material, one 499x500 palette texture).
- **Source (CC0 1.0):** [Mesh2Motion/mesh2motion-app](https://github.com/Mesh2Motion/mesh2motion-app) at commit `342da14`, files `static/assets/human/model.glb` (Mesh2Motion's base wooden artist-mannequin human), `static/assets/human/animations/idle-subtle.glb`, `static/assets/human/animations/idle-talking.glb`, and `static/assets/human/animations/greeting.glb`. The app repo's `LICENSE-CC0.MD` says "All 3d models, blend files, rigs, animations" are CC0 1.0; its code is MIT (`LICENSE-MIT.MD`). The sibling source repo [Mesh2Motion/mesh2motion-assets](https://github.com/Mesh2Motion/mesh2motion-assets) is CC0-1.0. The realistic-looking Mesh2Motion variations (Sintel, Sophia, Jay) come from `3d-models/CC-SA/` and were deliberately not used.
- **Build:** `node scripts/build-mesh2motion-avatar.mjs` merges the clips into the model as `idle` (2.54 s), `talking` (3.63 s) and `greeting` (4.92 s, bundled but not played yet), drops constant scale tracks, and meshopt-compresses without quantizing animation rotations.
- **Behavior:** normalized to 1.68 m, feet on the Rights Office floor, behind the desk facing the visitor. `idle` loops. When a quick-ask answer starts, it crossfades (0.35 s) to `talking`; when the answer finishes it blends back to `idle`. Mixer updates use dt clamped to 0.05 s.
- **Lazy load / dispose:** still loaded only when entering the Rights Office and disposed on leaving (geometries, materials, textures, skeleton bone texture, mixer cache).
- **Fallback:** if the Mesh2Motion file fails to load, the previous CC0 MPFB avatar (`rights-officer-mpfb.glb`) loads instead. The mannequin has no facial morph targets, so the old viseme lip-sync only applies to that fallback.
- **Performance:** Rights Office renders in 23 draw calls with the new officer (was about 21 with the MPFB avatar, which had 8 skinned meshes and ~84k triangles). Stop 4 stays at 103.
- **Test:** `node scripts/mesh2motion-test.mjs <url> proof/mesh2motion` (add `--fallback` to block the Mesh2Motion file and check the fallback).
- **Proof:** `proof/mesh2motion/`.
- **Next:** Josh checks the look, facing, and frame rate in the Quest 3 / Quest 2 headset. If he likes it, roll the same rig out to other label NPCs, and optionally play the bundled `greeting` wave on arrival.


## Visual upgrade (Dec 25 2026): studio lighting, surfaces and Sculta props

Same kind of pass as the car showroom, tuned for a warm luxury recording studio and label.

- **Reflections:** a procedural PMREM studio environment (warm amber softboxes and a cool desert-night rim) so metal, wood, glass and speakers pick up reflections.
- **Surfaces:** procedural honed-stone floors in the lobby and hall, dark walnut floors in the control room, green room and Rights Office, warm acoustic slat walls in the Rights Office, and dark ceilings with warm recessed light coves.
- **Contact shadows:** soft canvas-gradient shadow quads under desks, seating and prop bases. No real-time shadow maps.
- **Sculta props** (`props-src/*.sculta`, exported to `public/models/`): studio monitor on a stand, framed gold-record panel with wood-slat sides, illuminated walnut lamp pedestal, beveled walnut label console. All props in a room are baked into one mesh (vertex colour, roughness, metalness and glow), so a room adds about 1 draw call for props, plus 1 for its shadows and 1 for its coves.
- **Phone HUD:** the wordmark and mic button no longer overlap on narrow screens.
- Music Lab Wall tools are unchanged: off by default, lazy-loaded, disposed when switched off.
- Proof: `proof/upgrade-overview.png`, `proof/upgrade-studio.png`, `proof/upgrade-phone.png`, `proof/upgrade-room-mix.png`, `proof/upgrade-rights.png`.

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

## New (Dec 15 2026): working control room + vocal booth (phase 1 audio)
Plain Web Audio, no libraries, no server. Song: **Barbie Is a Bitch** (Josh's Suno stems, bundled into 6 channels).
Stems load only when you reach stop 4 or 5 (12.7 MB total, 6 × AAC 128 kbps stereo .m4a, 2:53).

**Stop 4 · control room (stem mixer panel, in front of the console)**
- **▶ PLAY / ❚❚ PAUSE**, **■ STOP** (back to 0:00), **⟲ RESTART**; the gold bar is a **scrub bar** (point, hold trigger, slide).
- One strip per stem (VOCALS, DRUMS, BASS, GUITAR, KEYS, OTHER) + MASTER: point at a **fader**, hold the trigger and move
  up/down; **M** = mute, **S** = solo (several solos stack). Live peak meters next to each fader.
- Hands: point and **pinch** works the same as the trigger (the Quest Browser turns a pinch into a select).

**Stop 5 · vocal booth (recorder panel, to the right of the mic)**
- Allow the mic first: on the 2D page tap **Allow mic for the vocal booth** (top right) before **Enter VR**, or tap
  **ALLOW MIC** on the panel. If you block it, the panel says so in red and tells you how to allow it.
- **● REC**: 4-beat count-in (clicks), then the instrumental plays (vocal stem muted) and your take records. Pull
  **■ STOP REC** to stop (it also stops at the end of the song).
- **▶ PLAY TAKE**: your take over the beat. **■ STOP** stops anything.
- **⤓ SAVE WAV**: downloads `mesa-nights_<song>_take<N>.wav` (16-bit mono, 48 kHz) to Downloads, ready for SongCraft
  (tag it "human vocal").
- **START −10s / +10s**: where in the song the take starts. **SYNC −10 / +10 ms**: shifts the take earlier/later if it
  sounds late (applies to playback and to the saved WAV). **ECHO CANCEL ON/OFF**: on keeps the beat out of the take when
  you're on the Quest speakers; turn it off with headphones for a cleaner vocal.
- Mic level and beat level meters.

**Swap the song (one line):** stems go in `public/audio/<slug>/` (`vocals.m4a` etc., names listed in
`src/audio/song.ts`), then change `export const CURRENT_SONG = 'barbie-is-a-bitch';` in `src/audio/song.ts`.
Show Me on the Floor is already there as the alternate (`'show-me-on-the-floor'`, 4 stems split on the box with
Demucs, MIT, 9.3 MB). Rebuild + deploy (see Build). Encode new stems with
`ffmpeg -i stem.wav -c:a aac -b:a 128k -movflags +faststart <id>.m4a`. Only Josh's own Mesa Nights tracks.
Masters (WAV) never go in the repo (`*.wav` and `private-audio/` are gitignored).

**Proof:** `node scripts/audio-test.mjs <url> proof/audio` (headless Chromium, fake mic, Quest-missing APIs deleted):
stems decode, PLAY via the real mouse ray, fader/mute/solo change the gains, scrub, every meter moves, count-in →
record → take length matches, play-back over the beat, WAV header valid, mic-denied message. Report + screenshots in
`proof/audio/`.

**Untested until Josh tries it in the headset:** whether the Quest 2 allows the mic *inside* an immersive-vr session
(the 2D "Allow mic" button is the safe path), mic quality, and round-trip latency (use SYNC if takes sound late),
and whether audio stays smooth at 72 fps on stop 4. Treat takes as scratch vocals. Keyboard (stretch goal) not built yet.

## New (Dec 15 2026): playable drum kit (stop 4)
Stand at the control-room spot and **snap-turn right twice (90°)**: the kit is beside the mixer, with its own recorder
panel above it. Standing-height kit: snare, closed/open hi-hat, 2 toms, crash, ride, plus a kick drum.

**Play it (controllers = sticks):** a stick sticks out of each controller (shown only at this stop). Swing it **down
through a drum or cymbal**: harder swings are louder. One swing gives one hit (70 ms retrigger guard), and each hit
buzzes that controller (haptics, if the browser supports it).
- **Kick:** **right grip**, or **click either thumbstick**.
- **Open hi-hat:** **hold the left grip** while hitting the hi-hat (like lifting the pedal). Let go and the next hit closes and chokes it.
- **KIT ▼ / ▲** on the panel moves the whole kit down/up 5 cm at a time to fit your height.
- Hand tracking isn't used for hitting (too laggy on Quest 2); the panel buttons still work with a pinch.
- 2D page / desktop (drag to look right): **Space** or **B** kick · **F**/**J** snare · **H** hi-hat · **G** open hat ·
  **T** tom 1 · **Y** tom 2 · **C** crash · **R** ride; clicking a pad also plays it.

**Record drums:** **● REC** gives a 4-beat count-in, then the song plays the way the mixer is set (mute the song's own
DRUMS stem on the mixer if you want only yours) and the kit's output is recorded, sample-locked to the beat (not the mic).
**■ STOP REC** to stop. **▶ PLAY TAKE** plays your take with the song. **⤓ SAVE WAV** downloads
`mesa-nights_<song>_drums_take<N>.wav` (16-bit, 48 kHz, stereo). **START −10s/+10s** chooses where in the song you start.
The take also shows up on the mixer as the **DRUM TAKE** strip (fader, mute, solo, meter) and plays along whenever the
song plays, so you can balance it. A new take replaces the old one.

**Sounds:** all synthesized in the browser (Web Audio oscillators, filtered noise, pitch envelopes, rendered once with
OfflineAudioContext when you reach the stop). No samples, so there are no third-party licenses. Each hit is one buffer
started immediately on the audio clock.

**Perf:** the kit is 4 merged meshes (shells, heads, cymbals, stands) + 1 instanced hit-glow + the panel (2) + 2 sticks.
Stop 4 measured 101 draw calls from the default view (was 97). **Update:** the kit is now a switch on the Music Lab wall, off by default and lazy-loaded (see below).

**Proof:** `node scripts/drums-test.mjs <url> proof/drums`: every key plays and the drum analyser moves, mouse clicks on
pads, scripted downward swings through the real hit test (right pad, velocity, retrigger guard, slow/upward swings
ignored), a fake XR controller with haptics + grip kick, record with REC clicked through the mouse ray, hits land in
the take within 40 ms of when they were played, DRUM TAKE strip plays, WAV header valid. Screenshots in `proof/drums/`.

**Untested until Josh plays it in the headset:** how the hit feel and stick length (38 cm) work, whether the kit height
and spacing suit him standing (use KIT ▼▲), haptic strength, and controller-to-sound latency on Quest 2.

## New (Dec 15 2026): the Music Lab wall (stop 4)

A wall of switches in the control room, inspired by the *ideas* in Chrome Music Lab (no Chrome Music Lab code copied; everything here is our own code). Every sound is synthesized live in Web Audio: no samples, no paid assets.

**Get there:** go to stop 4 (the control room), then snap-turn left twice (90°). On desktop: drag to look left.

**Switches** (point + trigger, or just poke a switch with a finger or a controller). A switch lights green when on. Each tool's code is a separate file that only downloads the first time you switch it on. Its meshes, textures and audio nodes are built when it goes on and freed when it goes off.

| Switch | What it does | Controls |
|---|---|---|
| SONG MAKER | 16-step grid, 8 notes of the song's pentatonic scale + kick and snare rows | tap cells; SOUND toggles marimba / synth; CLEAR |
| RHYTHM | 16-step drum machine using the drum kit's voices (kick, snare, hi-hat, open hat, tom, ride) | tap cells; BEAT 1 / BEAT 2 presets; CLEAR |
| CHORDS & ARPS | the 6 chords in the song's key (D minor for Barbie) | tap a chord; ARP UP / ARP UP-DOWN / STRUM; PROGRESSION cycles i–v–VI–iv one per bar; OCT −/+ |
| SPECTROGRAM | scrolling picture of the sound | MASTER OUT or MIC |
| DRUM KIT | the playable kit (to your right), same as before | sticks = controllers (see the drum section above) |
| GUITAR | greyed out: coming soon | — |
| DJ DECKS | a 2-deck DJ booth (see below) | see below |

**Wall buttons:** PLAY runs the lab tools on their own. If the song is playing (mixer PLAY), every tool locks to the song's tempo and beat grid (153.5 bpm for Barbie), including after a seek. **● REC** does a 4-beat count-in, plays the song from START and records the lab output. PLAY TAKE plays it back over the song. SAVE LAB WAV downloads `mesa-nights_<song>_lab_takeN.wav` (stereo, 48 kHz, 16-bit). STOP ALL stops everything. −10s / +10s moves the START point.

**Mixer:** a LAB strip (fader, M, S) carries all lab tools. It shows "off" (inactive) while no lab tool is on.

**Numbers (headless SwiftShader):**
- Default view at stop 4, everything off: 100 draw calls, 170 geometries, 45 textures.
- 2 tools on (song maker + rhythm): 102 calls, 174 geometries, 47 textures.
- Facing the wall: 54 calls idle, 58 with 2 tools on.
- Each tool switched on and then off returns renderer.info.memory to its baseline. For example, song maker goes 170/45 → 172/46 → 170/45, and the drum kit goes 195/50 → 202/51 → 195/50. See `proof/lab/report.json`.

**Proof:** `node scripts/lab-test.mjs <url> proof/lab` covers 18 checks. Screenshots: `proof/lab/lab-wall-idle.png`, `lab-songmaker-rhythm.png`, `lab-chords.png`, `lab-spectrogram.png`, `lab-recording.png`.

**Next:** headset feedback on panel height and poke feel, then guitar.

## What's at each stop
1. **The entrance** · gold wire-lattice passage under the MESA NIGHTS wordmark; the front doors swing open after a moment.
2. **Reception** · gold neon rings, the desk with a receptionist, MESA NIGHTS on the floor, the wall of framed records.
3. **The hall** · records and Mesa Nights cover art along the hall.
4. **The control room** · the working stem mixer and the **Music Lab wall** (turn left): switches for song maker, rhythm, chords & arps, spectrogram and the drum kit, plus the hero console (61-key keyboard, faders, knobs, LED meter bridge, DAW screens, nearfields).
5. **The vocal booth** · the recorder panel, felt tiles, the nickel condenser in its spider mount, pop filter, headphones.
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
- Audio: only stops 4 and 5 (see above). Photoreal Joshua/Bree keyframes from the video version are not used.

## Numbers (headless Chromium, SwiftShader, desktop camera at each stop, per eye)
Live-site run, Dec 15 2026 (`proof/live/verify.json`, screenshots in `proof/live/`):

| stop | draw calls | triangles |
|---|---|---|
| 1 entrance (doors open) | 58 | 83k |
| 2 reception | 78 | 121k |
| 3 hall | 34 | 39k |
| 4 control room | 100 (default view, everything off: mixer + wall); 102 with 2 tools on. Facing the wall: 54 idle, 58 with 2 tools | 68k |
| 5 vocal booth | 70 (68 + recorder panel 2) | 140k |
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
People: Quaternius (CC0). Rights Officer: Mesh2Motion (CC0). Fonts: Cinzel, Playfair Display, Outfit (SIL OFL). Original scene: Effects Lab.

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

## Stop 6 — Rights Office (Read-Only Clearance Gate)
- **How to reach it:** Open [https://azweezey.github.io/mesa-nights-vr/](https://azweezey.github.io/mesa-nights-vr/), tap **Enter VR** (or use desktop arrows), and advance to **Stop 6 (`06 / 10 · Rights Office`)**.
- **Rights Wall Board:** Displays Mesa Nights' public-safe clearance status for the **20 songs** in Josh's registered catalog workbook (`Registered Songs`), cross-referenced with `Release_Plan.xlsx` for release labels — Track, Splits/License, BMI, MLC, Content ID (DistroKid), and glowing **CLEARED** (green) / **NOT CLEARED** (amber) lights. Supports `ALL`, `CLEARED`, and `GAPS ONLY` filters plus `PREV` / `NEXT` pagination.
- **Track Inspector:** Click, trigger, or poke any track row to inspect its full clearance checklist, flagged gaps, and whether Sync Pitch is allowed to pitch it.
- **Rights Officer NPC:** Lazy-loaded CC0 rigged human avatar (`rights-officer-mpfb.glb`, 67-bone Mixamo rig, 66 ARKit + Oculus viseme morph targets, natural blinking, breathing, and relaxed desk pose) behind the desk with 4 quick-ask buttons (`FLAG GAPS`, `CLEARED FOR SYNC?`, `SPLITS RULE`, `SUMMARY`) that answer dynamically from the catalog with speech synthesis, viseme jaw lip-sync, and a floating 3D speech bubble.
- **Hard Gate:** `GATE: Only Josh changes splits or licenses` — strictly read-only in VR, and zero PII/account IDs are committed to this public repo.
- **Code hook for Step 2 (Sync Pitch):** `src/rights/catalog.ts` exports `getClearedTracks()` for the upcoming Sync Pitch room.
- **Catalog snapshot (Dec 17, 2026):** 20 songs · **0 cleared** · **20 with gaps**. BMI: 18 registered, 1 pending approval (2AM In Your Passenger Seat), 1 missing (2AM Christmas). MLC: 1 registered (Mesa Nights), 19 pending. Splits: 5 open notes (3 BMI publisher fixes requested, 2 co-writer credit mismatches on Bring Me Home for December). Content ID: neither workbook records a per-track status, so every song shows **Pending (not confirmed)** and none can be CLEARED until Josh confirms Content ID. Unreleased songs from the release plan are not listed, since they have no rights registrations yet.
- **Privacy:** only title, release label, and status fields are committed. No legal names, IPI/CAE, BMI account/work numbers, ISWC, MLC codes, ISRC/UPC, emails, account IDs, or cost figures.
- **Rights Officer Human Avatar (CC0):** `public/avatars/rights-officer-mpfb.glb` — adapted from `mpfb.glb` in [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead) (created with Blender and the MPFB/MakeHuman extension, licensed under [CC0 1.0 Public Domain](https://creativecommons.org/public-domain/cc0/)), Quest-optimized with <=1024px textures and `meshopt` compression (3.5 MiB), lazy-loaded only at Stop 6 and disposed on exit.

## Stop 6 · Room Mix (Dec 18 2026): walk inside the song (3D spatial stem mixer)
Placed right after the Control Room (Stop 4) and Vocal Booth (Stop 5), shifting the Rights Office to Stop 7.
Reuses the shared decoded Mesa Nights stems (**Barbie Is a Bitch**, 6 AAC stems) and shared `AudioContext` via real Web Audio HRTF `PannerNode`s (`inverse` distance model, `refDistance = 1.2`, `maxDistance = 14`, `rolloffFactor = 1.8`) with per-frame `AudioListener` sync to the active Three.js / WebXR camera. When you leave Stop 6, spatial routing is bypassed so Stop 4's stereo mixer, drum kit, lab wall, and Stop 5's vocal booth stay 100% unchanged.

- **Walk / teleport inside the song:** 6 color-coded, audio-reactive stem orbs (`VOCALS`, `DRUMS`, `BASS`, `GUITAR`, `KEYS`, `OTHER`) hover in a 2.4 m circle over a radial-grid listening floor. Walk in Quest roomscale, use thumbstick/trigger floor teleport, click any floor spot on desktop, or walk with `WASD`.
- **Grab & move orbs:** point and hold trigger (or pinch/drag with hands, or mouse-drag on desktop) on any orb to sculpt your own 3D stage layout; its `PannerNode` tracks it live.
- **Control podium (waist height at front edge):** `PLAY / PAUSE`, `STOP`, `3D SPATIAL / FLAT STEREO` A/B toggle, `RESET LAYOUT`, live closest-stem readout, and 6 stem pills with `MUTE` / `SOLO` toggles (or poke an orb directly in VR).
- **Quest 2 budget:** ~21 draw calls at Stop 6 (target < 60), Stop 4 unchanged at 100 draw calls, Rights Office (Stop 7) untouched.

## New (Dec 19 2026): DJ DECKS (Music Lab wall, stop 4)

Flip the **DJ DECKS** switch on the Music Lab wall (stop 4, turn left). It is off by default. A waist-high DJ booth appears
on the open floor on the left side of the control room, clear of the mixing console, the wall and the drum kit.
Its code is its own chunk and the turntable model loads only when you switch it on. Switching it off, or leaving stop 4,
stops both decks, disconnects the audio and frees every mesh, material and panel.

- **Deck A (left):** *Barbie Is a Bitch*. **Deck B (right):** *Show Me on the Floor*. Both are Josh's own Mesa Nights tracks,
  each deck summing that song's bundled stems. The turntables are the Bob-built `models/dj-turntable.glb`, merged down to
  5 draw calls per deck (spinning record, body, pitch knob, grip, LED). Both decks share materials.
- **Each deck:** **▶ PLAY / ❚❚ PAUSE** and **CUE** on the panel on the front of the booth, or the mixer's **▶ A / ▶ B**.
  The physical **start/stop button** on the deck also toggles play (point + trigger, or poke it).
  **CUE** while paused sets the cue point. While playing, it jumps back to the cue point and pauses.
  **PITCH** slider: −8 % to +8 %. You can also grab and drag the physical pitch knob on the deck.
  The record, label and platter spin while the deck plays, at the current speed.
- **Scratch / nudge:** grab the vinyl (point + hold trigger, pinch, or mouse drag) and move around it. Moving it forward
  speeds the track up, moving it back scrubs backwards. Let go and the deck carries on as before.
- **Centre mixer:** **CROSSFADER** A ↔ B (equal-power), **VOL A / VOL B** faders, **BASS KILL** (high-pass) and
  **FILTER** (low-pass) per deck. The readout shows each deck's track, bpm at the current pitch, pitch %, time and play state,
  plus the crossfader position.
- **Record a mix:** the DJ output goes to the mixer's **LAB** strip, so the wall's **● REC** / **⤓ SAVE LAB WAV** records it.
- **Proof:** `node scripts/dj-test.mjs <url> proof/dj`. Screenshots: `proof/dj/dj-decks-overview.png`, `dj-decks-closeup.png`.

**Credit:** turntable model made with [Bob](https://github.com/Bndrwe/bob) (MIT), a scriptable 3D modelling tool.
