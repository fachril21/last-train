import { HALL_CEILING, HALL_DEPTH, type Platform } from '../../types.ts';
import { doubleSign, signBody, signFace, signWidth, type HallLayers, type Kit } from './kit.ts';

const rel = (p: Platform, i: 0 | 1): string => `rel:${p.tracks[i].number}`;
/** Posisi x yang tidak tertutup pilar terdekat. */
export const boardX = (k: Kit): number[] => {
  const W = k.plan.hall.x1, n = Math.max(1, Math.floor((W - 24) / 32));
  return Array.from({ length: n }, (_, i) => Math.round(12 + ((W - 24) * (i + 0.5)) / n) + 0.5);
};

function stairSigns(L: HallLayers, k: Kit, p: Platform): void {
  const cx = (p.stair.x0 + p.stair.x1) / 2, isSouth = p.wing === 'selatan', z = isSouth ? HALL_DEPTH - 0.45 : 0.45;
  // Di atas tangga, menghadap aula: dua rel berdampingan.
  const n = [0, isSouth ? -1 : 1] as const, h = 0.72, keys = isSouth ? [rel(p, 1), 'panah:bawah', rel(p, 0)] : [rel(p, 0), 'panah:bawah', rel(p, 1)];
  signBody(L.signs, cx, z, n, 3.32, h, signWidth(keys, h), HALL_CEILING);
  signFace(L.signs, k.atlas, cx, z, n, 3.32, h, keys);
  // Papan melintang aula, terbaca saat menyusuri aula dari kedua arah.
  const bz = isSouth ? 11.0 : 3.0;
  for (const i of [0, 1] as const) {
    const toEast = isSouth ? 'panah:kanan' : 'panah:kiri', toWest = isSouth ? 'panah:kiri' : 'panah:kanan', y = 3.42 - i * 0.66;
    const face = (arrow: string) => (arrow === 'panah:kanan' ? [rel(p, i), arrow] : [arrow, rel(p, i)]);
    doubleSign(L.signs, k.atlas, cx, bz, [-1, 0], y, 0.6, face(toEast), face(toWest), i === 0 ? HALL_CEILING : 0);
  }
}

export function buildHallSigns(L: HallLayers, k: Kit): void {
  const W = k.plan.hall.x1;
  for (const p of k.plan.platforms) stairSigns(L, k, p);
  // Pandang ke timur (+x) melihat muka bernormal -x.
  const boards = boardX(k), spots = [13.5, ...boards.slice(1).map((x, i) => (x + boards[i]!) / 2), W - 13.5];
  for (const x of spots) doubleSign(L.signs, k.atlas, x, 7, [-1, 0], 3.35, 0.66, ['panahk:atas', 'keluar:timur'], ['panahk:atas', 'keluar:barat'], HALL_CEILING);
  // Di atas pintu keluar, sisi dalam.
  signFace(L.signs, k.atlas, 0.2, 7.5, [1, 0], 3.36, 0.8, ['panahk:atas', 'keluar:barat']);
  signFace(L.signs, k.atlas, W - 0.2, 7.5, [-1, 0], 3.36, 0.8, ['panahk:atas', 'keluar:timur']);
}
