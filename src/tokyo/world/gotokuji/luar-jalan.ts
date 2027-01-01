import { ARAH, BATU, GAPURA, GENTENG, KOLAM, LAMPION, LAMPU, PAPAN_KAYU } from './luar-atlas.ts';
import type { Juru } from './luar-rakit.ts';

/** Isi jalan: aspal, garis, tiang, kabel, lampu, pohon, mobil, gapura, dan kuil. */
export const ASPAL = '#6f6c74', TANAH = '#8f8a80', GARIS = '#cfcbc0', BESI = '#3d3b43', TIANG = '#9d9892', HIJAU = '#4a6b60', KAYU = '#7a4f3e', DAUN = ['#5f7f55', '#6d8d5c', '#4f6e50', '#7b9361'] as const;

/** Jalan sempit sejajar z atau x: aspal dan dua garis putih tepi, tanpa trotoar. */
export function jalan(j: Juru, x0: number, z0: number, x1: number, z1: number): void {
  j.lantai(x0, z0, x1, z1, 0, ASPAL); const tegak = z1 - z0 > x1 - x0;
  for (const s of [0.75, 0.88]) if (tegak) for (const x of [x0 + s, x1 - s]) { if (s > 0.8) continue; j.lantai(x - 0.07, z0, x + 0.07, z1, 0.02, GARIS); } else if (s < 0.8) for (const z of [z0 + s, z1 - s]) j.lantai(x0, z - 0.07, x1, z + 0.07, 0.02, GARIS);
}
export function trotoar(j: Juru, x0: number, z0: number, x1: number, z1: number, y = 0.03): void {
  const nx = Math.max(1, Math.round((x1 - x0) / 2)), nz = Math.max(1, Math.round((z1 - z0) / 2)), a = (x1 - x0) / nx, b = (z1 - z0) / nz;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) j.lantai(x0 + i * a, z0 + k * b, x0 + (i + 1) * a, z0 + (k + 1) * b, y, '#b9b1a7', BATU);
}
/** Tiang listrik: silang, isolator, trafo, dan lampu jalan yang menjorok ke `arah` di sumbu x. */
export const PUNCAK = 9.6;
export function tiang(j: Juru, x: number, z: number, i: number, arah: 1 | -1): void {
  j.tabung(0.17, 10.4, TIANG, x, 0, z, 0.11, 8); for (const y of [PUNCAK, PUNCAK - 1]) { j.balok(2, 0.1, 0.1, BESI, x, y - 0.1, z, true); for (const u of [-0.85, -0.3, 0.85]) j.tabung(0.06, 0.16, '#d5d2ca', x + u, y, z, 0.04, 5); }
  if (i % 2) { j.tabung(0.3, 0.95, '#8b8e93', x + arah * 0.45, 6.9, z, 0.3, 9); j.balok(0.8, 0.06, 0.2, BESI, x + arah * 0.3, 6.84, z, true); }
  j.balok(0.24, 1.3, 0.24, '#c9ad58', x, 0.3, z); j.balok(1.3, 0.06, 0.06, BESI, x + arah * 0.65, 5.3, z, true); j.balok(0.62, 0.12, 0.26, '#5b5a60', x + arah * 1.35, 5.24, z); j.segi([x + arah * 1.35 - 0.28, 5.22, z - 0.11], [x + arah * 1.35 + 0.28, 5.22, z - 0.11], [x + arah * 1.35 + 0.28, 5.22, z + 0.11], [x + arah * 1.35 - 0.28, 5.22, z + 0.11], '#fff', LAMPU);
  kolam(j, x + arah * 1.5, z, 3.4, ASPAL);
}
/** Lingkaran cahaya di tanah. Siang warnanya sama dengan lantainya, jadi tidak terlihat. */
function kolam(j: Juru, x: number, z: number, r: number, warna: string): void { j.lantai(x - r, z - r, x + r, z + r, 0.012, warna, KOLAM); }
export function kabelTiang(j: Juru, x: number, z0: number, z1: number): void {
  for (const [u, y, l] of [[-0.85, PUNCAK + 0.14, 0.5], [0.85, PUNCAK + 0.14, 0.55], [-0.85, PUNCAK - 0.86, 0.6], [0.3, PUNCAK - 2.7, 0.8]] as const) j.kabel([x + u, y, z0], [x + u, y, z1], l, u === 0.3 ? 0.035 : 0.02);
}
export function pohon(j: Juru, x: number, z: number, h: number, i: number, ringkas = false): void {
  j.tabung(0.14, h * 0.6, '#6d5a4e', x, 0, z, 0.07, 6);
  for (let k = 0, n = ringkas ? 3 : 8; k < n; k++) { const a = k * 2.4 + i, r = k ? h * (ringkas ? 0.13 : 0.16) : 0; j.bola(h * (ringkas ? 0.2 : 0.17 - (k % 3) * 0.025), DAUN[(k + i) % 4]!, x + Math.cos(a) * r, h * (0.6 + (k % 4) * 0.09), z + Math.sin(a) * r, 0.84, undefined, ringkas ? 10 : 8); }
}
export function semak(j: Juru, x0: number, z0: number, x1: number, z1: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.1)); for (let k = 0; k <= n; k++) j.bola(0.68, DAUN[k % 3]!, x0 + ((x1 - x0) * k) / n, 0.45, z0 + ((z1 - z0) * k) / n, 0.8 + ((k * 5) % 3) * 0.1, undefined, 6);
}
export function pagar(j: Juru, x: number, z0: number, z1: number, warna = '#a7a49b'): void {
  j.balok(0.14, 0.55, z1 - z0, '#a19b92', x, 0, (z0 + z1) / 2); for (const y of [0.95, 1.35]) j.balok(0.05, 0.05, z1 - z0, warna, x, y, (z0 + z1) / 2); for (let z = z0; z <= z1; z += 2) j.balok(0.07, 0.9, 0.07, warna, x, 0.5, z);
}
/** Mobil kei mengotak, panjang di z. */
export function mobil(j: Juru, x: number, z: number, ry: number, warna: string): void {
  j.di(x, 0, z, ry, () => {
    j.balok(1.5, 0.62, 3.3, warna, 0, 0.32, 0); j.balok(1.38, 0.62, 2.35, '#38434f', 0, 0.94, -0.3); j.balok(1.42, 0.08, 2.4, warna, 0, 1.54, -0.3); for (const s of [-1, 1]) { for (const v of [0.86, -0.3, -1.45]) j.balok(0.05, 0.62, 0.12, warna, s * 0.68, 0.94, v); j.balok(0.3, 0.17, 0.05, '#ece6d6', s * 0.5, 0.62, 1.66); j.balok(0.17, 0.26, 0.05, '#a34338', s * 0.6, 0.6, -1.66); for (const v of [-1.05, 1.05]) j.balok(0.2, 0.56, 0.56, '#2a282e', s * 0.68, 0, v); }
    j.balok(0.5, 0.16, 0.03, '#d5d2ca', 0, 0.38, 1.67); j.lantai(-0.85, -1.75, 0.85, 1.75, 0.03, '#4b4850');
  });
}
/** Tonggak kayu dengan papan arah ke kuil; `arah` -1 = panah ke kiri pembaca. Muka ke +z. */
export function papanArah(j: Juru, arah: -1 | 1): void { for (const s of [-1, 1]) j.balok(0.12, 2.7, 0.12, KAYU, s * 0.95, 0, -0.08); j.balok(2.2, 0.8, 0.08, KAYU, 0, 1.75, -0.05, true); j.muka(-1.05, 1.79, 0, 2.1, 0.73, '#fff', ARAH[arah < 0 ? 0 : 1]!); j.balok(2.5, 0.1, 0.45, '#4f4b54', 0, 2.66, -0.08, true); }
/** Lampu bulat bertelinga kucing. */
export function lampuKucing(j: Juru, x: number, z: number): void {
  j.tabung(0.12, 0.35, HIJAU, x, 0, z, 0.09, 7); j.tabung(0.055, 3.4, HIJAU, x, 0.3, z, 0.05, 6); j.tabung(0.16, 0.1, BESI, x, 3.65, z, 0.2, 8); j.bola(0.29, '#fff', x, 3.98, z, 0.9, LAMPU, 10);
  for (const s of [-1, 1]) j.tabung(0.12, 0.24, HIJAU, x, 4.12, z + s * 0.17, 0.02, 4);
}
/** Gapura jalan toko, muka ke +z, lebar bukaan `w`. */
export function gapura(j: Juru, w: number): void {
  for (const s of [-1, 1]) { j.balok(0.34, 5.6, 0.34, HIJAU, s * (w / 2), 0, 0); j.balok(0.5, 0.5, 0.5, '#36514a', s * (w / 2), 0, 0); j.bola(0.3, '#fff', s * (w / 2), 5.95, 0, 0.9, LAMPU, 10); for (const k of [-1, 1]) j.tabung(0.12, 0.24, HIJAU, s * (w / 2) + k * 0.17, 6.1, 0, 0.02, 4); }
  j.balok(w + 0.3, 1.12, 0.3, HIJAU, 0, 4.4, 0, true); for (const s of [0, Math.PI]) j.di(0, 4.48, 0, s, () => j.muka(-w / 2 + 0.2, 0, 0.17, w - 0.4, 0.96, '#fff', GAPURA)); j.balok(w + 0.7, 0.12, 0.5, '#36514a', 0, 5.52, 0, true);
}
/** Lampion di kabel melintang jalan, dari sisi ke sisi (sumbu x). */
export function lampion(j: Juru, w: number, y: number): void {
  j.kabel([-w / 2, y, 0], [w / 2, y, 0], 0.35, 0.015); for (let k = 1; k < 6; k++) { const t = k / 6; j.bola(0.2, '#fff', -w / 2 + w * t, y - 1.4 * t * (1 - t) - 0.28, 0, 1.25, LAMPION); }
}
/** Gerbang kuil dan atap balairungnya di ujung jalan, muka ke +z. */
export function kuil(j: Juru): void {
  const atap = (w: number, d: number, y: number, t: number) => {
    const s0 = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const, a = w / 2, b = d / 2, p = w * 0.26, sudut = [[a, b], [a, -b], [-a, -b], [-a, b]] as const, atas = [[p, 0], [p, 0], [-p, 0], [-p, 0]] as const;
    s0.forEach((_, i) => { const k = (i + 1) % 4, [x, z] = sudut[i]!, [u, v] = sudut[k]!, [m] = atas[i]!, [n] = atas[k]!; j.segi([x, y, z], [u, y, v], [n, y + t, 0], [m, y + t, 0], '#5d6a6c', GENTENG); j.segi([x, y - 0.3, z], [u, y - 0.3, v], [u, y, v], [x, y, z], '#d5cdbd'); });
    j.balok(p * 2 + 0.8, 0.6, 0.6, '#46525a', 0, y + t - 0.2, 0); j.segi([-a, y - 0.3, -b], [a, y - 0.3, -b], [a, y - 0.3, b], [-a, y - 0.3, b], '#5d4236');
  };
  j.balok(11, 0.5, 6, '#a39d93', 0, 0, 0); for (const x of [-4, -1.7, 1.7, 4]) for (const z of [-1.8, 1.8]) j.tabung(0.28, 4.6, KAYU, x, 0.5, z, 0.26, 8);
  j.balok(9.6, 0.5, 4.4, KAYU, 0, 4.6, 0, true); for (const s of [-1, 1]) { j.balok(2.1, 3.2, 0.2, '#d8cfbd', s * 2.85, 0.5, 0); j.balok(9, 2.2, 0.4, '#d5cdbd', s * 9.5, 0, 0); j.balok(9.2, 0.25, 1.1, '#5d6a6c', s * 9.5, 2.2, 0); j.bola(0.55, '#fff', s * 2.85, 3.6, 1.9, 1.3, LAMPION); }
  atap(13.5, 8, 5.4, 3); j.di(0, 0, -16, 0, () => { j.balok(17, 6.5, 9, '#c9bfae', 0, 0, 0); j.muka(-8.5, 0.5, 4.52, 17, 3.2, '#8a6a55', PAPAN_KAYU); atap(24, 16, 6.8, 6.5); });
}
