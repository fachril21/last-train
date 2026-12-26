import { ISLAND_WIDTH, STAIR_WIDTH, type Platform, type Rect } from '../../types.ts';
import { type Batch, Frame, type RGB, WHITE, blend, dim, rgb } from './batch.ts';
import { CONCRETE, DARK, type Kit, LAMP, STAIR_HEAD, STEEL, type WingLayers, barrier, drawSign, tactile, tileUv, tileWall } from './kit.ts';
import type { Mouth } from './lorong.ts';
import { TUNNEL } from './tracks.ts';

const STEPS_PER_METER = 5.6, LANE = 2.6, SIDE = (ISLAND_WIDTH - STAIR_WIDTH) / 2, SKIN = STAIR_HEAD + 0.25;

/** Satu tangga dari ujung bawah ke ujung atas. f: kerangka di ujung bawah menghadap keluar, u 0..4 lebar tangga, d masuk sambil naik. */
interface Flight { readonly p: Platform; readonly m: Mouth; readonly f: Frame; readonly foot: Frame; readonly low: number; readonly run: number; readonly rise: number }
const frameAt = (r: Rect, z: number): Frame => (z === r.z1 ? new Frame(r.x0, r.z1, 1, 0) : new Frame(r.x1, r.z0, -1, 0));

function flightOf(m: Mouth): Flight {
  const { p, rect } = m, other = m.z === rect.z0 ? rect.z1 : rect.z0; // other: ujung yang menempel di peron
  return { p, m, f: frameAt(rect, p.y < 0 ? other : m.z), foot: frameAt(rect, other), low: Math.min(0, p.y), run: rect.z1 - rect.z0, rise: Math.abs(p.y) };
}
const heightAt = (t: Flight, d: number): number => t.low + (t.rise * d) / t.run;

function steps(b: Batch, k: Kit, t: Flight): void {
  const { f, low, run: length } = t, n = Math.round(t.rise * STEPS_PER_METER), run = length / n, rise = t.rise / n, stone = rgb('#b9b3a8'), metal = rgb('#59606e');
  for (let i = 0; i < n; i++) {
    const d = i * run, y0 = low + i * rise - rise / 2, y1 = y0 + rise, bottom = i === 0 ? low : y0;
    const lane = (u0: number, u1: number, c: RGB, nose: RGB) => {
      f.panel(b, u0, u1, bottom, y1, d, undefined, dim(c, 0.5), dim(c, 0.68)); f.floor(b, u0, u1, d, d + 0.07, y1, nose); f.floor(b, u0, u1, d + 0.07, d + run, y1, dim(c, i % 2 ? 1 : 0.94));
    };
    lane(0, LANE, stone, i === 0 || i === n - 1 ? rgb('#f0c02a') : dim(k.deep, 1.3));
    lane(LANE + 0.1, STAIR_WIDTH, metal, rgb('#f0c02a'));
    for (let u = LANE + 0.2; u < 3.95; u += 0.4) f.floor(b, u, u + 0.1, d + 0.09, d + run - 0.02, y1 + 0.004, dim(metal, 1.5)); // alur eskalator
  }
}

/** Dinding miring satu sisi. isLeft: dinding di u kecil yang menghadap ke u besar. */
function slopeWall(b: Batch, t: Flight, u: number, isLeft: boolean, h0: number, h1: number, bottom: RGB, top: RGB, tiled: boolean): void {
  const N = 5, span = t.run / N;
  for (let i = 0; i < N; i++) {
    const da = i * span, db = da + span, [ax, az] = t.f.at(u, isLeft ? da : db), [bx, bz] = t.f.at(u, isLeft ? db : da), ya = heightAt(t, isLeft ? da : db), yb = heightAt(t, isLeft ? db : da);
    const n = [ax, ya + h0, az, bx, yb + h0, bz, bx, yb + h1, bz, ax, ya + h1, az];
    if (tiled) b.quad(n, bottom, top, tileUv(da, db, ya + h0, ya + h1)); else b.quad(n, bottom, top);
  }
}

function rails(b: Batch, k: Kit, t: Flight): void {
  const seg = (u0: number, u1: number, h: number, thick: number, c: RGB) => {
    const [ax, az] = t.f.at(u0, 0), [bx, bz] = t.f.at(u1, t.run);
    b.slope(Math.min(ax, bx), Math.max(ax, bx), az, t.low + h, bz, t.low + t.rise + h, thick, c);
  };
  for (const h of [0.62, 0.88]) { seg(0.03, 0.09, h, 0.055, STEEL); seg(LANE - 0.09, LANE - 0.03, h, 0.055, STEEL); }
  seg(LANE, LANE + 0.1, -0.1, 0.98, rgb('#aeb7c4')); seg(LANE - 0.02, LANE + 0.12, 0.88, 0.08, DARK); seg(3.88, 4, -0.1, 0.98, rgb('#aeb7c4')); seg(3.86, 4, 0.88, 0.08, DARK);
  seg(LANE - 0.01, LANE + 0.11, 0.2, 0.05, k.accent);
}

const at = (t: Flight, u: number, d: number, h: number): number[] => { const [x, z] = t.f.at(u, d); return [x, heightAt(t, d) + h, z]; };

function shaft(L: WingLayers, k: Kit, t: Flight): void {
  for (const isLeft of [true, false]) {
    const u = isLeft ? 0 : STAIR_WIDTH;
    slopeWall(L.tile, t, u, isLeft, -0.1, 1.1, dim(WHITE, 0.55), dim(WHITE, 0.88), true); slopeWall(L.tile, t, u, isLeft, 1.1, STAIR_HEAD + 0.2, dim(WHITE, 0.92), dim(WHITE, 0.74), true);
    slopeWall(L.lit, t, u + (isLeft ? 0.015 : -0.015), isLeft, 1.18, 1.3, k.accent, k.accent, false);
  }
  const cream = rgb('#d8d3c8'), strip = (u0: number, u1: number, d0: number, d1: number, h: number, a: RGB, b: RGB = a) => L.roofLit.quad([...at(t, u1, d0, h), ...at(t, u0, d0, h), ...at(t, u0, d1, h), ...at(t, u1, d1, h)], a, b);
  strip(0, 4, 0, t.run, STAIR_HEAD, dim(cream, 0.6), dim(cream, 0.75));
  for (let d = 0.7; d < t.run - 0.4; d += 1.5) strip(0.6, 3.4, d, d + 0.22, STAIR_HEAD - 0.02, LAMP);
}

/** Rumah tangga di peron: muka berubin selebar peron, sisi luar, dan papan pindah jalur. */
function house(L: WingLayers, k: Kit, t: Flight, isUnder: boolean): void {
  const { p, foot: f } = t, y = p.y, top = y + (isUnder ? TUNNEL.head : 3.45), open = y + STAIR_HEAD, color = rgb(p.service.line.color);
  for (const [u0, u1] of [[-SIDE, 0], [STAIR_WIDTH, STAIR_WIDTH + SIDE]] as const) {
    tileWall(L.tile, f, u0, u1, y, y + 1.2, 0, dim(WHITE, 0.6), dim(WHITE, 0.95)); tileWall(L.tile, f, u0, u1, y + 1.2, top, 0, dim(WHITE, 0.95), dim(WHITE, 0.8));
    f.box(L.base, u0, u1, y, y + 0.14, -0.04, 0, DARK);
    f.box(L.lit, u0 + 0.48, u1 - 0.48, y + 0.98, y + 2.5, -0.07, 0, DARK); f.panel(L.lit, u0 + 0.53, u1 - 0.53, y + 1.03, y + 2.45, -0.075, k.atlas.uv(`iklan:${(p.tracks[0].number + (u0 < 0 ? 0 : 3)) % 8}`), [1.1, 1.1, 1.1]);
  }
  tileWall(L.tile, f, 0, STAIR_WIDTH, open, top, 0, dim(WHITE, 0.85));
  f.box(L.lit, -SIDE, STAIR_WIDTH + SIDE, open - 0.02, open + 0.12, -0.06, 0, color, 0.9, true);
  for (const s of k.signs) if (s.mouth === t.m && (s.at === 'tangga' || (s.at === 'pagar' && s.hall === null))) drawSign(L.lit, k.atlas, s);
}
/** Sisi luar rumah tangga, terlihat dari peron sebelah. Tangga ke bawah: tertutup sampai atap. Tangga layang: hanya tembok tepi. */
function sides(L: WingLayers, k: Kit, t: Flight, isUnder: boolean): void {
  const { p, run } = t, { x0, x1 } = p.area, { z0, z1 } = t.m.rect, y = p.y, bed = y + TUNNEL.bed, top = y + (isUnder ? TUNNEL.head : p.y > 0 ? 1.1 : 3.45);
  for (const f of [new Frame(x0, z0, 0, 1), new Frame(x1, z1, 0, -1)]) { f.panel(L.base, 0, run, bed, y, 0, undefined, dim(CONCRETE, 0.3), dim(CONCRETE, 0.5)); tileWall(L.tile, f, 0, run, y, Math.min(top, y + 1.3), 0, dim(WHITE, 0.4), dim(WHITE, 0.72)); if (top > y + 1.3) tileWall(L.tile, f, 0, run, y + 1.3, top, 0, dim(WHITE, 0.72), dim(WHITE, 0.6)); }
  if (p.y < 0) { frameAt(t.m.rect, t.m.z).panel(L.base, -SIDE, STAIR_WIDTH + SIDE, bed, -0.4, 0, undefined, dim(CONCRETE, 0.4)); return; }
  // Atap datar menutup lubang; kulit tangga dan kolongnya terlihat dari jendela aula dan dari jalan.
  const c = blend(rgb('#c4beb2'), k.accent, 0.12);
  L.roof.box(x0, x1, y + 3.3, y + 3.45, z0, z1, dim(k.deep, 1.2), 0.8, true);
  for (const [a, b] of [[x0, t.m.rect.x0 - 0.2], [t.m.rect.x1 + 0.2, x1]] as const) L.base.floor(a, b, z0, z1, y, dim(CONCRETE, 0.8));
  for (const x of [x0, x1 - 0.14]) for (let z = z0; z < z1; z += 3.4) L.base.box(x, x + 0.14, y + 1.1, y + 3.3, z, z + 0.14, STEEL);
  for (const [u, isLeft] of [[-0.2, false], [4.2, true]] as const) slopeWall(L.base, t, u, isLeft, -0.6, SKIN, dim(c, 0.5), dim(c, 0.85), false);
  L.base.quad([...at(t, 4.2, 0, -0.6), ...at(t, -0.2, 0, -0.6), ...at(t, -0.2, run, -0.6), ...at(t, 4.2, run, -0.6)], dim(c, 0.35), dim(c, 0.5));
}
/** Kulit luar tangga ke bawah, terlihat dari jendela aula, dan dari peron sebelah kalau relnya terbuka. */
function outerSkin(L: WingLayers, k: Kit, t: Flight, isUnder: boolean): void {
  const c = blend(rgb('#c4beb2'), k.accent, 0.12), roof = dim(k.deep, 1.2), { p, m } = t, skin = isUnder ? L.top : L.base;
  skin.quad([...at(t, -0.2, 0, SKIN), ...at(t, 4.2, 0, SKIN), ...at(t, 4.2, t.run, SKIN), ...at(t, -0.2, t.run, SKIN)], roof, dim(roof, 1.3));
  slopeWall(skin, t, -0.2, false, 0.2, SKIN, dim(c, 0.6), c, false); slopeWall(skin, t, 4.2, true, 0.2, SKIN, dim(c, 0.6), c, false);
  if (!isUnder) for (const [a, b] of [[p.area.x0, p.stair.x0], [p.stair.x1, p.area.x1]] as const) skin.floor(a, b, m.rect.z0, m.rect.z1, p.y + 3.46, dim(CONCRETE, 0.8));
}

export function buildStairs(L: WingLayers, k: Kit, p: Platform): void {
  const isUnder = p.service.line.underground;
  for (const m of k.mouths.filter((e) => e.p === p)) {
    const t = flightOf(m);
    steps(L.lit, k, t); rails(L.lit, k, t); shaft(L, k, t); house(L, k, t, isUnder); sides(L, k, t, isUnder);
    if (p.y < 0 && !k.plan.enclosed) outerSkin(L, k, t, isUnder);
    if (m.isClosed) barrier(L.lit, t.foot, p.y);
    tactile(L.tactile, 'x', m.rect.x0, m.rect.x1, t.foot.at(0, -0.5)[1], p.y, 1);
  }
}
