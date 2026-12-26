import type { StationPlan } from '../../types.ts';
import type { Atlas } from './atlas.ts';
import { type Batch, Frame, type Fx, type RGB, type UV, WHITE, dim, rgb } from './batch.ts';
import { type Face, type Row, type Sign, aspectOf, groupKeys, widthOf } from './papan.ts';
import type { Theme } from './theme.ts';

/** Bahan bersama untuk semua perakit bagian stasiun. */
export interface Kit { readonly plan: StationPlan; readonly signs: readonly Sign[]; readonly theme: Theme; readonly atlas: Atlas; readonly accent: RGB; readonly deep: RGB; readonly wood: RGB }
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

/** Gambar satu papan gantung: kotak, dua batang ke plafon, dan tiap muka dirakit dari potongan atlas. */
export function drawSign(b: Batch, atlas: Atlas, s: Sign): void {
  const { x, z, h, w } = s, n = s.faces[0]!.n, high = h * Math.max(...s.faces.map((f) => f.rows.length)), top = s.y + high;
  const body = new Frame(x - n[1] * w / 2 + n[0] * 0.05, z + n[0] * w / 2 + n[1] * 0.05, n[1], -n[0]);
  body.box(b, -0.05, w + 0.05, s.y - 0.05, top + 0.05, 0, 0.1, rgb('#1b2338'), 0.8, true);
  if (s.top > top + 0.06) for (const u of [w * 0.15, w * 0.85]) body.box(b, u - 0.025, u + 0.025, top, s.top, 0.03, 0.08, STEEL, 0.8);
  for (const face of s.faces) face.rows.forEach((row, i) => drawRow(b, atlas, s, face, row, top - (i + 1) * h));
}
function drawRow(b: Batch, atlas: Atlas, s: Sign, { n }: Face, row: Row, y0: number): void {
  const { w } = s, groups = row.map(groupKeys), spare = w - widthOf(groups.flat(), s.h), only = row.length === 1 ? row[0]!.arrow : null;
  const f = new Frame(s.x - n[1] * w / 2 + n[0] * 0.07, s.z + n[0] * w / 2 + n[1] * 0.07, n[1], -n[0]);
  let u = row.length > 1 || only === 'kiri' ? 0 : only === 'kanan' ? spare : spare / 2;
  for (const keys of groups) {
    for (const key of keys) { const kw = aspectOf(key) * s.h; f.panel(b, u, u + kw, y0 + 0.01, y0 + s.h - 0.01, 0, atlas.uv(key), [1.06, 1.06, 1.06]); u += kw; }
    u += spare / Math.max(1, row.length - 1); // beberapa arah: rata kiri-kanan, sisa lebar jadi pemisah
  }
}
