import type { StationPlan } from '../../types.ts';
import type { Atlas } from './atlas.ts';
import { type Batch, Frame, type Fx, type RGB, type UV, WHITE, dim, rgb } from './batch.ts';
import type { Theme } from './theme.ts';

/** Bahan bersama untuk semua perakit bagian stasiun. */
export interface Kit { readonly plan: StationPlan; readonly theme: Theme; readonly atlas: Atlas; readonly accent: RGB; readonly deep: RGB; readonly wood: RGB }
export interface HallLayers { readonly main: Batch; readonly signs: Batch; readonly ceiling: Batch; readonly tile: Batch; readonly floor: Batch; readonly tactile: Batch; readonly glass: Batch; readonly fx: Fx; readonly facade: Batch; readonly facadeLit: Batch; readonly deck: Batch; readonly deckLit: Batch; readonly deckFx: Fx }
export interface WingLayers { readonly base: Batch; readonly lit: Batch; readonly tile: Batch; readonly floor: Batch; readonly tactile: Batch; readonly roof: Batch; readonly roofLit: Batch; readonly top: Batch; readonly fx: Fx }
export interface DetailLayers { readonly solid: Batch; readonly signs: Batch; readonly lit: Batch }

export const STEEL = rgb('#aab2bf'), DARK = rgb('#2a3040'), CREAM = rgb('#ece7db'), CONCRETE = rgb('#8f9199'), SOOT = rgb('#33343d'), LAMP: RGB = [1.25, 1.2, 1.08], WARM: RGB = [1, 0.72, 0.38];
export const STAIR_HEAD = 3; // tinggi bukaan tangga

export const tileUv = (u0: number, u1: number, y0: number, y1: number): UV => [u0 / 2, y0 / 2, u1 / 2, y1 / 2];
export function tileWall(b: Batch, f: Frame, u0: number, u1: number, y0: number, y1: number, d: number, bottom: RGB = WHITE, top: RGB = bottom): void {
  f.panel(b, u0, u1, y0, y1, d, tileUv(u0, u1, y0, y1), bottom, top);
}
export const floorUv = (x0: number, x1: number, z0: number, z1: number): UV => [x0 / 4, -z1 / 4, x1 / 4, -z0 / 4];

const CELL = 0.4;
/** Jalur ubin pemandu selebar 0.4 m. kind 0 = garis jalan, 1 = titik awas. */
export function tactile(b: Batch, axis: 'x' | 'z', from: number, to: number, center: number, y: number, kind: 0 | 1, k = 1): void {
  const half = CELL / 2, u0 = kind * 0.5 + 0.004, u1 = u0 + 0.492, v = Math.round((to - from) / CELL), Y = y + 0.008, c = dim(WHITE, k);
  if (axis === 'z') b.quad([center - half, Y, to, center + half, Y, to, center + half, Y, from, center - half, Y, from], c, c, [u0, 0, u1, v]);
  else b.quad([from, Y, center - half, from, Y, center + half, to, Y, center + half, to, Y, center - half], c, c, [u0, 0, u1, v]);
}

export type Normal = readonly [number, number];
const ASPECT = (key: string): number => (key.startsWith('panah') ? 1 : 4);
export const signWidth = (keys: readonly string[], h: number): number => keys.reduce((w, k) => w + ASPECT(k) * h, 0);

/** Satu muka papan gantung, dirakit dari potongan atlas. */
export function signFace(b: Batch, atlas: Atlas, cx: number, cz: number, n: Normal, y0: number, h: number, keys: readonly string[]): void {
  const w = signWidth(keys, h), rx = n[1], rz = -n[0];
  const f = new Frame(cx - rx * w / 2 + n[0] * 0.07, cz - rz * w / 2 + n[1] * 0.07, rx, rz);
  let u = 0;
  for (const key of keys) { const kw = ASPECT(key) * h; f.panel(b, u, u + kw, y0, y0 + h, 0, atlas.uv(key), [1.06, 1.06, 1.06]); u += kw; }
}
/** Kotak papan + dua batang gantung sampai plafon. */
export function signBody(b: Batch, cx: number, cz: number, n: Normal, y0: number, h: number, w: number, yTop: number): void {
  const f = new Frame(cx - n[1] * w / 2 + n[0] * 0.05, cz + n[0] * w / 2 + n[1] * 0.05, n[1], -n[0]);
  f.box(b, -0.05, w + 0.05, y0 - 0.05, y0 + h + 0.05, 0, 0.1, rgb('#1b2338'), 0.8, true);
  if (yTop > y0 + h + 0.06) for (const u of [w * 0.15, w * 0.85]) f.box(b, u - 0.025, u + 0.025, y0 + h, yTop, 0.03, 0.08, STEEL, 0.8);
}
export function doubleSign(b: Batch, atlas: Atlas, cx: number, cz: number, n: Normal, y0: number, h: number, front: readonly string[], back: readonly string[], yTop: number): void {
  signBody(b, cx, cz, n, y0, h, Math.max(signWidth(front, h), signWidth(back, h)), yTop);
  signFace(b, atlas, cx, cz, n, y0, h, front);
  signFace(b, atlas, cx, cz, [-n[0], -n[1]], y0, h, back);
}
