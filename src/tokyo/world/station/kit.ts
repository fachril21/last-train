import type { Prop, Rect, StationPlan } from '../../types.ts';
import type { Atlas } from './atlas.ts';
import { type Batch, Frame, type Fx, type RGB, type UV, WHITE, dim, rgb } from './batch.ts';
import type { Mouth } from './lorong.ts';
import { type Face, type Row, type Sign, aspectOf, ceilingOf, groupKeys, widthOf } from './papan.ts';
import type { Theme } from './theme.ts';

/** Bahan bersama untuk semua perakit bagian stasiun. */
export interface Kit { readonly plan: StationPlan; readonly signs: readonly Sign[]; readonly mouths: readonly Mouth[]; readonly theme: Theme; readonly atlas: Atlas; readonly accent: RGB; readonly deep: RGB; readonly wood: RGB }
/** Satu aula dalam koordinat sendiri (z 0..HALL_DEPTH); grupnya yang digeser ke tempatnya. */
export interface Room { readonly hall: Rect; readonly width: number; readonly ceiling: number; readonly isEnclosed: boolean; readonly isGrounded: boolean; readonly mouths: readonly Mouth[]; readonly props: readonly Prop[]; readonly signs: readonly Sign[]; readonly hasWest: boolean; readonly hasEast: boolean }
export interface HallKit extends Kit { readonly room: Room }
export function roomOf(k: Kit, hall: Rect): Room {
  const { plan } = k, z = hall.z0, inside = (r: Rect): boolean => r.z0 >= z && r.z1 <= hall.z1;
  return {
    hall, width: hall.x1, ceiling: ceilingOf(plan), isEnclosed: plan.enclosed, isGrounded: plan.platforms.some((p) => p.y > 0), mouths: k.mouths.filter((m) => m.hall === hall),
    props: plan.props.filter((p) => p.y === 0 && inside(p.rect)).map((p) => ({ ...p, rect: { ...p.rect, z0: p.rect.z0 - z, z1: p.rect.z1 - z } })), signs: k.signs.filter((s) => s.hall === hall).map((s) => ({ ...s, z: s.z - z })),
    hasWest: plan.exitHall.barat === hall, hasEast: plan.exitHall.timur === hall,
  };
}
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

const HAZARD = rgb('#f2c21a'), CONE = rgb('#e8562a');
/** Pagar penutup tangga: papan belang kuning hitam, kerucut, dan petugas di belakangnya. f menghadap calon pengguna tangga. */
export function barrier(b: Batch, f: Frame, y: number): void {
  for (const u of [0.08, 1.96, 3.84]) { f.box(b, u, u + 0.08, y, y + 1.15, 0.26, 0.34, HAZARD); f.box(b, u - 0.02, u + 0.1, y, y + 0.05, 0.05, 0.55, DARK); }
  for (const h of [0.42, 0.88]) for (let i = 0; i < 16; i++) f.box(b, i * 0.25, (i + 1) * 0.25, y + h, y + h + 0.2, 0.22, 0.27, i % 2 ? DARK : HAZARD, 1);
  for (const u of [0.35, 1.4, 2.6, 3.65]) { const [x, z] = f.at(u, 0.02); b.box(x - 0.16, x + 0.16, y, y + 0.04, z - 0.16, z + 0.16, DARK); b.cyl(x, z, 0.12, y + 0.04, y + 0.6, CONE, 8, 0.03); b.cyl(x, z, 0.085, y + 0.28, y + 0.4, [1, 1, 1], 8, 0.065, 1); }
  staff(b, f, 3.6, 0.7, rgb('#2a3f78'), y);
  const [x, z] = f.at(3.6, 0.7); b.cyl(x, z, 0.235, y + 1, y + 1.3, HAZARD, 8, 0.2); // rompi
}
/** Orang jaga sederhana: badan, kepala, topi. */
export function staff(b: Batch, f: Frame, u: number, d: number, coat: RGB, y = 0): void {
  const [x, z] = f.at(u, d);
  b.cyl(x, z, 0.17, y + 0.05, y + 0.85, DARK, 7, 0.19); b.cyl(x, z, 0.22, y + 0.85, y + 1.42, coat, 8, 0.16); b.cyl(x, z, 0.1, y + 1.44, y + 1.72, rgb('#e2b08a'), 8, 0.1); b.cyl(x, z, 0.13, y + 1.66, y + 1.78, dim(coat, 0.7), 8, 0.11);
}
