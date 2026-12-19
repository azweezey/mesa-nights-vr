// Room registry: zone (lights / fog / env) + lazy builder for each stop along the journey.
import type { Zone } from '../rig';
import type { Ctx } from '../assets';
import { buildEntrance } from './entrance';
import { buildReception } from './reception';
import { buildHall } from './hall';
import { buildStudio } from './studio';
import { buildMarketing } from './marketing';
import { buildVenue } from './venue';
import { buildGreen } from './green';
import { buildRights } from './rights';
import { buildRoomMix } from './roommix';

export interface Room { zone: Zone; build(ctx: Ctx): Promise<{ update?(p: number, t: number, dt: number): void }> }
export const ROOMS: Room[] = [
  { zone: { name: 'entrance', p0: 0, p1: 0.09, fog: '#0b0a12', fogDensity: 0.012, env: 'night', envIntensity: 0.35, exposure: 1.0,
      points: [{ pos: [0, 3.0, 12], color: '#ffb766', intensity: 14, distance: 9 }, { pos: [0, 3.0, 5], color: '#ffb766', intensity: 14, distance: 9 }, { pos: [0, 2.6, -3], color: '#fff1dc', intensity: 20, distance: 12 }],
      spot: { pos: [6, 12, 30], target: [0, 3, 16], color: '#ffd9a8', intensity: 420, distance: 50, angle: 0.5, penumbra: 0.8 } },
    build: buildEntrance },
  { zone: { name: 'reception', p0: 0.09, p1: 0.185, fog: '#ddd6cb', fogDensity: 0.006, env: 'interior', envIntensity: 0.9, exposure: 1.0,
      points: [{ pos: [-2, 5.2, -4], color: '#fff3e2', intensity: 30, distance: 16 }, { pos: [3, 5.2, -12], color: '#fff3e2', intensity: 30, distance: 16 }, { pos: [5.6, 2.8, -8], color: '#4f6dff', intensity: 10, distance: 7 }],
      spot: { pos: [-1, 5.4, -6], target: [2, 0, -10], color: '#fff6ea', intensity: 60, distance: 20, angle: 0.9, penumbra: 0.9 } },
    build: buildReception },
  { zone: { name: 'hall', p0: 0.185, p1: 0.285, fog: '#2a221d', fogDensity: 0.01, env: 'interior', envIntensity: 0.55, exposure: 1.0,
      points: [{ pos: [0, 3.3, -20], color: '#ffe6c4', intensity: 16, distance: 12 }, { pos: [-1.5, 3.3, -30], color: '#ffe6c4', intensity: 16, distance: 12 }, { pos: [-5, 1.8, -37.5], color: '#ff3322', intensity: 10, distance: 8 }],
      spot: { pos: [1, 3.6, -24], target: [-0.4, 0, -26.7], color: '#fff0dc', intensity: 40, distance: 12, angle: 0.9, penumbra: 0.9 } }, build: buildHall },
  { zone: { name: 'control', p0: 0.285, p1: 0.38, fog: '#2a1d12', fogDensity: 0.008, env: 'interior', envIntensity: 0.5, exposure: 1.0,
      points: [{ pos: [-0.4, 2.9, -45.2], color: '#ffb065', intensity: 16, distance: 10 }, { pos: [-3.6, 1.75, -45.2], color: '#ff8a2e', intensity: 5, distance: 3.2 }, { pos: [-2.7, 1.55, -47.6], color: '#22d8ff', intensity: 9, distance: 4.5 }],
      spot: { pos: [0.8, 3.2, -44.2], target: [-0.8, 0.8, -46.4], color: '#ffc98a', intensity: 55, distance: 10, angle: 0.8, penumbra: 0.9 } }, build: buildStudio },
  { zone: { name: 'booth', p0: 0.38, p1: 0.46, fog: '#0d1022', fogDensity: 0.01, env: 'interior', envIntensity: 0.8, exposure: 1.0,
      points: [{ pos: [4.3, 2.45, -61.3], color: '#ffd8a8', intensity: 14, distance: 7 }, { pos: [-2, 2.8, -58], color: '#4a52ff', intensity: 16, distance: 12 }, { pos: [4.0, 1.8, -63.25], color: '#22d8ff', intensity: 4, distance: 1.8 }],
      spot: { pos: [4.6, 2.65, -60.6], target: [4.3, 1.55, -62.5], color: '#ffe2b8', intensity: 40, distance: 7, angle: 0.9, penumbra: 1 } }, build: async () => ({}) },
  { zone: { name: 'marketing', p0: 0.46, p1: 0.555, fog: '#1a1c1b', fogDensity: 0.008, env: 'interior', envIntensity: 0.6, exposure: 1.0,
      points: [{ pos: [-3, 3.5, -68], color: '#f4f2ff', intensity: 40, distance: 13 }, { pos: [3, 3.5, -74], color: '#f4f2ff', intensity: 40, distance: 13 }, { pos: [0, 2, -78], color: '#c8a0ff', intensity: 6, distance: 6 }],
      spot: { pos: [0, 3.8, -70], target: [0, 0, -72], color: '#ffffff', intensity: 35, distance: 12, angle: 1.0, penumbra: 1 } }, build: buildMarketing },
  { zone: { name: 'venue', p0: 0.555, p1: 0.89, fog: '#0b1233', fogDensity: 0.018, env: 'venue', envIntensity: 0.25, exposure: 1.0,
      points: [{ pos: [0, 7, -112], color: '#e8f0ff', intensity: 140, distance: 26 }, { pos: [0, 5, -122], color: '#3d5bff', intensity: 40, distance: 30 }, { pos: [0, 9, -97], color: '#ffb35c', intensity: 160, distance: 34 }],
      spot: { pos: [0, 16, -106], target: [0, 0, -112], color: '#f4f6ff', intensity: 300, distance: 40, angle: 0.55, penumbra: 0.7 } }, build: buildVenue },
  { zone: { name: 'green', p0: 0.89, p1: 1.01, fog: '#1d140d', fogDensity: 0.01, env: 'interior', envIntensity: 0.45, exposure: 1.0,
      points: [{ pos: [-0.6, 2.5, -137.8], color: '#ffc98a', intensity: 10, distance: 7 }, { pos: [3.5, 3, -132], color: '#ffe0b8', intensity: 8, distance: 9 }, { pos: [-4, 1.4, -140.5], color: '#ff9a4a', intensity: 4, distance: 5 }],
      spot: { pos: [1.5, 3.3, -134], target: [-0.8, 0.6, -139.5], color: '#ffe2bf', intensity: 30, distance: 12, angle: 0.75, penumbra: 0.9 } }, build: buildGreen },
  { zone: { name: 'rights', p0: 0.45, p1: 0.47, fog: '#0b1020', fogDensity: 0.006, env: 'interior', envIntensity: 0.65, exposure: 1.0,
      points: [{ pos: [40, 3.0, -59.5], color: '#fff3df', intensity: 22, distance: 12 }, { pos: [42, 2.5, -61], color: '#ffd89a', intensity: 14, distance: 8 }],
      spot: { pos: [40, 3.2, -58.5], target: [40, 1.4, -62.0], color: '#fff6ea', intensity: 40, distance: 12, angle: 0.9, penumbra: 0.9 } }, build: buildRights },
  { zone: { name: 'room-mix', p0: 0.43, p1: 0.45, fog: '#080b16', fogDensity: 0.005, env: 'interior', envIntensity: 0.65, exposure: 1.0,
      points: [{ pos: [80, 3.6, -60], color: '#ffe8c2', intensity: 24, distance: 14 }, { pos: [80, 2.4, -62.5], color: '#7aa7ff', intensity: 14, distance: 10 }],
      spot: { pos: [80, 4.0, -58.5], target: [80, 1.2, -61.5], color: '#fff3df', intensity: 36, distance: 14, angle: 1.0, penumbra: 0.9 } }, build: buildRoomMix },
];
