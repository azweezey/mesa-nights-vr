// Public-safe rights catalog for Mesa Nights VR (Stop 6: Rights Office).
// Synced from Google Drive spreadsheet "mesa_nights_release_tracker_final" (Dec 17, 2026).
// STRICT PRIVACY FILTER: Contains ONLY public-safe registration status fields.
// No legal writer names, IPI/CAE numbers, work IDs, ISRC/UPC, emails, or financial terms.

export type RegStatus = 'Registered' | 'Pending' | 'Missing';
export type ContentIdStatus = 'Active' | 'Pending' | 'Missing';
export type SplitsStatus = 'Confirmed' | 'Pending' | 'Missing';

export interface RightsTrack {
  id: string;
  title: string;
  release?: string;
  splitsStatus: SplitsStatus;
  licenseSummary: string;
  bmi: RegStatus;
  mlc: RegStatus;
  contentId: ContentIdStatus;
  cleared: boolean;
  gaps: string[];
}

export const CATALOG_SOURCE = 'Google Drive · mesa_nights_release_tracker_final';
export const IS_SAMPLE_DATA = false;
export const RIGHTS_GATE_RULE = 'GATE: Only Josh changes splits or licenses';
const DEFAULT_LICENSE = 'AI-assisted (paid Suno) · Mesa Nights Productions LLC';

function makeTrack(
  id: string,
  title: string,
  release: string,
  splitsStatus: SplitsStatus,
  bmi: RegStatus,
  mlc: RegStatus,
  contentId: ContentIdStatus,
): RightsTrack {
  const gaps: string[] = [];
  if (splitsStatus !== 'Confirmed') gaps.push('Splits/license note ' + splitsStatus.toLowerCase());
  if (bmi !== 'Registered') gaps.push('Missing BMI registration');
  if (mlc !== 'Registered') gaps.push('Missing MLC registration');
  if (contentId !== 'Active') gaps.push('Missing Content ID (DistroKid)');
  const cleared = splitsStatus === 'Confirmed' && bmi === 'Registered' && mlc === 'Registered' && contentId === 'Active';
  return {
    id,
    title,
    release,
    splitsStatus,
    licenseSummary: DEFAULT_LICENSE,
    bmi,
    mlc,
    contentId,
    cleared,
    gaps,
  };
}

export const RIGHTS_CATALOG: readonly RightsTrack[] = [
  makeTrack('mesa-nights', 'Mesa Nights', 'Single · Mar 2026', 'Confirmed', 'Registered', 'Registered', 'Active'),
  makeTrack('2am', '@2AM', 'Single · Mar 2026', 'Confirmed', 'Registered', 'Missing', 'Active'),
  makeTrack('vibe-and-chill', 'Vibe & Chill', 'Single · Mar 2026', 'Pending', 'Registered', 'Missing', 'Active'),
  makeTrack('in-my-head', 'In My Head', 'Single · Mar 2026', 'Pending', 'Registered', 'Missing', 'Active'),
  makeTrack('only-you', 'Only You', 'Single · Apr 2026', 'Confirmed', 'Registered', 'Missing', 'Active'),
  makeTrack('2am-passenger-seat', '2AM In Your Passenger Seat', 'Single · May 2026', 'Confirmed', 'Missing', 'Missing', 'Missing'),
  makeTrack('bring-me-home-single', 'Bring Me Home for December', 'Single · Dec 2026', 'Confirmed', 'Missing', 'Missing', 'Missing'),
  makeTrack('bring-me-home-album', 'Bring Me Home for December (Holiday Album)', 'Album · Dec 2026', 'Confirmed', 'Missing', 'Missing', 'Missing'),
];

/** Tracks cleared for Sync Pitch (consumed by Step 2: Sync Pitch room). */
export function getClearedTracks(): RightsTrack[] {
  return RIGHTS_CATALOG.filter(t => t.cleared);
}

/** Tracks with at least one open rights or registration gap. */
export function getGapTracks(): RightsTrack[] {
  return RIGHTS_CATALOG.filter(t => !t.cleared);
}

export function getRightsSummary() {
  const total = RIGHTS_CATALOG.length;
  const cleared = getClearedTracks().length;
  const withGaps = total - cleared;
  const missingBmi = RIGHTS_CATALOG.filter(t => t.bmi !== 'Registered').length;
  const missingMlc = RIGHTS_CATALOG.filter(t => t.mlc !== 'Registered').length;
  const missingCid = RIGHTS_CATALOG.filter(t => t.contentId !== 'Active').length;
  const pendingSplits = RIGHTS_CATALOG.filter(t => t.splitsStatus !== 'Confirmed').length;
  return { total, cleared, withGaps, missingBmi, missingMlc, missingCid, pendingSplits };
}
