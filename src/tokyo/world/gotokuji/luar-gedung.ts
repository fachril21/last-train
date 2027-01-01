import { GENTENG, JAUH, JENDELA, JENDELA_RUMAH, JENDELA_UBIN, LAMPION, NAMA, PAPAN_KAYU, type Sel, TEGAK, TENDA, TOKO, dindingKosong } from './luar-atlas.ts';
import type { Juru } from './luar-rakit.ts';

/** Bangunan kota. Semua dirakit di sumbu sendiri: alas y = 0, muka ke +z di z = 0, badan ke -z. */
const DASAR = 3.3, LANTAI = 2.9, LIS = '#8b847d', BESI = '#3d3b43', PUTIH = '#c9c5bb', ATAP = '#6a656b';
export const DINDING = ['#b7a48f', '#a87d6d', '#8d9a9c', '#b9ae96', '#c3bcaf', '#96867f', '#9ba594', '#a39ba2'] as const;
const GENTENG_WARNA = ['#5f6a78', '#85604f', '#5b6a62', '#6d6169'] as const;
const pilih = <A>(l: readonly A[], i: number): A => l[((i % l.length) + l.length) % l.length]!;

export interface Ruko { readonly w: number; readonly d: number; readonly lantai: number; readonly i: number; readonly toko: boolean; readonly tanda?: boolean; readonly ringkas?: boolean } // ringkas: dilihat dari jauh atau sekilas dari kereta
export function ruko(j: Juru, o: Ruko): void {
  const { w, d, i } = o, h = DASAR + o.lantai * LANTAI, warna = pilih(DINDING, i), ubin = i % 2 === 1;
  if (o.toko) toko(j, w, i, o.ringkas); else pintu(j, w, i, warna, ubin); lantaiAtas(j, o, i, warna, ubin, false);
  j.di(0, 0, -d, Math.PI, () => { j.muka(-w / 2, 0, 0, w, DASAR, warna, dindingKosong(ubin)); lantaiAtas(j, o, i + 3, warna, ubin, true); });
  for (const s of [-1, 1]) j.di((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2, () => sisi(j, d, o.lantai, i + s, warna, ubin));
  atap(j, w, d, h, i, warna, o.ringkas);
  if (o.tanda) j.di(w / 2 - 0.5, DASAR + 0.5, 0.75, 0, () => { const t = Math.min(3, o.lantai * LANTAI - 0.8); j.balok(0.14, t, 1.05, BESI, 0, 0, 0, true); for (const s of [-1, 1]) j.di(s * 0.08, 0.05, 0, (s * Math.PI) / 2, () => j.muka(-0.49, 0, 0, 0.98, t - 0.1, '#fff', pilih(TEGAK, i))); });
}
function lantaiAtas(j: Juru, { w, lantai, ringkas }: Ruko, i: number, warna: string, ubin: boolean, belakang: boolean): void {
  const n = Math.max(1, Math.round(w / 2.4)), s = w / n, daftar = ubin ? JENDELA_UBIN : JENDELA;
  for (let k = 0; k < lantai; k++) {
    const y = DASAR + k * LANTAI; if (!ringkas) j.balok(w + 0.14, 0.14, 0.1, LIS, 0, y - 0.07, 0.05, true, true);
    for (let m = 0; m < n; m++) {
      const x = -w / 2 + s * m, q = i * 5 + m * 3 + k * 7; j.muka(x, y, 0, s, LANTAI, warna, pilih(daftar, q));
      if (belakang ? q % 3 !== 0 : q % 4 === 1 && i % 3 !== 0) { if (!ringkas || m % 2) balkon(j, x + s / 2, y + 0.12, s - 0.25, q, ringkas); } else if (q % 5 < 2 && !ringkas) ac(j, x + s * 0.72, y + 0.05);
    }
  }
}
function sisi(j: Juru, d: number, lantai: number, i: number, warna: string, ubin: boolean): void {
  const n = Math.max(1, Math.round(d / 4)), s = d / n, daftar = ubin ? JENDELA_UBIN : JENDELA;
  for (let k = 0; k <= lantai; k++) for (let m = 0; m < n; m++) { const y = k ? DASAR + (k - 1) * LANTAI : 0; j.muka(-d / 2 + s * m, y, 0, s, k ? LANTAI : DASAR, warna, k && (i + m + k) % 2 ? pilih(daftar, i + m + k * 3) : dindingKosong(ubin)); }
}
/** Pagar balkon berongga di dalam, jadi cukup muka, sisi, dan lantainya. */
function balkon(j: Juru, x: number, y: number, w: number, i: number, ringkas = false): void {
  const pagar = pilih(['#d0cabf', '#7f8f88', '#a89b8e', '#8b8f98'], i);
  j.balok(w, 1.05, 0.95, pagar, x, y - 0.12, 0.475, true, true); if (ringkas) return;
  j.balok(w + 0.08, 0.06, 0.12, PUTIH, x, y + 0.93, 0.92, true); j.muka(x - w / 2, y - 0.12, 0.955, w, 0.12, LIS);
  if (i % 7 < 3) for (let k = 0; k < 4; k++) { const t = 0.75 - (k % 2) * 0.2; j.muka(x - w / 2 + 0.2 + k * 0.5, y + 1.8 - t, 0.7, 0.4, t, pilih(['#c9c3b4', '#7189a0', '#a86a5c', '#bfa76c', '#8ea08a'], k * 2 + (i % 7))); }
}
function ac(j: Juru, x: number, y: number): void { j.balok(0.78, 0.56, 0.34, '#c3c0b8', x, y, 0.17, true, true); j.muka(x - 0.32, y + 0.08, 0.35, 0.4, 0.4, '#6d6e73'); }
function pintu(j: Juru, w: number, i: number, warna: string, ubin: boolean): void {
  j.muka(-w / 2, 0, 0, w, DASAR, warna, dindingKosong(ubin)); j.balok(1, 2.1, 0.06, i % 2 ? '#6d5140' : '#53616a', w * 0.24, 0.1, 0.03); j.balok(1.7, 0.1, 0.9, LIS, w * 0.24, 2.4, 0.45, true); j.balok(w, 0.3, 0.1, '#77706e', 0, 0, 0.03); j.di(-w * 0.22, 0.35, 0.03, 0, () => j.muka(-1.1, 0, 0, 2.2, 2.6, warna, pilih(ubin ? JENDELA_UBIN : JENDELA, i)));
}
/** Nama yang cocok dengan isi tiap `TOKO`. */
const COCOK = [[0, 0], [1, 9], [2, 2], [3, 3], [4, 6], [5, 10], [7, 11], [8, 8]] as const;
/** Muka toko masuk 0,35 m di antara pilar, di bawah papan nama dan tenda. */
function toko(j: Juru, w: number, i: number, ringkas = false): void {
  const isi = pilih(TOKO, i), kayu = pilih(['#6b5247', '#5a6670', '#7d7468', '#536459'], i), b = w - 0.5;
  j.muka(-b / 2, 0.08, -0.35, b, 2.55, '#fff', isi); j.lantai(-b / 2, -0.35, b / 2, 0, 0.08, '#8d867e'); j.segi([-b / 2, 2.63, -0.35], [b / 2, 2.63, -0.35], [b / 2, 2.63, 0], [-b / 2, 2.63, 0], BESI);
  for (const s of [-1, 1]) { j.balok(0.3, DASAR, 0.5, kayu, s * (w / 2 - 0.13), 0, -0.13); if (!ringkas) j.balok(0.36, 0.35, 0.56, LIS, s * (w / 2 - 0.13), 0, -0.13); }
  j.balok(w, 0.68, 0.45, kayu, 0, 2.62, -0.05, true); const p = Math.min(w - 0.5, 4.4); j.muka(-p / 2, 2.68, 0.19, p, 0.56, '#fff', NAMA[pilih(COCOK, i)[Math.floor(i / 8) % 2 ? 1 : 0]]!);
  if (isi !== TOKO[5] && i % 3) { const u = 1.1, sel = pilih(TENDA, i); j.segi([-b / 2, 2.2, u], [b / 2, 2.2, u], [b / 2, 2.62, 0.18], [-b / 2, 2.62, 0.18], '#fff', sel); j.segi([b / 2, 2.17, u], [-b / 2, 2.17, u], [-b / 2, 2.59, 0.18], [b / 2, 2.59, 0.18], '#8d837b', sel); j.muka(-b / 2, 1.98, u + 0.005, b, 0.22, '#fff', sel); }
  if (ringkas) return; if (i % 4 === 1) barang(j, w, i); if (i % 5 === 2) for (const s of [-1, 1]) j.bola(0.21, '#fff', s * (w / 2 - 0.45), 2.05, 0.42, 1.3, LAMPION);
}
/** Peti dan pot di depan toko. */
function barang(j: Juru, w: number, i: number): void {
  for (let k = 0; k < 3; k++) { const x = -w / 2 + 0.9 + k * 0.95; j.balok(0.85, 0.42, 0.55, '#8c6c50', x, 0, 0.45); j.balok(0.76, 0.12, 0.46, pilih(['#7f9a56', '#c08340', '#a9503f', '#c9b765'], i + k), x, 0.4, 0.45); }
}
function atap(j: Juru, w: number, d: number, h: number, i: number, warna: string, ringkas = false): void {
  j.lantai(-w / 2, -d, w / 2, 0, h, ATAP); for (const s of [-1, 1]) j.balok(0.18, 0.7, d, warna, s * (w / 2 - 0.09), h, -d / 2); for (const z of [-0.09, -d + 0.09]) j.balok(w, 0.7, 0.18, warna, 0, h, z);
  if (ringkas) return;
  for (const z of [0, -d]) j.balok(w + 0.16, 0.1, 0.32, PUTIH, 0, h + 0.7, z); for (const s of [-1, 1]) j.balok(0.3, 0.1, d, PUTIH, (s * w) / 2, h + 0.7, -d / 2);
  if (i % 3 === 0) { const x = -w * 0.2, z = -d * 0.62; for (const a of [-0.55, 0.55]) for (const b of [-0.55, 0.55]) j.balok(0.1, 1.2, 0.1, BESI, x + a, h, z + b); j.tabung(0.9, 1.4, '#b3afa9', x, h + 1.2, z, 0.9, 10); j.tabung(0.95, 0.25, LIS, x, h + 2.6, z, 0.2, 10); }
  else if (i % 3 === 1) { j.balok(w * 0.4, 2, d * 0.35, warna, w * 0.12, h, -d * 0.6); j.balok(w * 0.44, 0.14, d * 0.4, LIS, w * 0.12, h + 2, -d * 0.6, true); }
  if (i % 4 < 2) antena(j, w * 0.3, h, -d * 0.3);
}
function antena(j: Juru, x: number, y: number, z: number): void { j.balok(0.05, 2.6, 0.05, BESI, x, y, z); for (const k of [1.9, 2.2, 2.5]) j.balok(1 - k * 0.15, 0.04, 0.04, BESI, x, y + k, z); }

/** Rumah dua lantai beratap pelana; bubungannya sejajar muka (sumbu x). */
export function rumah(j: Juru, w: number, d: number, i: number): void {
  const h = 5.4, tr = d * 0.24, warna = pilih(['#c4baa9', '#b09a86', '#a5ada9', '#bcae98', '#c9c4b8'], i), g = pilih(GENTENG_WARNA, i), e = 0.5, sel = i % 2 ? PAPAN_KAYU : dindingKosong(false);
  for (const [z, ry, k] of [[0, 0, 0], [-d, Math.PI, 1]] as const) j.di(0, 0, z, ry, () => {
    const n = Math.max(2, Math.round(w / 2.7)), s = w / n; for (let m = 0; m < n; m++) { const x = -w / 2 + m * s; j.muka(x, 0, 0, s, 2.7, warna, (m + i + k) % 2 ? pilih(JENDELA_RUMAH, i + m) : sel); j.muka(x, 2.7, 0, s, 2.7, warna, pilih(JENDELA_RUMAH, i * 3 + m + k)); }
    j.balok(w + 0.1, 0.12, 0.1, LIS, 0, 2.64, 0.03, true); if (k === 0) { const x = ((i + 1) % 2 ? -1 : 1) * w * 0.25; j.balok(0.95, 2.05, 0.06, '#6d5140', x, 0.1, 0.03); j.balok(1.8, 0.1, 1, g, x, 2.35, 0.5, true); j.balok(w * 0.5, 1, 0.14, '#9a948b', -x, 0, 1.1); } else if (i % 3) balkon(j, 0, 2.9, w * 0.55, i); else ac(j, w * 0.3, 0.1);
  });
  for (const s of [-1, 1] as const) j.di((s * w) / 2, 0, -d / 2, (s * Math.PI) / 2, () => { j.muka(-d / 2, 0, 0, d / 2, 2.7, warna, sel); j.muka(0, 0, 0, d / 2, 2.7, warna, sel); j.muka(-d / 2, 2.7, 0, d / 2, 2.7, warna, sel); j.muka(0, 2.7, 0, d / 2, 2.7, warna, pilih(JENDELA_RUMAH, i + s)); j.segi([-d / 2, h, 0], [d / 2, h, 0], [0, h + tr, 0], [0, h + tr, 0], warna); });
  const a = w / 2 + 0.45, luar = d / 2 + e, y0 = h - (tr * e) / (d / 2), n = Math.max(1, Math.round((w + 0.9) / 3.2)), l = (2 * a) / n;
  for (const [z, s] of [[-d / 2, 1], [-d / 2, -1]] as const) for (let m = 0; m < n; m++) { const p = -a + m * l, q = p + l, [u, v] = s > 0 ? [p, q] : [q, p], zl = z + s * luar; j.segi([u, y0 + 0.16, zl], [v, y0 + 0.16, zl], [v, h + tr + 0.16, z], [u, h + tr + 0.16, z], g, GENTENG); j.segi([v, y0, zl], [u, y0, zl], [u, h + tr, z], [v, h + tr, z], '#8d857d'); j.segi([u, y0, zl], [v, y0, zl], [v, y0 + 0.16, zl], [u, y0 + 0.16, zl], PUTIH); }
  for (const s of [-1, 1]) for (const k of [-1, 1]) { const p: [number, number, number] = [s * a, y0, -d / 2 + k * luar], q: [number, number, number] = [s * a, h + tr, -d / 2], naik = (t: readonly [number, number, number]) => [t[0], t[1] + 0.16, t[2]] as const; const [r, t] = s * k < 0 ? [p, q] : [q, p]; j.segi(r, t, naik(t), naik(r), PUTIH); }
  j.balok(2 * a, 0.2, 0.3, '#4f4b54', 0, h + tr + 0.08, -d / 2); if (i % 3 === 0) antena(j, w * 0.3, h + tr, -d / 2);
}

/** Kotak jauh berjendela lukis. `y` alas, pusat di titik asal. */
export function blok(j: Juru, w: number, h: number, d: number, i: number, warna: string = pilih(DINDING, i)): void {
  const sel: Sel = pilih(JAUH, i), kolom = (l: number) => Math.max(1, Math.round(l / 9.6)), baris = Math.max(1, Math.round(h / 8.7)), t = h / baris;
  for (let s = 0; s < 4; s++) { const [l, z] = s % 2 ? [d, w / 2] : [w, d / 2], n = kolom(l); j.di(0, 0, 0, (s * Math.PI) / 2, () => { for (let a = 0; a < n; a++) for (let b = 0; b < baris; b++) j.muka(-l / 2 + (a * l) / n, b * t, z, l / n, t, warna, sel); }); }
  j.lantai(-w / 2, -d / 2, w / 2, d / 2, h, ATAP); j.balok(w + 0.3, 0.7, d + 0.3, LIS, 0, h - 0.1, 0);
  if (i % 2) j.balok(w * 0.35, 2.4, d * 0.35, warna, w * 0.1, h + 0.6, 0); else j.tabung(1.1, 2, '#aaa6a1', -w * 0.2, h + 0.6, 0, 1.1, 8);
}
