import { HALL_DEPTH, PLATFORM_LENGTH, TRAIN_LENGTH, type Platform, type StationPlan } from '../../../types.ts';
import { OUT_SURFACE, opensThrough, span } from '../../station/tracks.ts';

export interface Span { readonly z0: number; readonly z1: number }
/** Bagian dunia yang sudah digambar stasiun + sekitarnya. x0..x1 = lebar halaman rel. ground: tinggi tanah dari lantai peron. tunnel: terowongan di bawah sayap seberang, digambar pemandangan perjalanan. */
export interface Clear extends Span { readonly x0: number; readonly x1: number; readonly underground: boolean; readonly ground: number; readonly tunnel: Span | null }

/** Stasiun boleh muncul atau hilang saat celah kereta ke rentangnya sejauh ini: semuanya sudah larut dalam kabut. */
export const HANDOVER = 400;

/** Pagar luar stasiun dari batas denah. */
export const EDGE = 4;
const OUT_UNDER = 90, UNDER_HALL = 6.8, BED = 1.2; // sama dengan station/tracks.ts

/** Langit-langit terowongan dari lantai kereta: jalur sedalam 4 m pun tetap di bawah lantai aula. */
export const TUNNEL_TOP = 3.85;

/** Tanah kota: setinggi rel kalau aulanya di atas rel, setinggi aula kalau relnya layang. */
export const groundOf = (p: Platform): number => (p.y > 0 ? 0 : p.y - BED);
/** Rel layang lewat di atas aula dan sayap seberang, jadi selalu tembus. */
export const isThrough = (plan: StationPlan, p: Platform): boolean => p.y > 0 || opensThrough(plan, p.wing === 'selatan');

export function clearRange(plan: StationPlan, platform: Platform): Clear {
  const isSouth = platform.wing === 'selatan', isUnder = platform.service.line.underground, through = isThrough(plan, platform), run = platform.stair.z1 - platform.stair.z0;
  const out = isUnder ? OUT_UNDER : OUT_SURFACE, near = through ? -run - HALL_DEPTH - out : -run - UNDER_HALL, [z0, z1] = span(platform, near, PLATFORM_LENGTH + out), { bounds } = plan;
  const box = { x0: bounds.x0 - EDGE, x1: bounds.x1 + EDGE, underground: isUnder, ground: groundOf(platform) - platform.y };
  if (isUnder || through) return { ...box, z0, z1, tunnel: null };
  // Mulut di bawah aula, lalu terowongan sampai tepi sayap seberang, lalu dunia permukaan lagi.
  return isSouth ? { ...box, z0: bounds.z0 - out, z1, tunnel: { z0: bounds.z0, z1: z0 } } : { ...box, z0, z1: bounds.z1 + out, tunnel: { z0: z1, z1: bounds.z1 } };
}

/** Rentang yang sama untuk stasiun yang grupnya digeser. */
export function shiftClear(c: Clear, dz: number, dx = 0): Clear {
  return { ...c, x0: c.x0 + dx, x1: c.x1 + dx, z0: c.z0 + dz, z1: c.z1 + dz, tunnel: c.tunnel && { z0: c.tunnel.z0 + dz, z1: c.tunnel.z1 + dz } };
}

/** Celah kosong antara kereta (z ujung gerbong 0) dan rentang itu, 0 kalau bertemu. */
export const gapTo = (c: Span, trainZ0: number): number => Math.max(0, c.z0 - trainZ0 - TRAIN_LENGTH, trainZ0 - c.z1);
