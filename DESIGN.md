---
version: alpha
status: grounded in mesanights.vip (live, read-only)
name: Mesa Nights Productions
description: Design system for Mesa Nights Productions, an independent music and film label from Mesa, Arizona. Deep night-blue backgrounds, warm cream type, and a single gold accent. Editorial serif headlines in italic Playfair Display, Cinzel for the engraved wordmark and eyebrows, Outfit for body and UI. Square-cornered buttons, thin gold hairlines, and cover art that glows like desert string lights at night.

colors:
  night: "#050814"
  panel: "#0a1020"
  footer: "#070b16"
  cream: "#f5f0e8"
  cream-warm: "#e1d4bd"
  stone: "#a8a29a"
  lyric: "#c6bbb0"
  intro: "#bbb6af"
  gold: "#f5c56b"
  gold-deep: "#e8a848"
  gold-hover: "#ffdb98"
  gold-outline: "#b49b6b"
  gold-line: "#b18a49"
  on-gold: "#17100a"
  line: "rgba(245,240,232,.15)"
  cover-from: "#142126"
  cover-to: "#0b101c"
  ember: "#39281d"
  artist-warm: "#705132"
  artist-cool: "#426356"
  licensing-red: "#5e2a24"

typography:
  wordmark:
    fontFamily: "Cinzel, 'Times New Roman', serif"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 1.4px
    textTransform: uppercase
  eyebrow:
    fontFamily: "Cinzel, 'Times New Roman', serif"
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 1.8px
    textTransform: uppercase
  display-xl:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontStyle: italic
    fontSize: "clamp(44px, 5.5vw, 76px)"
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: -1.5px
  display-lg:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontStyle: italic
    fontSize: "clamp(40px, 4.1vw, 62px)"
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -1.8px
  heading-lg:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontStyle: italic
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: 0
  heading-md:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontStyle: italic
    fontSize: 25px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0
  section-title:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 30px
    fontWeight: 400
    lineHeight: 1.15
    letterSpacing: 0
  body-lg:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0
  body-md:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0
  body-sm:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0
  caption:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0
  micro-caps:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 10px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: 1.6px
    textTransform: uppercase
  button:
    fontFamily: "Outfit, system-ui, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1
    letterSpacing: 0
  lyric:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontStyle: italic
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0

rounded:
  none: 0px
  circle: 50%

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 76px

components:
  button-gold:
    backgroundColor: "linear-gradient(110deg, {colors.gold}, {colors.gold-deep})"
    textColor: "{colors.on-gold}"
    border: "1px solid {colors.gold}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: 12px 22px
    minHeight: 48px
  button-gold-hover:
    backgroundColor: "{colors.gold-hover}"
    textColor: "{colors.on-gold}"
  button-outline:
    backgroundColor: transparent
    textColor: "{colors.gold}"
    border: "1px solid {colors.gold-outline}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: 12px 22px
    minHeight: 48px
  header:
    backgroundColor: "rgba(5,8,20,.96)"
    textColor: "{colors.cream}"
    border: "0 0 1px 0 solid {colors.line}"
    minHeight: 100px
  hero:
    backgroundColor: "radial-gradient(ellipse at 27% 50%, #39281d70, transparent 58%), linear-gradient(135deg, {colors.panel}, {colors.night})"
  cover-art:
    border: "1px solid #f5c56b33"
    rounded: "{rounded.none}"
    shadow: "0 20px 70px #0008"
  type-cover:
    backgroundColor: "linear-gradient(145deg, {colors.cover-from}, {colors.cover-to})"
    border: "1px solid #f5c56b27"
    textColor: "{colors.cream-warm}"
  release-card:
    backgroundColor: transparent
  badge-out-now:
    backgroundColor: "#b18a490a"
    textColor: "{colors.gold}"
    border: "1px solid #b18a4955"
    typography: "{typography.micro-caps}"
    padding: 7px 11px
  artist-card:
    backgroundColor: "radial-gradient(ellipse at 100% 100%, #70513236, transparent 65%), {colors.panel}"
    borderTop: "1px solid #b18a4966"
    padding: 40px
  play-button:
    backgroundColor: transparent
    textColor: "{colors.gold}"
    border: "1px solid #f5c56b66"
    rounded: "{rounded.circle}"
    size: 48px
---

# Mesa Nights Productions — DESIGN.md

> **Status:** grounded. All colors, fonts, and component rules were read from the live mesanights.vip \`styles.css\` and \`assets/fonts.css\` on Dec 10, 2026, plus a headless screenshot. Read-only: nothing here changes the live site.
> **Mood reference:** runwayml DESIGN.md (awesome-design-md, MIT) for the idea of a dark, cinematic, image-first page with an invisible interface. Mesa Nights keeps its own gold, cream, and serif identity; none of Runway's palette or type is reused.

## 1. Brand snapshot

- **What it is:** "Music from Mesa, Arizona." Mesa Nights Productions releases music (and film work) and licenses tracks for videos and brands.
- **Artists:** Mesa Nights is Joshua and Bree, a singing duo from Mesa, Arizona. Bree Maker is a solo artist. (Live site: "Two names. One desert home.")
- **Out now:** the single "Bring Me Home for December" (Friday, December 4, 2026) and the holiday album "Bring Me Home for December (Holiday Album)" (Monday, December 7, 2026), on Spotify, Apple Music, YouTube Music, Deezer, and more.
- **How it's made:** Josh writes the songs with AI help and Suno produces the tracks and vocals. Press copy saying the songs were "written and curated by Joshua Laliberte" is accurate. Don't write copy that claims live-instrument recording unless Josh supplies it.
- **Voice:** warm, romantic, late-night desert. Short, lyrical lines. Uses arrows (↗) on outbound links. Examples from the site: "Don't send a gift, just bring me home for December." · "Listen. Stay close." · "Find music for your next story."
- **Logo:** a typographic wordmark only: "MESA NIGHTS PRODUCTIONS" in Cinzel with wide tracking, and "MESA, ARIZONA" beneath in small Outfit caps in stone.

## 2. Sources (what came from where)

| Token / rule | Source |
|---|---|
| \`--night #050814\`, \`--panel #0a1020\`, \`--cream #f5f0e8\`, \`--stone #a8a29a\`, \`--gold #f5c56b\`, \`--line rgba(245,240,232,.15)\` | live \`:root\` |
| Gold button gradient \`#f5c56b → #e8a848\`, text \`#17100a\`, hover \`#ffdb98\`; outline button border \`#b49b6b\` | live \`.button.gold\`, \`.button.outline\` |
| Fonts: Cinzel (wordmark, eyebrows), Playfair Display italic (titles, lyrics), Outfit (body, UI, nav) | live \`assets/fonts.css\` (self-hosted Google Fonts, all OFL) |
| Square buttons (no border-radius anywhere except the round play button) | live CSS |
| Hero glow, cover art tilted -2°, gold hairline frames, "OUT NOW" badge | live CSS + screenshot |
| Sticky blurred header \`rgba(5,8,20,.96)\`, footer \`#070b16\` | live CSS |

Nothing in the palette was invented.

## 3. Visual theme

A night in the desert lit by warm string lights. The page is almost black-blue. Type is warm cream. Gold is used like lamplight: buttons, eyebrows, links, thin frames. Cover art is the star: square, slightly tilted, with a soft warm glow behind it and a thin gold border. Headlines are italic Playfair Display, which feels like a song title on a record sleeve. The interface stays quiet: no shadows on UI, no bright color blocks except the gold primary button.

**Key characteristics**
- Dark, warm, cinematic. Night blue + cream + gold only.
- Italic serif titles; engraved Cinzel labels; clean Outfit body.
- Square corners everywhere (except circular play controls).
- Gold hairlines and inset frames on art.
- Cover art and video carry the imagery.

## 4. Colors

### Surfaces
- **Night** (\`{colors.night}\` — \`#050814\`): page background.
- **Panel** (\`{colors.panel}\` — \`#0a1020\`): cards, panels, hero base.
- **Footer** (\`{colors.footer}\` — \`#070b16\`): footer.
- **Line** (\`{colors.line}\`): cream at 15%, for dividers and panel borders.

### Text
- **Cream** (\`{colors.cream}\` — \`#f5f0e8\`): primary text and headings.
- **Cream Warm** (\`{colors.cream-warm}\` — \`#e1d4bd\`): type on placeholder covers.
- **Lyric** (\`{colors.lyric}\` — \`#c6bbb0\`): italic lyric lines.
- **Stone** (\`{colors.stone}\` — \`#a8a29a\`): secondary text, captions, metadata. About 7.9:1 on night.

### Accent
- **Gold** (\`{colors.gold}\` — \`#f5c56b\`): eyebrows, links, primary button, focus ring, active nav underline.
- **Gold Deep** (\`{colors.gold-deep}\` — \`#e8a848\`): end of the gold button gradient.
- **Gold Hover** (\`{colors.gold-hover}\` — \`#ffdb98\`): gold button hover.
- **Gold Outline** (\`{colors.gold-outline}\` — \`#b49b6b\`): outline button border.
- **Gold Line** (\`{colors.gold-line}\` — \`#b18a49\`): hairlines on artist cards and badges, used at low alpha.
- **On Gold** (\`{colors.on-gold}\` — \`#17100a\`): text on gold buttons.

### Atmosphere (low-alpha glows only)
- Ember \`#39281d\` behind hero art; warm \`#705132\` and cool \`#426356\` corner glows on artist cards; muted red \`#5e2a24\` on the licensing panel. Never as solid fills.

## 5. Typography

### Font family (all free, Google Fonts / OFL)
- **Playfair Display**, italic: release titles, hero headline, lyrics, artist names.
- **Cinzel**: wordmark and uppercase eyebrows/labels.
- **Outfit**: body, nav, buttons, metadata, section titles.

### Hierarchy
| Token | Font | Size | Weight | Line height | Tracking | Use |
|---|---|---|---|---|---|---|
| \`{typography.display-xl}\` | Playfair Display italic | clamp(44px, 5.5vw, 76px) | 400 | 1.12 | -1.5px | Page titles |
| \`{typography.display-lg}\` | Playfair Display italic | clamp(40px, 4.1vw, 62px) | 400 | 1.08 | -1.8px | Hero release title |
| \`{typography.heading-lg}\` | Playfair Display italic | 40px | 400 | 1.2 | 0 | Panel headings |
| \`{typography.heading-md}\` | Playfair Display italic | 25px | 400 | 1.25 | 0 | Release card titles |
| \`{typography.section-title}\` | Outfit | 30px | 400 | 1.15 | 0 | Section headings ("The album and the single are here.") |
| \`{typography.body-lg}\` | Outfit | 19px | 400 | 1.6 | 0 | Intro paragraphs |
| \`{typography.body-md}\` | Outfit | 16px | 400 | 1.6 | 0 | Body |
| \`{typography.body-sm}\` | Outfit | 14px | 400 | 1.6 | 0 | Nav, buttons |
| \`{typography.caption}\` | Outfit | 12px | 400 | 1.6 | 0 | Fine print |
| \`{typography.micro-caps}\` | Outfit / Cinzel | 9–11px | 400 | 1.1 | 1.6–2.3px, uppercase | Captions under art, player labels |
| \`{typography.eyebrow}\` | Cinzel | 11px | 400 | 1.7 | 1.8px, uppercase | "DESERT CHRISTMAS · 2026", "OUT NOW" |
| \`{typography.wordmark}\` | Cinzel | 18px | 400 | 1.4 | 1.4px, uppercase | "MESA NIGHTS PRODUCTIONS" |

### Principles
- Titles are regular-weight italic serif. Never bold them.
- Cinzel is for labels and the wordmark only, always uppercase with wide tracking.
- Keep parenthetical suffixes like "(Holiday Album)" on one line (\`white-space: nowrap\`).

## 6. Layout, spacing, shape

- **Container:** max-width 1296px, 24px side padding (desktop gutter up to 5vw).
- **Section padding:** 76px vertical desktop, 45px mobile.
- **Hero:** two columns, art left (max 520px), copy right, 76px column gap.
- **Release grids:** 2, 3, or 4 columns desktop; 1 column on phones.
- **Radius:** 0 for everything except circular play buttons (50%). This is a defining trait.
- **Depth:** art gets \`0 20px 70px #0008\` and a warm glow behind it. UI elements have no shadows.

## 7. Components

### Buttons
- **Gold (primary):** \`linear-gradient(110deg, #f5c56b, #e8a848)\`, \`#17100a\` text, 1px gold border, square corners, min-height 48px, padding 12px 22px, Outfit 14px/500. Label plus an arrow ↗ spaced apart (\`justify-content: space-between\` look). Hover \`#ffdb98\`.
- **Outline (secondary):** transparent, 1px \`#b49b6b\`, gold text, square.
- **Text link:** gold, 13px, with ↗, min-height 48px.
- One gold button per group (e.g. "Listen on Spotify" gold, "Send Your Homecoming Video" outline).

### Header
- Sticky, \`rgba(5,8,20,.96)\` with \`backdrop-filter: blur(15px)\`, 1px bottom line. Wordmark left, nav right: Artists, Releases, Radio, Store, License Music, Book. Active link gold with a 1px gold underline. Mobile: "Menu ☰" toggle.

### Hero
- Night gradient with a warm ember glow behind the art. Art: square cover, rotated -2°, thin gold border, caption underneath in tiny tracked caps ("MESA NIGHTS / THE DECEMBER SINGLE").
- Copy: gold Cinzel eyebrow ("DESERT CHRISTMAS · 2026"), artist name in stone, italic Playfair title, release line, italic lyric quote, two buttons, then an inline preview player.

### Audio player
- Label "PREVIEW CLIP" in micro caps. Round 48px play button with a thin gold ring. Thin seek bar with gold accent. Times in tabular numerals, stone.

### Release cards
- Square cover, gold Cinzel eyebrow ("MESA NIGHTS · HOLIDAY ALBUM · 13 SONGS"), italic Playfair title, streaming buttons (gold + outline), metadata line above a hairline.
- **Type cover** (no art yet): square with \`linear-gradient(145deg, #142126, #0b101c)\`, thin gold border, an inset gold hairline frame 10px in, italic title in cream-warm.

### Badges
- "OUT NOW": gold text, 1px \`#b18a4955\` border, faint gold fill, small caps.

### Artist cards
- Panel with a gold top hairline and a soft corner glow, numbered eyebrow ("01 / DUO · MESA, ARIZONA"), italic Playfair name at 44px, stone description.

## 8. Motion

- **Feel:** slow, cinematic, like a camera drifting. Long ease-in-out fades. No bounce.
- **Durations:** hovers 200–300ms (color to gold); reveals 700–1200ms fades; scroll-driven scenes follow scroll.
- **Stardust:** the live hero has a subtle canvas "stardust" layer behind the art. Keep it faint.
- **Reduced motion:** the live site disables all animation and transitions under \`prefers-reduced-motion: reduce\`. Keep that.
- **Lazy-load** heavy WebGL (ribbons, shaders) after first scroll or idle; still-image fallback if WebGL fails.

## 9. Effects Lab named effects

Library: \`/workspace/effects-lab/library/<name>/\`.

### Fit well
| # | Effect | Where and why |
|---|---|---|
| 16 | video ribbon | A curving 3D filmstrip of music videos / visualizers. Music + film in one gesture. |
| 25 | grainy gradient | Warm gold/ember blobs drifting under film grain behind the hero. Matches the glow-behind-art look. |
| 30 | god rays | Warm light shafts (like the string lights on the cover) falling across the hero. |
| 5 | spiral gallery | Release covers orbit the headline in 3D instead of a grid. Good for the catalog. |
| 46 | light sweep | A gold band of light glides across the gold button or a cover on hover. |
| 9 | 3D parallax | Cover art shifts with the cursor using a depth map (foreground couple, background lights). |
| 19 | season swap | Holiday tie-in: switch the desert scene between seasons. Fits a Christmas album. |
| 35 | kinetic typography | The song title's letters settle into place in italic serif. Slow, elegant. |
| 21 | cloud scroll transition | Scroll carries you through desert dusk clouds from the single into the album. |
| 44 | line draw | A thin gold line (string lights, a horizon) draws itself across a section. |

### Use with care
- **3 liquid distortion, 26 prism glass:** only on cover art, and subtle. Rainbow edges fight the gold palette.
- **29 drifting clouds:** only warm-tinted and slow.
- **12 sky tear, 24 trail reveal:** only to reveal a second cover or a behind-the-scenes still.
- **32 count-up:** only for real numbers (e.g. release dates are not counters).

### Avoid
- 8 ASCII animation, 14 ASCII reveal: techy, breaks the romantic tone.
- 37 glitch, 47 impact shake, 10 dither explosion: harsh.
- 4 venom button, 18 swimming pixel animals, 15 eyes that follow you: playful, off-brand.
- 13 heat map: reads as analytics.
- 1 exploded view, 2 before/after hero: repair metaphors from FixFinder.

## 10. Content rules

- Use the real release names, dates, and links from mesanights.vip. No invented chart positions, stream counts, press quotes, or testimonials.
- Lyric quotes only from released songs (e.g. "Don't send a gift, just bring me home for December.").
- Images: Josh's own cover art and site assets only, or clearly licensed images with credit.
- Pricing shown on the site (All-Access Pass $49/month) can be repeated as-is; don't invent other prices.

## 11. Do's and Don'ts

### Do
- Keep the night/cream/gold palette and the three-font system (Playfair italic, Cinzel caps, Outfit).
- Keep square corners on buttons, panels, and art.
- Use gold sparingly, like light.
- Let cover art be large and slightly tilted in the hero.
- Use ↗ on outbound links.
- Honor reduced motion.

### Don't
- Don't add rounded or pill buttons.
- Don't bold the italic serif titles.
- Don't introduce cool accent colors (blue, purple, neon) into the UI.
- Don't use ASCII, glitch, or playful effects.
- Don't claim live-band recording or invent accolades.
- Don't restyle or deploy to mesanights.vip from Effects Lab.

## 12. Responsive & accessibility

- **Breakpoints:** ≤650px phones (hero stacks, art 190px wide centered, buttons full width), ≤1000px tablets, ≥1500px large.
- **Touch targets:** 48px minimum (buttons, nav links, play button).
- **Contrast:** cream on night ≈ 17.6:1; stone on night ≈ 7.9:1; gold on night ≈ 12.4:1; on-gold \`#17100a\` on gold ≈ 11.7:1. All pass AA.
- **Focus:** \`outline: 2px solid #f5c56b; outline-offset: 5px\`.
- Skip link.

## 13. Agent prompt guide

- "Build a Mesa Nights hero: night background \`#050814\` with a warm ember glow, square cover art tilted -2° with a thin gold border on the left, right side: gold Cinzel eyebrow 'DESERT CHRISTMAS · 2026', italic Playfair Display title 'Bring Me Home for December' at 62px, italic lyric line, a gold square button 'Listen on Spotify ↗' and an outline square button."
- "Release card: square cover, gold Cinzel eyebrow, italic Playfair title 25px, gold and outline buttons, metadata line above a cream 15% hairline."
