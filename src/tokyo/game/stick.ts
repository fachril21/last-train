import type { Point } from '../types.ts';

/** Analog virtual. Jarak dalam piksel CSS dari titik jempol mendarat. */
export const STICK_RADIUS = 52, RUN_AT = 1.35;
const DEAD = 0.14; // jempol yang diam tidak boleh menggerakkan karakter
const KEEP_RUN = 0.85; // berhenti lari sedikit lebih dalam daripada mulainya, supaya tidak berkedip di batas
const MIN_WALK = 0.4, MIN_RUN_PX = 30, EDGE = 8, INSET = MIN_RUN_PX + EDGE;

export interface StickState { readonly right: number; readonly forward: number; readonly run: boolean; readonly pull: number } // pull: 1 = tepat di batas lari
export const STICK_IDLE: StickState = { right: 0, forward: 0, run: false, pull: 0 };

/** Jarak tarik untuk lari ke arah ini. Dekat tepi layar jaraknya memendek, supaya lari selalu terjangkau. */
export function runDistance(origin: Point, dx: number, dy: number, screen: { readonly w: number; readonly h: number }): number {
  const length = Math.hypot(dx, dy) || 1, ux = dx / length, uy = dy / length;
  const room = (u: number, at: number, size: number) => (u > 0 ? (size - EDGE - at) / u : u < 0 ? (at - EDGE) / -u : Infinity);
  return Math.max(MIN_RUN_PX, Math.min(STICK_RADIUS * RUN_AT, room(ux, origin.x, screen.w), room(uy, origin.z, screen.h)));
}

export function readStick(dx: number, dy: number, wasRunning: boolean, runAt = STICK_RADIUS * RUN_AT): StickState {
  const length = Math.hypot(dx, dy), pull = length / runAt, walk = Math.min(1, pull * RUN_AT);
  if (walk <= DEAD) return STICK_IDLE;
  const run = pull >= (wasRunning ? KEEP_RUN : 1), power = run ? 1 : MIN_WALK + (1 - MIN_WALK) * ((walk - DEAD) / (1 - DEAD));
  return { right: (dx / length) * power, forward: (-dy / length) * power, run, pull };
}

/** Titik pusat tidak boleh terlalu mepet tepi: ke arah itu harus masih ada ruang untuk lari. */
export const stickOrigin = (x: number, y: number, w: number, h: number): { x: number; y: number } => ({ x: Math.min(w - INSET, Math.max(INSET, x)), y: Math.min(h - INSET, Math.max(INSET, y)) });

/** Wilayah jempol kiri: separuh kiri layar, di bawah papan petunjuk. */
export const inStickZone = (x: number, y: number, w: number, h: number): boolean => x < w * 0.5 && y > h * 0.35;
