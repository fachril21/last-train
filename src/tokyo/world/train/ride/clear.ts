import { PLATFORM_Y, TRACK_BED_Y, TRAIN_LENGTH, type Platform, type StationPlan } from '../../../types.ts';
import { opensThrough, span, trackEnds } from '../../station/tracks.ts';

export interface Span { readonly z0: number; readonly z1: number }
/** Bagian dunia yang sudah digambar stasiun + sekitarnya. x0..x1 = lebar halaman rel. tunnel: terowongan di bawah sayap seberang, digambar pemandangan perjalanan. */
export interface Clear extends Span { readonly x0: number; readonly x1: number; readonly underground: boolean; readonly tunnel: Span | null }

/** Stasiun boleh muncul atau hilang saat celah kereta ke rentangnya sejauh ini: semuanya sudah larut dalam kabut. */
export const HANDOVER = 400;

const EDGE = 4; // pagar luar stasiun, sama dengan streetFrame

export function clearRange(plan: StationPlan, platform: Platform): Clear {
  const isSouth = platform.wing === 'selatan', isUnder = platform.service.line.underground, isThrough = opensThrough(plan, isSouth);
  const { near, far } = trackEnds(isUnder, isThrough), [z0, z1] = span(platform, near, far), { bounds } = plan;
  const box = { x0: bounds.x0 - EDGE, x1: bounds.x1 + EDGE, underground: isUnder };
  if (isUnder || isThrough) return { ...box, z0, z1, tunnel: null };
  // Mulut di bawah aula, lalu terowongan sampai tepi sayap seberang, lalu dunia permukaan lagi.
  const rim = far - (platform.area.z1 - platform.area.z0);
  return isSouth ? { ...box, z0: bounds.z0 - rim, z1, tunnel: { z0: bounds.z0, z1: z0 } } : { ...box, z0, z1: bounds.z1 + rim, tunnel: { z0: z1, z1: bounds.z1 } };
}

/** Rentang yang sama untuk stasiun yang grupnya digeser. */
export function shiftClear(c: Clear, dz: number, dx = 0): Clear {
  return { ...c, x0: c.x0 + dx, x1: c.x1 + dx, z0: c.z0 + dz, z1: c.z1 + dz, tunnel: c.tunnel && { z0: c.tunnel.z0 + dz, z1: c.tunnel.z1 + dz } };
}

/** Celah kosong antara kereta (z ujung gerbong 0) dan rentang itu, 0 kalau bertemu. */
export const gapTo = (c: Span, trainZ0: number): number => Math.max(0, c.z0 - trainZ0 - TRAIN_LENGTH, trainZ0 - c.z1);

export const YARD_FLOOR = TRACK_BED_Y - 0.1 - PLATFORM_Y;
