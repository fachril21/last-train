import { HALL_DEPTH, PLATFORM_LENGTH, PLATFORM_Y, STAIR_LENGTH, TRACK_BED_Y, type Platform, type Rect, type StationPlan } from '../../types.ts';
import { type Batch, Frame, type RGB, WHITE, blend, dim, rgb } from './batch.ts';
import { CONCRETE, DARK, type Kit, SOOT, STEEL, WARM, type WingLayers, tileWall } from './kit.ts';

export interface WingInfo { readonly platforms: readonly Platform[]; readonly isSouth: boolean; readonly isUnder: boolean; readonly isThrough: boolean; readonly left: number; readonly right: number }
/** Jarak dunia yang digambar di luar batas stasiun permukaan; sesudahnya pemandangan perjalanan mengambil alih. */
export const OUT_SURFACE = 162;
const GAUGE = 0.55, OUT_UNDER = 90, TUNNEL_TOP = -1, WALL = 3.5;
const BALLAST = rgb('#7c756c'), RUST = rgb('#7a5a48'), RAIL = rgb('#c3c7cf');

/** Rentang z dari jarak s sepanjang peron (0 = kaki tangga, negatif = ke arah aula). */
export function span(p: Platform, a: number, b: number): readonly [number, number] {
  return p.wing === 'selatan' ? [p.area.z0 + a, p.area.z0 + b] : [p.area.z1 - b, p.area.z1 - a];
}
/** Ujung rel sisi luar dan sisi aula, dalam jarak s. Sisi aula menembus bila sayap seberang kosong, kalau tidak berhenti di mulut terowongan di bawah aula. */
export function trackEnds(isUnder: boolean, isThrough: boolean): { readonly near: number; readonly far: number } {
  const out = isUnder ? OUT_UNDER : OUT_SURFACE;
  return { near: isThrough ? -STAIR_LENGTH - HALL_DEPTH - out : -STAIR_LENGTH - 6.8, far: PLATFORM_LENGTH + out };
}
/** Dibaca dari batas stasiun: denah yang disaring untuk kereta lewat harus sama dengan denah lengkap. */
export const opensThrough = (plan: StationPlan, isSouth: boolean): boolean => (isSouth ? plan.bounds.z0 >= plan.hall.z0 : plan.bounds.z1 <= plan.hall.z1);

function rails(b: Batch, w: WingInfo, p: Platform): void {
  const { near, far } = trackEnds(w.isUnder, w.isThrough), y = TRACK_BED_Y;
  for (const t of p.tracks) {
    const [z0, z1] = span(p, near, far), bed = w.isUnder ? dim(CONCRETE, 0.42) : BALLAST;
    b.floor(t.x - 1.35, t.x + 1.35, z0, z1, y + 0.03, dim(bed, w.isUnder ? 0.7 : 1));
    if (!w.isUnder) for (const [side, x] of [[-1, t.x - 1.35], [1, t.x + 1.35]] as const) { const e = x + side * 0.4; b.quad(side > 0 ? [e, y - 0.1, z1, e, y - 0.1, z0, x, y + 0.03, z0, x, y + 0.03, z1] : [e, y - 0.1, z0, e, y - 0.1, z1, x, y + 0.03, z1, x, y + 0.03, z0], dim(bed, 0.6), bed); }
    for (const s of [-1, 1]) b.box(t.x + s * GAUGE - 0.035, t.x + s * GAUGE + 0.035, y + 0.08, y + 0.15, z0, z1, w.isUnder ? dim(RAIL, 0.75) : RAIL, 0.35);
    for (let s = near + 1; s < far; s += s > -8 && s < PLATFORM_LENGTH + 25 ? 0.75 : 2.2) { const [a, c] = span(p, s, s + 0.24); b.box(t.x - 1.02, t.x + 1.02, y + 0.03, y + 0.1, a, c, w.isUnder ? dim(CONCRETE, 0.62) : dim(blend(RUST, CONCRETE, 0.6), 0.9), 0.5); }
  }
}

function tunnel(L: WingLayers, k: Kit, w: WingInfo, p: Platform): void {
  const x0 = p.area.x0 - WALL, x1 = p.area.x1 + WALL, { near, far } = trackEnds(true, w.isThrough);
  const walls = (a: number, b: number, lum: number, isTiled: boolean): void => {
    const [z0, z1] = span(p, a, b);
    for (const f of [new Frame(x0, z1, 0, -1), new Frame(x1, z0, 0, 1)]) {
      const len = z1 - z0;
      f.panel(L.base, 0, len, TRACK_BED_Y, PLATFORM_Y - 0.1, 0, undefined, dim(SOOT, 0.5 * lum), dim(SOOT, lum));
      if (!isTiled) { f.panel(L.base, 0, len, PLATFORM_Y - 0.1, TUNNEL_TOP, 0, undefined, dim(CONCRETE, 0.5 * lum), dim(CONCRETE, 0.3 * lum)); continue; }
      tileWall(L.tile, f, 0, len, PLATFORM_Y - 0.1, PLATFORM_Y + 1.2, 0, dim(WHITE, 0.5), dim(WHITE, 0.9)); tileWall(L.tile, f, 0, len, PLATFORM_Y + 1.2, PLATFORM_Y + 3.1, 0, dim(WHITE, 0.9), dim(WHITE, 0.72));
      f.panel(L.base, 0, len, PLATFORM_Y + 3.1, TUNNEL_TOP, 0, undefined, dim(SOOT, 0.8), dim(SOOT, 0.5));
    }
  };
  for (const [a, b, lum] of [[near, 0, 0.14], [0, PLATFORM_LENGTH, 0.22], [PLATFORM_LENGTH, far, 0.14]] as const) { const [z0, z1] = span(p, a, b); L.base.floor(x0, x1, z0, z1, TRACK_BED_Y, dim(CONCRETE, lum)); }
  walls(0, PLATFORM_LENGTH, 1, true);
  for (let s = 0; s > near; s -= 6) walls(Math.max(near, s - 6), s, Math.max(0.12, 0.7 + s / 30), false);
  for (let s = PLATFORM_LENGTH; s < far; s += 10) walls(s, s + 10, 0.62 * Math.max(0, 1 - (s - PLATFORM_LENGTH + 5) / OUT_UNDER), false);
  tunnelEnds(L, w, p, near, far);
  tunnelTrim(L, k, p, x0, x1);
}
function tunnelEnds(L: WingLayers, w: WingInfo, p: Platform, near: number, far: number): void {
  const x0 = p.area.x0 - WALL, x1 = p.area.x1 + WALL, black: RGB = [0.004, 0.004, 0.008];
  for (const s of [near, far]) { const z = span(p, s, s)[0], isMax = (s === far) === w.isSouth, f = isMax ? new Frame(x1, z, -1, 0) : new Frame(x0, z, 1, 0); f.panel(L.base, 0, x1 - x0, TRACK_BED_Y, 0, 0, undefined, black); }
  for (const [a, b, lum] of [[near, 0, 0.2], [PLATFORM_LENGTH, far, 0.12]] as const) { const [z0, z1] = span(p, a, b); L.roof.ceil(x0, x1, z0, z1, TUNNEL_TOP, dim(CONCRETE, lum)); }
  for (let s = PLATFORM_LENGTH + 6; s < far - 15; s += 12) for (const f of [new Frame(x0 + 0.02, span(p, s, s)[0], 0, -1), new Frame(x1 - 0.02, span(p, s, s)[0], 0, 1)]) f.panel(L.base, 0, 0.7, PLATFORM_Y + 1.9, PLATFORM_Y + 2.05, 0, undefined, dim(WARM, 1.3 * (1 - s / (far + 20))));
}
/** Papan nama stasiun di dinding seberang rel, pita warna jalur, pipa. */
function tunnelTrim(L: WingLayers, k: Kit, p: Platform, x0: number, x1: number): void {
  const [z0, z1] = span(p, 0, PLATFORM_LENGTH), color = rgb(p.service.line.color), y = PLATFORM_Y;
  for (const [f, sx] of [[new Frame(x0, z1, 0, -1), 1], [new Frame(x1, z0, 0, 1), -1]] as const) {
    f.panel(L.base, 0, PLATFORM_LENGTH, y + 1.0, y + 1.2, -0.015, undefined, color); f.panel(L.base, 0, PLATFORM_LENGTH, y + 2.72, y + 2.8, -0.015, undefined, k.accent);
    for (let u = 6; u < PLATFORM_LENGTH - 4; u += 14.4) {
      f.box(L.base, u - 0.06, u + 4.06, y + 1.38, y + 2.68, -0.06, 0, DARK, 1, true); f.panel(L.base, u, u + 4, y + 1.44, y + 2.62, -0.065, k.atlas.uv(`nama:${p.service.id}`), [1.08, 1.08, 1.08]);
      for (const i of [0, 1]) { const a = u + 5.4 + i * 2.6; f.box(L.base, a, a + 1.7, y + 1.36, y + 2.68, -0.05, 0, DARK, 1); f.panel(L.base, a + 0.05, a + 1.65, y + 1.41, y + 2.63, -0.055, k.atlas.uv(`iklan:${(Math.round(u / 14.4) * 2 + i + (sx > 0 ? 0 : 5) + p.tracks[0].number) % 8}`), [0.95, 0.95, 0.95]); }
    }
    const bx = sx > 0 ? x0 : x1;
    for (const [i, c] of ['#6d7383', '#8d5a3a', '#4d5566'].entries()) { const a = bx + sx * 0.05, r = 0.1 + i * 0.02; L.base.box(Math.min(a, a + sx * r), Math.max(a, a + sx * r), y + 3.22 + i * 0.22, y + 3.34 + i * 0.22, z0, z1, rgb(c), 0.6, true); }
  }
}

function yard(L: WingLayers, w: WingInfo, area: Rect): void {
  const p = w.platforms[0]!, { near, far } = trackEnds(false, w.isThrough), y = TRACK_BED_Y - 0.1, gravel = rgb('#8a857b');
  const [a, b] = span(p, near, far);
  for (let z = a; z < b; z += 20) L.base.floor(w.left, w.right, z, Math.min(b, z + 20), y, gravel);
  const [c, d] = span(p, near, PLATFORM_LENGTH);
  if (w.left > area.x0) L.base.floor(area.x0, w.left, c, d, y, dim(gravel, 0.86));
  if (w.right < area.x1) L.base.floor(w.right, area.x1, c, d, y, dim(gravel, 0.86));
  if (!w.isThrough) portal(L, w, near);
  for (const x of [w.left - 0.4, w.right + 0.2]) { const [e, f] = span(p, -STAIR_LENGTH, far); L.base.box(x, x + 0.2, y, y + 1.3, e, f, CONCRETE, 0.55); for (let z = e; z < f; z += 3) L.base.box(x + 0.06, x + 0.14, y + 1.3, y + 2.3, z, z + 0.08, STEEL); L.base.box(x + 0.06, x + 0.14, y + 2.24, y + 2.3, e, f, STEEL); L.base.box(x + 0.06, x + 0.14, y + 1.75, y + 1.8, e, f, STEEL); }
}
/** Mulut gelap di bawah aula. */
function portal(L: WingLayers, w: WingInfo, near: number): void {
  const p = w.platforms[0]!, z = span(p, near, near)[0], f = w.isSouth ? new Frame(w.left, z, 1, 0) : new Frame(w.right, z, -1, 0);
  f.panel(L.base, 0, w.right - w.left, TRACK_BED_Y - 0.1, -0.4, 0, undefined, [0.006, 0.006, 0.012]);
}

/** Tiang dan kabel listrik aliran atas. */
function wires(b: Batch, w: WingInfo): void {
  const p = w.platforms[0]!, ends = trackEnds(false, w.isThrough), far = ends.far, near = w.isThrough ? ends.near : -STAIR_LENGTH, [z0, z1] = span(p, near, far), y = -0.93, dark = rgb('#3a3f4c');
  const xs = w.platforms.flatMap((q) => q.tracks.map((t) => t.x));
  for (const x of xs) { b.box(x - 0.012, x + 0.012, y, y + 0.03, z0, z1, dark, 1, true); b.box(x - 0.012, x + 0.012, y + 0.75, y + 0.78, z0, z1, dark, 1, true); for (let z = z0 + 4; z < z1; z += 8) b.box(x - 0.01, x + 0.01, y, y + 0.76, z, z + 0.02, dark, 1); }
  const spots = [];
  for (let s = 8; s < far; s += 20) { spots.push(s); if (w.isThrough && s < OUT_SURFACE) spots.push(-STAIR_LENGTH - HALL_DEPTH - s); }
  for (const s of spots) {
    const [a] = span(p, s, s);
    for (const [i, x] of [...w.platforms.map((q) => q.area.x0 - 4), w.right].entries()) {
      b.box(x - 0.13, x + 0.13, TRACK_BED_Y, 1, a - 0.13, a + 0.13, STEEL, 0.5);
      const l = i === 0 ? x : x - 2.6, r = i === w.platforms.length ? x : x + 2.6;
      b.box(l, r, 0.1, 0.2, a - 0.05, a + 0.05, STEEL, 0.8, true); b.box(l, r, 0.62, 0.68, a - 0.04, a + 0.04, STEEL, 0.8, true);
    }
  }
}

export function buildTracks(L: WingLayers, k: Kit, wing: WingInfo): void {
  const w = { ...wing, isThrough: opensThrough(k.plan, wing.isSouth) };
  for (const p of w.platforms) { rails(L.base, w, p); if (w.isUnder) tunnel(L, k, w, p); }
  if (!w.isUnder) { yard(L, w, k.plan.hall); wires(L.base, w); }
}
export const TUNNEL = { top: TUNNEL_TOP, wall: WALL } as const;
