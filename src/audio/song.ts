// The song the control room and vocal booth load. Swap songs by changing CURRENT_SONG (one line).
// Stem files live in public/audio/<slug>/<file> (AAC .m4a, 128 kbps). Only Josh's own Mesa Nights tracks go here.
export interface StemDef { id: string; label: string; file: string; color: string; /** muted under your take in the vocal booth */ vocal?: boolean }
/** key: root pitch class (0 = C) + minor flag. Estimated from the stems (chroma vs. Krumhansl key profiles). */
export interface SongDef { slug: string; title: string; bpm: number; key: { root: number; minor: boolean }; stems: StemDef[] }

const stem = (id: string, label: string, color: string, vocal = false): StemDef => ({ id, label, file: id + '.m4a', color, vocal });

export const SONGS: Record<string, SongDef> = {
  // alternate song: 4 stems split on the box with Demucs (MIT); bpm estimated from the drum stem
  'show-me-on-the-floor': { slug: 'show-me-on-the-floor', title: 'Show Me on the Floor', bpm: 103, key: { root: 3, minor: false }, stems: [
    stem('vocals', 'VOCALS', '#f5c56b', true), stem('drums', 'DRUMS', '#ff7a59'), stem('bass', 'BASS', '#7aa7ff'), stem('other', 'MUSIC', '#8fe3b0'),
  ] },
  // Josh's Suno stems, bundled 9 -> 6 (lead+backing vocals, drums+percussion, bass, guitar, keyboard+synth, other). Published with Josh's ok, Dec 15 2026.
  'barbie-is-a-bitch': { slug: 'barbie-is-a-bitch', title: 'Barbie Is a Bitch', bpm: 153.5, key: { root: 2, minor: true }, stems: [
    stem('vocals', 'VOCALS', '#f5c56b', true), stem('drums', 'DRUMS', '#ff7a59'), stem('bass', 'BASS', '#7aa7ff'),
    stem('guitar', 'GUITAR', '#ff9ad5'), stem('keys', 'KEYS', '#b49bff'), stem('other', 'OTHER', '#8fe3b0'),
  ] },
};

export const CURRENT_SONG = 'barbie-is-a-bitch';
// local test builds can override it: VITE_SONG=barbie-is-a-bitch npm run build
const pick = (import.meta.env.VITE_SONG as string | undefined) || CURRENT_SONG;
export const SONG: SongDef = SONGS[pick] || SONGS[CURRENT_SONG];
