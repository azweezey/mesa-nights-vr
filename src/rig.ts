// Zone types only. The original light-rig class is gone: the Quest build uses one hemisphere + one directional light.
import type { V3 } from './kit';

export interface PointSpec { pos: V3; color: string; intensity: number; distance: number }
export interface SpotSpec extends PointSpec { target: V3; angle: number; penumbra: number }
export interface Zone { name: string; p0: number; p1: number; points: PointSpec[]; spot?: SpotSpec; fog: string; fogDensity: number; env: string; envIntensity: number; exposure: number }

