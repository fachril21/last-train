import type { StationPlan } from '../../types.ts';
import type { Clear } from '../train/ride/clear.ts';
import { blok, rumah, ruko } from './luar-gedung.ts';
import { ASPAL, TANAH, gapura, jalan, kabelTiang, kuil, lampion, lampuKucing, mobil, pagar, papanArah, pohon, semak, tiang, trotoar } from './luar-jalan.ts';
import type { Juru } from './luar-rakit.ts';

/** Letak semua isi kota, dalam koordinat denah. Rel layang di tengah, satu jalan sempit di tiap sisi, dan jalan toko ke kuil di depan gerbang barat. */
const LAYANG = { x0: 13, x1: 31 }, SILANG = [-208, -150, -96, -42, 56, 104, 146] as const, LEBAR_SILANG = 2.8, NEKO = { z: 7, w: 5.6, ujung: -98 }; // NEKO: jalan toko ke kuil
const JAUH_WARNA = ['#a9a19b', '#9c948f', '#a3a5a6', '#b0a89c'] as const;
type Selang = readonly [number, number];

/** Di luar ini kota cukup ringkas: jauh dari peron, dan dari kereta hanya sekilas. */
const ringkas = (z: number): boolean => z < -112 || z > 48;

/** Potongan [a, b] di antara lubang-lubang. */
function sela(a: number, b: number, lubang: readonly Selang[]): Selang[] {
  const out: Selang[] = []; let dari = a; for (const [p, q] of [...lubang].sort((s, t) => s[0] - t[0])) { if (p > dari) out.push([dari, Math.min(p, b)]); dari = Math.max(dari, q); } if (dari < b) out.push([dari, b]); return out;
}
interface Baris { readonly x: number; readonly arah: 1 | -1; readonly d: number; readonly lubang: readonly Selang[]; readonly lantai: (i: number) => number; readonly rumah: number; readonly toko: number; readonly benih: number }
/** Satu deret bangunan sejajar rel. `arah` = ke mana mukanya di sumbu x, `rumah` dan `toko` = bagian dari 7. */
function deret(j: Juru, z0: number, z1: number, o: Baris): void {
  let i = o.benih; for (const [a, b] of sela(z0, z1, o.lubang)) for (let z = a; b - z > 4.6; i++) {
    const sisa = b - z, w = Math.min(sisa, 5 + ((i * 7) % 5) * 0.75), lebar = sisa - w < 4.6 && sisa < 10 ? sisa : w, d = o.d - ((i * 3) % 3) * 0.6;
    j.di(o.x - o.arah * ((i * 5) % 3) * 0.25, 0, z + lebar / 2, (o.arah * Math.PI) / 2, () => { if ((i * 3) % 7 < o.rumah) rumah(j, lebar - 0.9, d - 1, i); else ruko(j, { w: lebar - 0.35, d, lantai: o.lantai(i), i, toko: (i * 5) % 7 < o.toko, tanda: i % 3 === 0, ringkas: ringkas(z) }); }); z += lebar;
  }
}

export function layKota(j: Juru, plan: StationPlan, r: Clear): void {
  const { x0, x1 } = plan.hall, barat = { x0: x0 - 9.2, x1: x0 - 3.4 }, timur = { x0: x1 + 4, x1: x1 + 9.8 }, silang = SILANG.map((z) => [z - LEBAR_SILANG, z + LEBAR_SILANG] as const), aula: Selang = [plan.hall.z0 - 1.5, plan.hall.z1 + 1.5];
  alas(j, plan, r, barat, timur);
  const dekat = [...silang, aula], tinggi = (n: number) => (i: number) => n + ((i * 5) % 3 === 0 ? 1 : 0);
  deret(j, r.z0, r.z1, { x: barat.x1 + 0.3, arah: -1, d: 9, lubang: dekat, lantai: tinggi(1), rumah: 4, toko: 4, benih: 2 });
  deret(j, r.z0, r.z1, { x: timur.x0 - 0.3, arah: 1, d: 9, lubang: dekat, lantai: tinggi(1), rumah: 4, toko: 4, benih: 5 });
  const neko: Selang = [NEKO.z - NEKO.w / 2, NEKO.z + NEKO.w / 2];
  deret(j, r.z0, r.z1, { x: barat.x0 - 0.3, arah: 1, d: 10, lubang: [...silang, neko], lantai: tinggi(2), rumah: 2, toko: 6, benih: 1 });
  deret(j, r.z0, r.z1, { x: timur.x1 + 0.3, arah: -1, d: 10, lubang: [...silang, [-2.6, 14.2]], lantai: tinggi(2), rumah: 2, toko: 6, benih: 9 });
  for (const s of [-1, 1] as const) belakang(j, r, s < 0 ? barat.x0 - 17 : timur.x1 + 17, s, [...silang, ...(s < 0 ? [[NEKO.z - 13, NEKO.z + 13] as const] : [])]);
  tepiRel(j, r, dekat); jaringan(j, r, barat.x1 - 0.35, timur.x0 + 0.35); nekoMichi(j, barat.x0); depanGerbang(j, plan, barat, timur); for (const ujung of [-1, 1] as const) jembatan(j, ujung > 0 ? r.z1 - 6 : r.z0 + 6, plan.platforms[0]!.y + 6);
}
type Jalur = { readonly x0: number; readonly x1: number };
function alas(j: Juru, { hall }: StationPlan, r: Clear, barat: Jalur, timur: Jalur): void {
  const y = -0.04; for (const [a, b, c, d] of [[-260, r.z0, hall.x0, r.z1], [hall.x1, r.z0, 304, r.z1], [hall.x0, r.z0, hall.x1, hall.z0], [hall.x0, hall.z1, hall.x1, r.z1]] as const) j.lantai(a, b, c, d, y, TANAH);
  for (const s of [barat, timur]) jalan(j, s.x0, r.z0, s.x1, r.z1); for (const z of SILANG) { jalan(j, -120, z - LEBAR_SILANG, barat.x0, z + LEBAR_SILANG); j.lantai(barat.x1, z - LEBAR_SILANG, timur.x0, z + LEBAR_SILANG, 0, ASPAL); jalan(j, timur.x1, z - LEBAR_SILANG, 164, z + LEBAR_SILANG); }
  j.lantai(LAYANG.x0 - 3, r.z0, LAYANG.x1 + 3, hall.z0 - 0.4, -0.02, '#87827d'); j.lantai(LAYANG.x0 - 3, hall.z1 + 0.4, LAYANG.x1 + 3, r.z1, -0.02, '#87827d');
}
/** Lapis kedua dan ketiga: kotak berjendela lukis, makin jauh makin pucat dan sedikit. */
function belakang(j: Juru, r: Clear, x: number, s: 1 | -1, lubang: readonly Selang[]): void {
  for (const [a, b] of sela(r.z0, r.z1, lubang)) { const n = Math.max(1, Math.round((b - a) / 10)), w = (b - a) / n; for (let k = 0; k < n; k++) { const i = Math.floor(j.rng() * 40), h = 7 + j.rng() * 6; j.di(x + s * j.rng() * 2, 0, a + w * (k + 0.5), 0, () => blok(j, 11, h, w - 1.2, i)); if (k % 2) pohon(j, x + s * 9, a + w * k, 6 + j.rng() * 2, k, true); } }
  for (let k = 0; k < 3; k++) for (let z = r.z0 + 8; z < r.z1; z += 17 + k * 5) { if (s < 0 && Math.abs(z - NEKO.z) < 24) continue; const h = 9 + k * 4 + j.rng() * 8; j.di(x + s * (24 + k * 30 + j.rng() * 10), 0, z + j.rng() * 4, 0, () => blok(j, 13 + k * 3, h, 12 + k * 3, Math.floor(j.rng() * 40), JAUH_WARNA[Math.floor(j.rng() * 4)]!)); }
}
/** Pagar, semak, dan pohon di antara halaman belakang dan rel layang. */
function tepiRel(j: Juru, r: Clear, lubang: readonly Selang[]): void {
  for (const [a, b] of sela(r.z0, r.z1, lubang)) for (const x of [LAYANG.x0 - 2, LAYANG.x1 + 2]) { pagar(j, x, a + 0.5, b - 0.5); for (let z = a + 6, i = 0; z < b - 3; z += 15 + j.rng() * 8, i++) { pohon(j, x + (x < 20 ? 0.2 : -0.2), z, 6.6 + j.rng() * 1.8, i, ringkas(z)); semak(j, x + (x < 20 ? 0.7 : -0.7), z - 4, x + (x < 20 ? 0.7 : -0.7), z - 1.5); } }
}
/** Tiang listrik di satu sisi tiap jalan, dengan kabel ke bangunan seberang. */
function jaringan(j: Juru, r: Clear, xb: number, xt: number): void {
  const langkah = 26; for (const [x, s] of [[xb, -1], [xt, 1]] as const) for (let z = r.z0 + 27, i = 0; z < r.z1 - 8; z += langkah, i++) { tiang(j, x, z, i, s); if (z + langkah < r.z1 - 8) kabelTiang(j, x, z, z + langkah); j.kabel([x, 7.4, z], [x + s * 6, 5.6 + (i % 3) * 0.5, z + 5 - (i % 2) * 9], 0.3, 0.018); if (i % 3 === 1) mobil(j, x + s * 4.35, z + 9, s > 0 ? Math.PI : 0, ['#c6bda9', '#6f8791', '#a86355', '#8d9a86'][i % 4]!); }
}
/** Jalan toko lurus di depan gerbang barat; ujungnya kuil di antara pohon. */
function nekoMichi(j: Juru, x0: number): void {
  const { z, w, ujung } = NEKO, a = w / 2; trotoar(j, ujung, z - a, x0, z + a, 0.02);
  for (const s of [-1, 1] as const) { let x = x0 - 11; for (let i = s > 0 ? 3 : 12; x > ujung + 12; i++) { const l = 5 + ((i * 7) % 4) * 0.7; j.di(x - l / 2, 0, z + s * a, s > 0 ? Math.PI : 0, () => { if (i % 5 === 4) rumah(j, l - 0.7, 8, i); else ruko(j, { w: l - 0.2, d: 9.6, lantai: 1 + (i % 3 === 1 ? 1 : 0), i, toko: true, tanda: i % 2 === 0 }); }); x -= l; } }
  j.di(x0 - 0.9, 0, z, Math.PI / 2, () => gapura(j, w - 0.3)); for (let x = x0 - 9, i = 0; x > ujung + 16; x -= 12, i++) { lampuKucing(j, x, z + (i % 2 ? a - 0.4 : 0.4 - a)); j.di(x - 6, 0, z, Math.PI / 2, () => lampion(j, w + 0.4, 5)); }
  j.di(ujung + 2, 0, z, Math.PI / 2, () => kuil(j)); for (let k = 0; k < 16; k++) pohon(j, ujung - 6 - (k % 4) * 7, z - 22 + Math.floor(k / 4) * 15 + (k % 3) * 2, 11 + (k % 3) * 2.5, k, true);
}
/** Yang langsung terlihat dari dalam aula: trotoar, papan arah ke kuil, pohon, dan zebra cross. */
function depanGerbang(j: Juru, { hall }: StationPlan, barat: Jalur, timur: Jalur): void {
  for (const [a, b, s] of [[barat.x1, hall.x0, -1], [hall.x1, timur.x0, 1]] as const) { trotoar(j, a, hall.z0 - 1.5, b, hall.z1 + 1.5); const tepi = s < 0 ? a : b; j.balok(0.18, 0.1, hall.z1 - hall.z0 + 3, '#a8a299', tepi, 0, 7); pohon(j, tepi - s * 0.9, 0.4, 5.2, 1); pohon(j, tepi - s * 0.9, 13.8, 5.6, 2); }
  for (const s of [barat, timur]) for (let x = s.x0 + 0.5; x < s.x1 - 0.4; x += 0.95) j.lantai(x, NEKO.z - 1.8, x + 0.5, NEKO.z + 1.8, 0.025, '#cfcbc0');
  j.di(barat.x1 + 0.7, 0, 4.2, Math.PI / 2, () => papanArah(j, 1)); j.di(timur.x0 - 0.7, 0, 4.2, -Math.PI / 2, () => papanArah(j, 1)); jalan(j, timur.x1, 10.6, 120, 14.2);
  for (const [z, w, i] of [[0.6, 6.2, 4], [7.15, 6.6, 17]] as const) j.di(timur.x1 + 0.3, 0, z, -Math.PI / 2, () => ruko(j, { w, d: 10, lantai: 2, i, toko: true, tanda: i === 17 }));
}
/** Jembatan jalan yang menutup ujung rel saat dilihat dari peron. */
function jembatan(j: Juru, z: number, y: number): void {
  const b = '#a39e98'; j.balok(150, 1.1, 9, b, 22, y, z, true); for (const s of [-1, 1]) { j.balok(150, 0.9, 0.3, '#8b9a90', 22, y + 1.1, z + s * 4.35); j.balok(150, 0.18, 0.5, '#8b847d', 22, y + 0.95, z + s * 4.5, true); }
  for (const x of [LAYANG.x0 - 2.2, LAYANG.x1 + 2.2, -22, 66]) j.balok(1.6, y, 5, b, x, 0, z);
}

/** Di luar rentang stasiun: gedung penutup pandangan di dua ujung rel. Disembunyikan waktu naik kereta. */
export function layJauh(j: Juru, r: Clear): void {
  for (const s of [-1, 1] as const) { const tepi = s > 0 ? r.z1 : r.z0; j.lantai(-260, Math.min(tepi, tepi + s * 160), 304, Math.max(tepi, tepi + s * 160), -0.04, TANAH);
    for (let k = 0; k < 3; k++) for (let x = -120 + k * 9; x < 164; x += 15 + k * 3) { const h = 12 + k * 7 + j.rng() * (8 + k * 4); j.di(x + j.rng() * 3, 0, tepi + s * (14 + k * 26), 0, () => blok(j, 13 + k * 3, h, 13, Math.floor(j.rng() * 40), JAUH_WARNA[Math.floor(j.rng() * 4)]!)); } }
}
