// Public-safe rights catalog for Mesa Nights VR (Stop 6: Rights Office).
// Source: Josh's authoritative workbooks on the box (Dec 17, 2026):
//   Mesa_Nights_Registered_Catalog.xlsx  -> sheet "Registered Songs" (20 songs: BMI + MLC status, publisher/splits notes)
//   Release_Plan.xlsx                   -> "Release Plan" + "Song Inventory" (release / wave labels), "Cost-saving notes" (Content ID)
// STRICT PRIVACY FILTER: contains ONLY public-safe status fields.
// No legal writer names, IPI/CAE, BMI account or work numbers, ISWC, MLC song codes, ISRC/UPC, emails, or financial figures.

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

export const CATALOG_SOURCE = 'Registered Catalog workbook · 20 songs';
export const IS_SAMPLE_DATA = false;
export const RIGHTS_GATE_RULE = 'GATE: Only Josh changes splits or licenses';
const DEFAULT_LICENSE = 'AI-assisted (paid Suno) · Mesa Nights Productions LLC';

interface TrackInput {
  id: string;
  title: string;
  release: string;
  splits?: SplitsStatus;
  splitsGap?: string;
  bmi: RegStatus;
  mlc: RegStatus;
  contentId?: ContentIdStatus;
}

function makeTrack(t: TrackInput): RightsTrack {
  const splitsStatus = t.splits ?? 'Confirmed';
  // No per-track Content ID status exists in either workbook; the cost-saving notes say to leave the
  // Content ID add-on off new releases. So Content ID is "not confirmed" (Pending), never assumed Active.
  const contentId = t.contentId ?? 'Pending';
  const gaps: string[] = [];
  if (splitsStatus !== 'Confirmed') gaps.push(t.splitsGap ?? 'Splits not confirmed');
  if (t.bmi === 'Pending') gaps.push('BMI registration pending approval');
  if (t.bmi === 'Missing') gaps.push('Missing BMI registration');
  if (t.mlc === 'Pending') gaps.push('MLC registration pending');
  if (t.mlc === 'Missing') gaps.push('Missing MLC registration');
  if (contentId === 'Pending') gaps.push('Content ID not confirmed');
  if (contentId === 'Missing') gaps.push('Missing Content ID (DistroKid)');
  const cleared = splitsStatus === 'Confirmed' && t.bmi === 'Registered' && t.mlc === 'Registered' && contentId === 'Active';
  return { id: t.id, title: t.title, release: t.release, splitsStatus, licenseSummary: DEFAULT_LICENSE, bmi: t.bmi, mlc: t.mlc, contentId, cleared, gaps };
}

const BMI_FIX = 'BMI publisher split fix pending';
const COWRITER = 'Co-writer credit mismatch: DistroKid vs BMI/MLC';
const BM = 'Bree Maker single';
const ALB = 'Holiday album';

export const RIGHTS_CATALOG: readonly RightsTrack[] = [
  // Bree Maker catalog (already released, Mar–May 2026)
  makeTrack({ id: 'mesa-nights', title: 'Mesa Nights', release: BM + ' · Mar 6, 2026', splits: 'Pending', splitsGap: BMI_FIX, bmi: 'Registered', mlc: 'Registered' }),
  makeTrack({ id: '2am', title: '@ 2AM', release: BM + ' · Mar 13, 2026', splits: 'Pending', splitsGap: BMI_FIX, bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'vibe-and-chill', title: 'Vibe & Chill', release: BM + ' · Mar 20, 2026', splits: 'Pending', splitsGap: BMI_FIX, bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'in-my-head', title: 'In My Head', release: BM + ' · Mar 27, 2026', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'only-you', title: 'Only You', release: BM + ' · Apr 3, 2026', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: '2am-passenger-seat', title: '2AM In Your Passenger Seat', release: BM + ' · May 1, 2026', bmi: 'Pending', mlc: 'Pending' }),
  // Mesa Nights: Dec 4 single + Dec 7 holiday album (13 tracks)
  makeTrack({ id: 'bring-me-home-single', title: 'Bring Me Home for December', release: 'Mesa Nights single · Dec 4, 2026', splits: 'Pending', splitsGap: COWRITER, bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-01-bring-me-home', title: 'Bring Me Home for December', release: ALB + ' · track 1', splits: 'Pending', splitsGap: COWRITER, bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-02-i-dont-need-snow', title: "I Don't Need Snow", release: ALB + ' · track 2', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-03-lights-on-the-202', title: 'Lights on the 202', release: ALB + ' · track 3', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-04-cash-under-the-tree', title: 'Cash Under the Tree', release: ALB + ' · track 4', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-05-tell-the-desert', title: "Tell the Desert It's Christmas", release: ALB + ' · track 5', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-06-string-lights', title: 'Underneath the String Lights', release: ALB + ' · track 6', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-07-2am-christmas', title: '2AM Christmas', release: ALB + ' · track 7', bmi: 'Missing', mlc: 'Pending' }),
  makeTrack({ id: 'album-08-luminarias', title: 'Luminarias Tonight', release: ALB + ' · track 8', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-09-dance-me', title: 'Dance Me in the Kitchen', release: ALB + ' · track 9', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-10-warm-night', title: "Don't Waste a Warm Night", release: ALB + ' · track 10', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-11-sky-came-clean', title: 'The Sky Came Clean', release: ALB + ' · track 11', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-12-no-snow-phoenix', title: 'No Snow in Phoenix', release: ALB + ' · track 12', bmi: 'Registered', mlc: 'Pending' }),
  makeTrack({ id: 'album-13-merry-christmas', title: 'Merry Christmas From Mesa Nights', release: ALB + ' · track 13', bmi: 'Registered', mlc: 'Pending' }),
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
  const bmiRegistered = RIGHTS_CATALOG.filter(t => t.bmi === 'Registered').length;
  const bmiPending = RIGHTS_CATALOG.filter(t => t.bmi === 'Pending').length;
  const missingBmi = RIGHTS_CATALOG.filter(t => t.bmi === 'Missing').length;
  const mlcRegistered = RIGHTS_CATALOG.filter(t => t.mlc === 'Registered').length;
  const pendingMlc = RIGHTS_CATALOG.filter(t => t.mlc === 'Pending').length;
  const missingMlc = RIGHTS_CATALOG.filter(t => t.mlc !== 'Registered').length;
  const missingCid = RIGHTS_CATALOG.filter(t => t.contentId !== 'Active').length;
  const pendingSplits = RIGHTS_CATALOG.filter(t => t.splitsStatus !== 'Confirmed').length;
  // Tracks that would be cleared once Content ID is confirmed (everything else already clear).
  const blockedOnlyByContentId = RIGHTS_CATALOG.filter(t => !t.cleared && t.splitsStatus === 'Confirmed' && t.bmi === 'Registered' && t.mlc === 'Registered').length;
  return { total, cleared, withGaps, bmiRegistered, bmiPending, missingBmi, mlcRegistered, pendingMlc, missingMlc, missingCid, pendingSplits, blockedOnlyByContentId };
}
