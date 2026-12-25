import { ISLAND_WIDTH, PLATFORM_Y, STAIR_LENGTH, STAIR_WIDTH, type Platform } from '../../types.ts';
import { type Batch, Frame, type RGB, WHITE, blend, dim, rgb } from './batch.ts';
import { CONCRETE, DARK, type Kit, LAMP, STAIR_HEAD, STEEL, type WingLayers, signBody, signFace, signWidth, tactile, tileUv, tileWall } from './kit.ts';

const STEPS = 28, LANE = 2.6, SIDE = (ISLAND_WIDTH - STAIR_WIDTH) / 2, UNDER_CEILING = -1;
const heightAt = (d: number): number => PLATFORM_Y - PLATFORM_Y * (d / STAIR_LENGTH);

/** Kerangka di kaki tangga, menghadap peron: u 0..4 lebar tangga, d 0..10 masuk ke arah aula. */
export function stairFrame(p: Platform): Frame {
  return p.wing === 'selatan' ? new Frame(p.stair.x0, p.stair.z1, 1, 0) : new Frame(p.stair.x1, p.stair.z0, -1, 0);
}

function steps(b: Batch, k: Kit, f: Frame): void {
  const run = STAIR_LENGTH / STEPS, rise = -PLATFORM_Y / STEPS, stone = rgb('#b9b3a8'), metal = rgb('#59606e');
  for (let i = 0; i < STEPS; i++) {
    const d = i * run, y0 = PLATFORM_Y + i * rise - rise / 2, y1 = y0 + rise, low = i === 0 ? PLATFORM_Y : y0;
    const lane = (u0: number, u1: number, c: RGB, nose: RGB) => {
      f.panel(b, u0, u1, low, y1, d, undefined, dim(c, 0.5), dim(c, 0.68)); f.floor(b, u0, u1, d, d + 0.07, y1, nose); f.floor(b, u0, u1, d + 0.07, d + run, y1, dim(c, i % 2 ? 1 : 0.94));
    };
    lane(0, LANE, stone, i === 0 || i === STEPS - 1 ? rgb('#f0c02a') : dim(k.deep, 1.3));
    lane(LANE + 0.1, STAIR_WIDTH, metal, rgb('#f0c02a'));
    for (let u = LANE + 0.2; u < 3.95; u += 0.2) f.floor(b, u, u + 0.06, d + 0.09, d + run - 0.02, y1 + 0.004, dim(metal, 1.5)); // alur eskalator
  }
}

/** Dinding miring satu sisi. isLeft: dinding di u kecil yang menghadap ke u besar. */
function slopeWall(b: Batch, f: Frame, u: number, isLeft: boolean, h0: number, h1: number, bottom: RGB, top: RGB, tiled: boolean, from = 0): void {
  const N = 5, span = (STAIR_LENGTH - from) / N;
  for (let i = 0; i < N; i++) {
    const da = from + i * span, db = da + span, [ax, az] = f.at(u, isLeft ? da : db), [bx, bz] = f.at(u, isLeft ? db : da), ya = heightAt(isLeft ? da : db), yb = heightAt(isLeft ? db : da);
    const n = [ax, ya + h0, az, bx, yb + h0, bz, bx, yb + h1, bz, ax, ya + h1, az];
    if (tiled) b.quad(n, bottom, top, tileUv(da, db, ya + h0, ya + h1)); else b.quad(n, bottom, top);
  }
}

function rails(b: Batch, k: Kit, f: Frame): void {
  const seg = (u0: number, u1: number, h: number, t: number, c: RGB) => {
    const [ax, az] = f.at(u0, 0), [bx, bz] = f.at(u1, STAIR_LENGTH);
    b.slope(Math.min(ax, bx), Math.max(ax, bx), az, PLATFORM_Y + h, bz, h, t, c);
  };
  for (const h of [0.62, 0.88]) { seg(0.03, 0.09, h, 0.055, STEEL); seg(LANE - 0.09, LANE - 0.03, h, 0.055, STEEL); }
  seg(LANE, LANE + 0.1, -0.1, 0.98, rgb('#aeb7c4')); seg(LANE - 0.02, LANE + 0.12, 0.88, 0.08, DARK); seg(3.88, 4, -0.1, 0.98, rgb('#aeb7c4')); seg(3.86, 4, 0.88, 0.08, DARK);
  seg(LANE - 0.01, LANE + 0.11, 0.2, 0.05, k.accent);
}

function shaft(L: WingLayers, k: Kit, f: Frame): void {
  for (const isLeft of [true, false]) {
    const u = isLeft ? 0 : STAIR_WIDTH;
    slopeWall(L.tile, f, u, isLeft, -0.1, 1.1, dim(WHITE, 0.55), dim(WHITE, 0.88), true); slopeWall(L.tile, f, u, isLeft, 1.1, STAIR_HEAD + 0.2, dim(WHITE, 0.92), dim(WHITE, 0.74), true);
    slopeWall(L.lit, f, u + (isLeft ? 0.015 : -0.015), isLeft, 1.18, 1.3, k.accent, k.accent, false);
  }
  const at = (u: number, d: number, h: number): number[] => { const [x, z] = f.at(u, d); return [x, heightAt(d) + h, z]; };
  const cream = rgb('#d8d3c8');
  L.roofLit.quad([...at(4, 0, STAIR_HEAD), ...at(0, 0, STAIR_HEAD), ...at(0, 10, STAIR_HEAD), ...at(4, 10, STAIR_HEAD)], dim(cream, 0.6), dim(cream, 0.75));
  for (let d = 0.7; d < 9.6; d += 1.5) L.roofLit.quad([...at(3.4, d, STAIR_HEAD - 0.02), ...at(0.6, d, STAIR_HEAD - 0.02), ...at(0.6, d + 0.22, STAIR_HEAD - 0.02), ...at(3.4, d + 0.22, STAIR_HEAD - 0.02)], LAMP);
}

/** Rumah tangga di peron: muka berubin selebar peron, sisi luar, dan papan pindah jalur. */
function house(L: WingLayers, k: Kit, p: Platform, f: Frame, isUnder: boolean): void {
  const top = isUnder ? UNDER_CEILING : -1.55, y = PLATFORM_Y, open = y + STAIR_HEAD, color = rgb(p.service.line.color);
  for (const [u0, u1] of [[-SIDE, 0], [STAIR_WIDTH, STAIR_WIDTH + SIDE]] as const) {
    tileWall(L.tile, f, u0, u1, y, y + 1.2, 0, dim(WHITE, 0.6), dim(WHITE, 0.95)); tileWall(L.tile, f, u0, u1, y + 1.2, top, 0, dim(WHITE, 0.95), dim(WHITE, 0.8));
    f.box(L.base, u0, u1, y, y + 0.14, -0.04, 0, DARK);
    f.box(L.lit, u0 + 0.48, u1 - 0.48, y + 0.98, y + 2.5, -0.07, 0, DARK); f.panel(L.lit, u0 + 0.53, u1 - 0.53, y + 1.03, y + 2.45, -0.075, k.atlas.uv(`iklan:${(p.tracks[0].number + (u0 < 0 ? 0 : 3)) % 8}`), [1.1, 1.1, 1.1]);
  }
  tileWall(L.tile, f, 0, STAIR_WIDTH, open, top, 0, dim(WHITE, 0.85));
  f.box(L.lit, -SIDE, STAIR_WIDTH + SIDE, open - 0.02, open + 0.12, -0.06, 0, color, 0.9, true);
  const [cx, cz] = f.at(2, -0.12), n = [-f.rz, f.rx] as const, keys = ['panahk:atas', 'aula'];
  signBody(L.lit, cx, cz, n, open + 0.18, 0.5, signWidth(keys, 0.5), 0); signFace(L.lit, k.atlas, cx, cz, n, open + 0.18, 0.5, keys);
  sides(L, p, top);
  const back = new Frame(f.at(-SIDE, 0)[0], f.at(0, STAIR_LENGTH)[1], f.rx, f.rz);
  if (!isUnder) back.panel(L.base, 0, ISLAND_WIDTH, y, -0.4, 0, undefined, dim(CONCRETE, 0.4));
}
function sides(L: WingLayers, p: Platform, top: number): void {
  const len = STAIR_LENGTH, { x0, x1 } = p.area, z0 = p.stair.z0, y = PLATFORM_Y;
  for (const f of [new Frame(x0, z0, 0, 1), new Frame(x1, z0 + len, 0, -1)]) { tileWall(L.tile, f, 0, len, y, y + 1.3, 0, dim(WHITE, 0.4), dim(WHITE, 0.72)); tileWall(L.tile, f, 0, len, y + 1.3, top, 0, dim(WHITE, 0.72), dim(WHITE, 0.6)); }
}
/** Kulit luar tangga, terlihat dari jendela aula. */
function outerSkin(L: WingLayers, k: Kit, p: Platform, f: Frame, isUnder: boolean): void {
  const c = blend(rgb('#c4beb2'), k.accent, 0.12), roof = dim(k.deep, 1.2), h = STAIR_HEAD + 0.25;
  const at = (u: number, d: number): number[] => { const [x, z] = f.at(u, d); return [x, heightAt(d) + h, z]; };
  L.top.quad([...at(-0.2, 0), ...at(4.2, 0), ...at(4.2, 10), ...at(-0.2, 10)], roof, dim(roof, 1.3));
  slopeWall(L.top, f, -0.2, false, -1, h, dim(c, 0.6), c, false, 3); slopeWall(L.top, f, 4.2, true, -1, h, dim(c, 0.6), c, false, 3);
  if (!isUnder) for (const [a, b] of [[p.area.x0, p.stair.x0], [p.stair.x1, p.area.x1]] as const) L.top.floor(a, b, p.stair.z0, p.stair.z1, -1.54, dim(CONCRETE, 0.8));
}

export function buildStairs(L: WingLayers, k: Kit, p: Platform): void {
  const f = stairFrame(p), isUnder = p.service.line.underground;
  steps(L.lit, k, f); rails(L.lit, k, f); shaft(L, k, f); house(L, k, p, f, isUnder); outerSkin(L, k, p, f, isUnder);
  const z = f.at(0, -0.5)[1];
  tactile(L.tactile, 'x', p.stair.x0, p.stair.x1, z, PLATFORM_Y, 1);
}
