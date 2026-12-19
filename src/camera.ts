// Standing spots for the Quest build. The original scroll camera path (camera.ts in the label site) is replaced by
// one floor spot + look target per stop; you teleport between them. Eye height comes from the headset (local-floor).
import * as THREE from 'three';

export type V3 = [number, number, number];
export const STAGE = new THREE.Vector3(0, 0, -112);

// Venue seating geometry (mirrors rooms/venue.ts) so the stage spots stand on a riser in an aisle.
const rowR0 = 8.6, rowStep = 0.95;
const rake = (r: number) => Math.max(0, (r - rowR0) * 0.36);
function aisle(a: number, row: number): V3 {
  const R = rowR0 + row * rowStep;
  return [STAGE.x + Math.sin(a) * R, rake(R) + 0.02, STAGE.z + Math.cos(a) * R];
}

export interface Spot { at: V3; look: V3 }
/** Floor position (y = floor height) and what you face on arrival. */
export const SPOTS: Record<string, Spot> = {
  doors: { at: [1.7, 0, 25.6], look: [-0.4, 3.2, 10] },
  reception: { at: [-1.3, 0, -1.8], look: [2.6, 1.85, -13] },
  hall: { at: [3.7, 0, -20.2], look: [-1.4, 1.0, -29.5] },
  studio: { at: [2.2, 0, -45.3], look: [-1.7, 1.0, -46.55] },
  booth: { at: [4.55, 0, -60.6], look: [4.3, 1.62, -62.55] },
  'room-mix': { at: [80.0, 0, -60.0], look: [80.0, 1.28, -62.4] },
  rights: { at: [40.0, 0, -58.25], look: [40.0, 1.56, -61.85] },
  marketing: { at: [0.6, 0, -66.2], look: [0, 1.95, -80] },
  stage: { at: aisle(0.25, 5), look: [STAGE.x, 2.5, STAGE.z] },
  show: { at: aisle(-0.25, 3), look: [STAGE.x, 3.0, STAGE.z] },
  couch: { at: [2.2, 0, -132.8], look: [-0.6, 0.95, -140] },
};

/** Which room modules (index into ROOMS) are drawn at each stop. Everything else is hidden. */
export const VISIBLE: Record<string, number[]> = {
  doors: [0, 1], reception: [0, 1, 2], hall: [2], studio: [2, 3], booth: [3, 5], 'room-mix': [9], rights: [8],
  marketing: [5, 6], stage: [5, 6], show: [6], couch: [7],
};
/** Lighting / fog zone (index into ROOMS) per stop. */
export const ZONE: Record<string, number> = { doors: 0, reception: 1, hall: 2, studio: 3, booth: 4, 'room-mix': 9, rights: 8, marketing: 5, stage: 6, show: 6, couch: 7 };

/** The original drove every room animation from scroll progress p. Here each stop plays its own short p ramp on arrival. */
export interface Ramp { from: number; to: number; delay: number; dur: number }
export const RAMPS: Record<string, Ramp> = {
  doors: { from: 0, to: 0.085, delay: 1.5, dur: 3.5 },        // the front doors swing open
  reception: { from: 0.13, to: 0.13, delay: 0, dur: 0 },
  hall: { from: 0.23, to: 0.23, delay: 0, dur: 0 },
  studio: { from: 0.33, to: 0.33, delay: 0, dur: 0 },
  booth: { from: 0.42, to: 0.42, delay: 0, dur: 0 },
  'room-mix': { from: 0.44, to: 0.44, delay: 0, dur: 0 },
  rights: { from: 0.46, to: 0.46, delay: 0, dur: 0 },
  marketing: { from: 0.5, to: 0.555, delay: 3, dur: 4 },      // the back wall slides open onto the venue
  stage: { from: 0.556, to: 0.8, delay: 1, dur: 14 },         // the stage builds itself in front of you
  show: { from: 0.8, to: 0.87, delay: 0.3, dur: 4 },          // lights up, crowd in
  couch: { from: 0.965, to: 0.965, delay: 0, dur: 0 },
};
