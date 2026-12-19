// Every line here is copy from mesanights.vip (home, /artists/mesa-nights/, /releases/).
export interface Link { label: string; href: string; primary?: boolean }
export interface Stop { id: string; p: number; room: string; eyebrow: string; title: string; body: string[]; liner?: string; links?: Link[]; side?: 'right' }

export const LINKS = {
  albumSpotify: 'https://open.spotify.com/album/1IaVZ5U8BkIHHtpamFBZ0y',
  albumApple: 'https://music.apple.com/us/album/bring-me-home-for-december/6841310557',
  albumYouTube: 'https://music.youtube.com/playlist?list=OLAK5uy_lzOD77KbkMm2biF74byhBlWEIoFGTENLA',
  albumDeezer: 'https://www.deezer.com/album/1159530491',
  albumMore: 'https://distrokid.com/hyperfollow/mesanights/bring-me-home-for-december-2',
  singleSpotify: 'https://open.spotify.com/album/3hvp99VgYqFyHLIBwWaxVT',
};

export const STOPS: Stop[] = [
  { id: 'doors', p: 0, room: 'The entrance', eyebrow: 'Mesa Nights Productions · Mesa, Arizona', title: 'Music from Mesa, Arizona.', body: ['Independent music · Arizona'] },
  { id: 'reception', p: 0.13, room: 'Reception', eyebrow: 'Our artists', title: 'Two names. One desert home.', body: ['Mesa Nights is Joshua and Bree, a singing duo from Mesa, Arizona.'] },
  { id: 'hall', p: 0.23, room: 'The hall', eyebrow: 'The catalog', title: 'In the headphones.', body: ['A December homecoming, and the singles that came before it.'] },
  { id: 'studio', p: 0.33, room: 'The control room', eyebrow: 'Bring Me Home for December', title: 'Written and curated by Joshua Laliberte.', body: ['Mesa Nights · Holiday album · 13 songs'] },
  { id: 'booth', p: 0.42, room: 'The vocal booth', eyebrow: 'Mesa Nights', title: 'Joshua and Bree, a singing duo from Mesa, Arizona.', body: ['AI-assisted production (Suno, commercial rights).'] },
  { id: 'room-mix', p: 0.44, room: 'Room Mix', eyebrow: 'Mesa Nights · Spatial Audio', title: 'Walk inside the song.', body: ['3D HRTF stem orbs · Walk, teleport, grab & move.'] },
  { id: 'rights', p: 0.46, room: 'Rights Office', eyebrow: 'Mesa Nights Productions · Clearance', title: 'Rights Office.', body: ['Splits, BMI, MLC & Content ID · Read-only gate.'] },
  { id: 'marketing', p: 0.5, room: 'Marketing', eyebrow: 'Out now', title: 'The album and the single are here.', body: ['Lead single · Out now · Friday, December 4, 2026', 'Holiday album · 13 songs · Released Monday, December 7, 2026'] },
  { id: 'stage', p: 0.64, room: 'The stage', eyebrow: 'Desert Christmas · 2026', title: 'Listen. Stay close.', body: ['Stream the December 4 single and the December 7 holiday album now.'] },
  { id: 'show', p: 0.855, room: 'Showtime', eyebrow: 'Mesa Nights · Lead single', title: '\u201cDon\u2019t send a gift, just bring me home for December.\u201d', body: ['Bring Me Home for December'] },
  { id: 'couch', p: 0.965, room: 'Backstage', eyebrow: 'Mesa Nights · Holiday album · 13 songs', title: 'Bring Me Home for December (Holiday Album)', body: [], side: 'right',
    liner: 'Mesa Nights is Joshua and Bree, a singing duo from Mesa, Arizona. This December, a single and a holiday album bring the season home.',
    links: [
      { label: 'Listen on Spotify', href: LINKS.albumSpotify, primary: true },
      { label: 'Apple Music', href: LINKS.albumApple },
      { label: 'YouTube Music', href: LINKS.albumYouTube },
      { label: 'Deezer', href: LINKS.albumDeezer },
    ] },
];

/** Caption opacity for a stop at scroll progress p (same falloff idea as library walk-through 22). */
export function stopOpacity(p: number, i: number): number {
  const s = STOPS[i], last = i === STOPS.length - 1;
  if (last && p >= s.p) return 1;
  if (i === 0 && p <= s.p) return 1;
  return Math.max(0, Math.min(1, 1 - (Math.abs(p - s.p) - 0.012) / 0.035));
}
export function activeStop(p: number): number {
  let best = 0;
  STOPS.forEach((s, i) => { if (Math.abs(s.p - p) < Math.abs(STOPS[best].p - p)) best = i; });
  return best;
}
