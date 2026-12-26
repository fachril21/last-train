import { HALL_CEILING, HALL_DEPTH, PLATFORM_LENGTH, type Platform, type StationPlan } from '../../types.ts';
import { type Batch, Frame, type RGB, WHITE, blend, dim, rgb } from './batch.ts';
import { CONCRETE, DARK, type Kit, SOOT, STEEL, WARM, type WingLayers, tileWall } from './kit.ts';

export interface WingInfo { readonly platforms: readonly Platform[]; readonly isSouth: boolean; readonly isUnder: boolean; readonly isThrough: boolean; readonly isLayang: boolean; readonly y: number; readonly run: number; readonly hasFar: boolean; readonly left: number; readonly right: number }
/** Jarak dunia yang digambar di luar batas stasiun permukaan; sesudahnya pemandangan perjalanan mengambil alih. */
export const OUT_SURFACE = 162;
const GAUGE = 0.55, OUT_UNDER = 90, TUNNEL_HEAD = 3.85, BED = -1.2, WALL = 3.5; // semua tinggi diukur dari lantai peron; plafon terowongan sedalam 4 m tetap di bawah lantai aula
const BALLAST = rgb('#7c756c'), RUST = rgb('#7a5a48'), RAIL = rgb('#c3c7cf');

/** Rentang z dari jarak s sepanjang peron (0 = kaki tangga, negatif = ke arah aula). */
export function span(p: Platform, a: number, b: number): readonly [number, number] {
  return p.wing === 'selatan' ? [p.area.z0 + a, p.area.z0 + b] : [p.area.z1 - b, p.area.z1 - a];
}
/** Ujung rel sisi luar dan sisi aula, dalam jarak s. Sisi aula menembus bila sayap seberang kosong atau relnya layang, kalau tidak berhenti di mulut terowongan di bawah aula. */
function trackEnds(w: WingInfo): { readonly near: number; readonly far: number } {
  const out = w.isUnder ? OUT_UNDER : OUT_SURFACE;
  return { near: w.isThrough ? -w.run - HALL_DEPTH - out : -w.run - 6.8, far: PLATFORM_LENGTH + out };
}
/** Dibaca dari batas stasiun: denah yang disaring untuk kereta lewat harus sama dengan denah lengkap. */
export const opensThrough = (plan: StationPlan, isSouth: boolean): boolean => (isSouth ? plan.bounds.z0 >= plan.hall.z0 : plan.bounds.z1 <= plan.hall.z1);

function rails(b: Batch, w: WingInfo, p: Platform): void {
  const { near, far } = trackEnds(w), y = w.y + BED;
  for (const t of p.tracks) {
    const [z0, z1] = span(p, near, far), bed = w.isUnder ? dim(CONCRETE, 0.42) : w.isLayang ? dim(CONCRETE, 0.8) : BALLAST;
    b.floor(t.x - 1.35, t.x + 1.35, z0, z1, y + 0.03, dim(bed, w.isUnder ? 0.7 : 1));
    if (!w.isUnder) for (const [side, x] of [[-1, t.x - 1.35], [1, t.x + 1.35]] as const) { const e = x + side * 0.4; b.quad(side > 0 ? [e, y - 0.1, z1, e, y - 0.1, z0, x, y + 0.03, z0, x, y + 0.03, z1] : [e, y - 0.1, z0, e, y - 0.1, z1, x, y + 0.03, z1, x, y + 0.03, z0], dim(bed, 0.6), bed); }
    for (const s of [-1, 1]) b.box(t.x + s * GAUGE - 0.035, t.x + s * GAUGE + 0.035, y + 0.08, y + 0.15, z0, z1, w.isUnder ? dim(RAIL, 0.75) : RAIL, 0.35);
    for (let s = near + 1; s < far; s += s > -8 && s < PLATFORM_LENGTH + 12 ? 0.75 : 2.2) { const [a, c] = span(p, s, s + 0.24); b.box(t.x - 1.02, t.x + 1.02, y + 0.03, y + 0.1, a, c, w.isUnder ? dim(CONCRETE, 0.62) : dim(blend(RUST, CONCRETE, 0.6), 0.9), 0.5); }
  }
}

function tunnel(L: WingLayers, k: Kit, w: WingInfo, p: Platform): void {
  const x0 = p.area.x0 - WALL, x1 = p.area.x1 + WALL, { near, far } = trackEnds(w), y = w.y, top = y + TUNNEL_HEAD;
  const walls = (a: number, b: number, lum: number, isTiled: boolean): void => {
    const [z0, z1] = span(p, a, b);
    for (const f of [new Frame(x0, z1, 0, -1), new Frame(x1, z0, 0, 1)]) {
      const len = z1 - z0;
      f.panel(L.base, 0, len, y + BED, y - 0.1, 0, undefined, dim(SOOT, 0.5 * lum), dim(SOOT, lum));
      if (!isTiled) { f.panel(L.base, 0, len, y - 0.1, top, 0, undefined, dim(CONCRETE, 0.5 * lum), dim(CONCRETE, 0.3 * lum)); continue; }
      tileWall(L.tile, f, 0, len, w.y - 0.1, w.y + 1.2, 0, dim(WHITE, 0.5), dim(WHITE, 0.9)); tileWall(L.tile, f, 0, len, w.y + 1.2, w.y + 3.1, 0, dim(WHITE, 0.9), dim(WHITE, 0.72));
      f.panel(L.base, 0, len, y + 3.1, top, 0, undefined, dim(SOOT, 0.8), dim(SOOT, 0.5));
    }
  };
  for (const [a, b, lum] of [[near, 0, 0.14], [0, PLATFORM_LENGTH, 0.22], [PLATFORM_LENGTH, far, 0.14]] as const) { const [z0, z1] = span(p, a, b); L.base.floor(x0, x1, z0, z1, y + BED, dim(CONCRETE, lum)); }
  walls(0, PLATFORM_LENGTH, 1, true);
  for (let s = 0; s > near; s -= 6) walls(Math.max(near, s - 6), s, Math.max(0.12, 0.7 + s / 30), false);
  for (let s = PLATFORM_LENGTH; s < far; s += 10) walls(s, Math.min(far, s + 10), 0.62 * Math.max(0, 1 - (s - PLATFORM_LENGTH + 5) / OUT_UNDER), false);
  tunnelEnds(L, w, p, near, far);
  tunnelTrim(L, k, p, x0, x1);
}
/** Plafon terowongan dengan bukaan di atas tangga, supaya lubang tangga yang dalam tidak terpotong. */
function ceilingAround(L: WingLayers, p: Platform, x0: number, x1: number, z0: number, z1: number, y: number, c: RGB): void {
  let z = z0;
  for (const s of [p.stair, ...(p.far ? [p.far] : [])].filter((r) => r.z0 >= z0 && r.z1 <= z1).sort((a, b) => a.z0 - b.z0)) {
    if (s.z0 > z) L.roof.ceil(x0, x1, z, s.z0, y, c);
    L.roof.ceil(x0, s.x0, s.z0, s.z1, y, c); L.roof.ceil(s.x1, x1, s.z0, s.z1, y, c); z = s.z1;
  }
  if (z < z1) L.roof.ceil(x0, x1, z, z1, y, c);
}
function tunnelEnds(L: WingLayers, w: WingInfo, p: Platform, near: number, far: number): void {
  const x0 = p.area.x0 - WALL, x1 = p.area.x1 + WALL, black: RGB = [0.004, 0.004, 0.008];
  for (const s of [near, far]) { const z = span(p, s, s)[0], isMax = (s === far) === w.isSouth, f = isMax ? new Frame(x1, z, -1, 0) : new Frame(x0, z, 1, 0); f.panel(L.base, 0, x1 - x0, w.y + BED, w.y + TUNNEL_HEAD, 0, undefined, black); }
  for (const [a, b, lum] of [[near, 0, 0.2], [PLATFORM_LENGTH, far, 0.12]] as const) { const [z0, z1] = span(p, a, b); ceilingAround(L, p, x0, x1, z0, z1, w.y + TUNNEL_HEAD, dim(CONCRETE, lum)); }
  for (let s = PLATFORM_LENGTH + 6; s < far - 15; s += 12) for (const f of [new Frame(x0 + 0.02, span(p, s, s)[0], 0, -1), new Frame(x1 - 0.02, span(p, s, s)[0], 0, 1)]) f.panel(L.base, 0, 0.7, w.y + 1.9, w.y + 2.05, 0, undefined, dim(WARM, 1.3 * (1 - s / (far + 20))));
}
/** Papan nama stasiun di dinding seberang rel, pita warna jalur, pipa. */
function tunnelTrim(L: WingLayers, k: Kit, p: Platform, x0: number, x1: number): void {
  const [z0, z1] = span(p, 0, PLATFORM_LENGTH), color = rgb(p.service.line.color), y = p.y;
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

function yard(L: WingLayers, w: WingInfo, k: Kit): void {
  const p = w.platforms[0]!, area = k.plan.hall, { near, far } = trackEnds(w), y = w.y + BED - 0.1, gravel = rgb('#8a857b');
  const [a, b] = span(p, near, far);
  for (let z = a; z < b; z += 20) L.base.floor(w.left, w.right, z, Math.min(b, z + 20), y, gravel);
  const [c, d] = span(p, near, PLATFORM_LENGTH + (w.hasFar ? w.run + HALL_DEPTH : 0));
  if (w.left > area.x0) L.base.floor(area.x0, w.left, c, d, y, dim(gravel, 0.86));
  if (w.right < area.x1) L.base.floor(w.right, area.x1, c, d, y, dim(gravel, 0.86));
  if (!w.isThrough) portal(L, w, near);
  for (const x of [w.left - 0.4, w.right + 0.2]) { const [e, f] = span(p, -w.run, far); L.base.box(x, x + 0.2, y, y + 1.3, e, f, CONCRETE, 0.55); for (let z = e; z < f; z += 3) L.base.box(x + 0.06, x + 0.14, y + 1.3, y + 2.3, z, z + 0.08, STEEL); L.base.box(x + 0.06, x + 0.14, y + 2.24, y + 2.3, e, f, STEEL); L.base.box(x + 0.06, x + 0.14, y + 1.75, y + 1.8, e, f, STEEL); }
  // Aula di atas rel bertumpu pada tiang di antara jalur.
  for (const h of k.plan.halls) if (h !== k.plan.hall || w.isThrough) for (const x of [...w.platforms.map((q) => q.area.x0 - 4), w.right]) for (const z of [h.z0 + 0.3, h.z1 - 1]) if ((h.z0 >= HALL_DEPTH) === w.isSouth || h === k.plan.hall) L.base.box(x - 0.35, x + 0.35, y, -1.1, z, z + 0.7, CONCRETE, 0.5);
}
/** Mulut gelap di bawah aula. */
function portal(L: WingLayers, w: WingInfo, near: number): void {
  const p = w.platforms[0]!, z = span(p, near, near)[0], f = w.isSouth ? new Frame(w.left, z, 1, 0) : new Frame(w.right, z, -1, 0);
  f.panel(L.base, 0, w.right - w.left, w.y + BED - 0.1, -0.4, 0, undefined, [0.006, 0.006, 0.012]);
}

const SLAB = 1.05, PARAPET = 1.25, PIER_STEP = 14;
/** Jalan layang: lantai beton, tembok tepi, balok, dan tiang. Di sebelah tangga lantainya berlubang selebar peron. */
function viaduct(L: WingLayers, k: Kit, w: WingInfo): void {
  const { near, far } = trackEnds(w), top = w.y + BED, low = top - SLAB, under = dim(CONCRETE, 0.45), p = w.platforms[0]!, [z0, z1] = span(p, near, far), x0 = w.left - 0.4, x1 = w.right + 0.4;
  const holes = [p.stair, ...(p.far ? [p.far] : [])].sort((a, b) => a.z0 - b.z0), slab = (a: number, b: number, c: number, d: number): void => { if (d - c < 0.01) return; for (let z = c; z < d; z += 24) L.base.floor(a, b, z, Math.min(d, z + 24), top, dim(CONCRETE, 0.72)); L.base.ceil(a, b, c, d, low, under); };
  let z = z0;
  for (const h of [...holes, { z0: z1, z1 }]) {
    slab(x0, x1, z, h.z0);
    if (h.z1 > h.z0) { let x = x0; for (const q of w.platforms) { slab(x, q.area.x0, h.z0, h.z1); x = q.area.x1; } slab(x, x1, h.z0, h.z1); }
    z = h.z1;
  }
  for (const x of [x0, x1 - 0.2]) { L.base.box(x, x + 0.2, low, top + PARAPET, z0, z1, CONCRETE, 0.8); L.base.box(x - 0.04, x + 0.24, top + PARAPET, top + PARAPET + 0.1, z0, z1, STEEL); }
  const blocked = (a: number): boolean => [...k.plan.halls, ...holes].some((h) => a > h.z0 - 1.2 && a < h.z1 + 1.2);
  for (let a = z0 + 6; a < z1; a += PIER_STEP) {
    if (blocked(a)) continue;
    L.base.box(x0 + 0.3, x1 - 0.3, low - 0.7, low, a - 0.6, a + 0.6, dim(CONCRETE, 0.85), 0.8, true);
    for (const x of [...w.platforms.map((q) => q.area.x0 - 4), w.right]) L.base.box(x - 0.5, x + 0.5, -0.03, low - 0.7, a - 0.5, a + 0.5, CONCRETE, 0.6);
  }
}

/** Deret toko di kolong rel, di seberang jendela aula. */
function underpass(L: WingLayers, k: Kit, w: WingInfo): void {
  const [z] = span(w.platforms[0]!, 0, 0), top = w.y + BED - SLAB, f = w.isSouth ? new Frame(w.right, z, -1, 0) : new Frame(w.left, z, 1, 0), width = w.right - w.left, n = Math.floor(width / 5.6), gap = width / n;
  f.panel(L.base, 0, width, 0, top, 0, undefined, dim(CONCRETE, 0.5), dim(CONCRETE, 0.7));
  for (let i = 0; i < n; i++) {
    const u = gap * i + gap / 2, shop = (i * 3 + k.plan.seed) % 8;
    f.box(L.base, u - 2.5, u + 2.5, 0, 3.4, -0.12, 0, DARK, 0.8); f.panel(L.lit, u - 2.35, u + 2.35, 0.25, 2.5, -0.13, k.atlas.uv(`isi:${shop}`), [0.95, 0.95, 0.95], [1.1, 1.1, 1.1]); f.panel(L.lit, u - 2.35, u + 2.35, 2.55, 3.35, -0.13, k.atlas.uv(`toko:${shop}`), [1.1, 1.1, 1.1]);
  }
}

/** Tiang dan kabel listrik aliran atas. */
function wires(b: Batch, w: WingInfo, k: Kit): void {
  const p = w.platforms[0]!, ends = trackEnds(w), far = ends.far, near = w.isThrough ? ends.near : -w.run, [z0, z1] = span(p, near, far), y = w.y + 4.07, dark = rgb('#3a3f4c');
  const xs = w.platforms.flatMap((q) => q.tracks.map((t) => t.x));
  for (const x of xs) { b.box(x - 0.012, x + 0.012, y, y + 0.03, z0, z1, dark, 1, true); b.box(x - 0.012, x + 0.012, y + 0.75, y + 0.78, z0, z1, dark, 1, true); for (let z = z0 + 4; z < z1; z += 8) b.box(x - 0.01, x + 0.01, y, y + 0.76, z, z + 0.02, dark, 1); }
  for (let s = 8 - 20 * Math.floor((8 - near) / 20); s < far; s += 20) {
    const [a] = span(p, s, s);
    if (w.y < HALL_CEILING && k.plan.halls.some((h) => a > h.z0 - 0.6 && a < h.z1 + 0.6)) continue; // tiangnya akan menembus lantai aula
    if (s < 0 && s > -w.run - HALL_DEPTH) continue;
    for (const [i, x] of [...w.platforms.map((q) => q.area.x0 - 4), w.right].entries()) {
      b.box(x - 0.13, x + 0.13, w.y + BED, w.y + 6, a - 0.13, a + 0.13, STEEL, 0.5);
      const l = i === 0 ? x : x - 2.6, r = i === w.platforms.length ? x : x + 2.6;
      b.box(l, r, w.y + 5.1, w.y + 5.2, a - 0.05, a + 0.05, STEEL, 0.8, true); b.box(l, r, w.y + 5.62, w.y + 5.68, a - 0.04, a + 0.04, STEEL, 0.8, true);
    }
  }
}

export function buildTracks(L: WingLayers, k: Kit, w: WingInfo): void {
  for (const p of w.platforms) { rails(L.base, w, p); if (w.isUnder) tunnel(L, k, w, p); }
  if (w.isUnder) return;
  if (w.isLayang) { viaduct(L, k, w); underpass(L, k, w); } else yard(L, w, k);
  wires(L.base, w, k);
}
export const TUNNEL = { head: TUNNEL_HEAD, wall: WALL, bed: BED } as const;
