import * as THREE from 'three';
import { ABU, BESI, HITAM, HIJAU_TUA, KREM, type Mat, PUTIH, type Tukang, lukisan, pijar, polos } from './alat.ts';
import { PANEL } from './aula.ts';
import { ac, balkon, bidangKaca, jendela, tenda } from './bagian.ts';
import { jembatan, mobil, pagar, parkir, pohon, rumah, semak, sepeda } from './jalan.ts';
import { gedungJauh, ubinKecil } from './lukis.ts';
import { papanTegak, tulisan } from './papan.ts';

const KATA = ['カラオケ', '焼肉', '麻雀', 'ラーメン', '喫茶', '質屋', '酒場', '薬局', '古着', '映画', '占い', '時計'];
const RONA = [['#b0443a', '#f0e6d2'], ['#cfa94a', '#2a2228'], ['#334f7c', '#ecd9a4'], ['#d9d0bd', '#a83c33'], ['#3a746d', '#f0e6d2'], ['#2b272f', '#e0745c']] as const;
const kainPasar = lukisan(tulisan({ teks: '夕市', dasar: '#cda64c', huruf: '#7c2f28', tegak: true }, 192, 352));

/** Muka gedung dekat dengan jendela, balkon, AC, dan pipa sungguhan. Muka ke +z, alas di y = 0. */
interface Muka { readonly w: number; readonly h: number; readonly alas: number; readonly kisi: 'geser' | 'silang' | 'tiga'; readonly kusen: Mat; readonly balkon: Mat | null; readonly batas: number }
function mukaGedung(t: Tukang, m: Muka, benih: number): void {
  const n = Math.max(1, Math.round(m.w / 2.3)), s = m.w / n, lebar = Math.min(1.5, s - 0.7);
  for (let j = 0, y = m.alas; y + 2 < Math.min(m.h, m.batas); y += 2.9, j++) {
    t.balok(m.w + 0.06, 0.16, 0.12, polos('#928b82'), 0, y - 0.62, 0.05); t.balok(m.w + 0.1, 0.05, 0.18, KREM, 0, y - 0.46, 0.06);
    for (let i = 0; i < n; i++) t.rakit(-m.w / 2 + s * (i + 0.5), y, 0, 0, () => {
      const k = (benih * 5 + i * 3 + j * 7) % 8, teras = m.balkon && (i + j + benih) % 2 === 0;
      jendela(t, { w: lebar, h: teras ? 1.75 : 1.3, kaca: k, kusen: m.kusen, kisi: m.kisi });
      if (teras) t.rakit(0, -0.3, 0, 0, () => balkon(t, s - 0.24, m.balkon!, k % 4)); else if (k % 3 === 0) t.rakit(0.1, -0.95, 0, 0, () => ac(t)); else if (k % 3 === 1) t.rakit(0, 1.62, 0, 0, () => { t.balok(lebar + 0.4, 0.04, 0.5, polos('#7f8c93'), 0, 0, 0.25); for (const a of [-1, 1]) t.balok(0.03, 0.16, 0.4, BESI, a * lebar * 0.45, -0.14, 0.2); });
    });
  }
  const atas = Math.min(m.h, m.batas + 1); for (const [x, r] of [[-m.w / 2 + 0.12, 0.05], [m.w / 2 - 0.2, 0.035]] as const) { t.pipa([x, 0, 0.09], [x, atas, 0.09], r, KREM); for (let y = 0.5; y < atas; y += 1.6) t.balok(r * 3, 0.05, 0.14, ABU, x, y, 0.07); }
}
/** Lantai dasar di seberang jalan: pintu kaca, tenda, dan rolling door. */
function lantaiDasar(t: Tukang, w: number, i: number): void {
  t.balok(w, 0.35, 0.14, polos('#5f5a5e'), 0, 0, 0.05); t.balok(w, 0.5, 0.3, polos(RONA[i % 5]![0]), 0, 2.75, 0.12); t.balok(w + 0.06, 0.06, 0.36, PUTIH, 0, 3.25, 0.14);
  for (const s of [-1, 1]) { t.rakit(s * w * 0.24, 0.35, 0.02, 0, () => { bidangKaca(t, w * 0.4, 2.1, s < 0 ? 6 : i, 0, 1.05, 0.03); for (const k of [-1, 0, 1]) t.balok(0.07, 2.14, 0.1, BESI, k * w * 0.2, 0, 0.05); for (const y of [0, 0.8, 2.1]) t.balok(w * 0.4, 0.07, 0.1, BESI, 0, y, 0.05); }); }
  t.rakit(0, 2.75, 0.26, 0, () => tenda(t, w - 0.3, 0.9, RONA[i % 5]![0], '#d0c9bb'));
}

interface Bahan { readonly dekat: readonly Mat[]; readonly jauh: readonly Mat[] }
const ATAP = polos('#59545c'), KUSEN = ['#9c958a', '#8a7a72', '#a39d94', '#8d867c'].map(polos), KISI = ['silang', 'geser', 'tiga'] as const;
function buatBahan(): Bahan {
  const ubin = ubinKecil(), jauhTex = [0, 1, 2].map(gedungJauh);
  return {
    dekat: [['#a3907f', 0], ['#9a6f62', 1], ['#77858a', 0], ['#a79c87', 1], ['#b3aca2', 0], ['#7f7472', 1], ['#8f9a8c', 0], ['#8c8a94', 1]].map(([w, i]) => lukisan(i ? ubin : PANEL, w as string)),
    jauh: [['#a59689', 0], ['#98776b', 1], ['#808a92', 2], ['#aba08c', 1], ['#8d8793', 0], ['#9b9a9c', 2]].map(([w, i]) => lukisan(jauhTex[i as number]!, w as string)),
  };
}
function kotak(t: Tukang, b: Bahan, x: number, y: number, z: number, w: number, h: number, d: number, i: number): void {
  const m = b.dekat[i % 8]!; t.balok(w, h, d, [m, m, ATAP, ATAP, m, m], x, y, z, i % 2 ? 1.6 : 4); t.balok(w + 0.16, 0.3, d + 0.16, polos('#8f8a88'), x, y + h - 0.02, z);
}
/** Gedung latar yang jendelanya cukup dilukis. */
function siluet(t: Tukang, b: Bahan, x: number, z: number, w: number, h: number, d: number): void {
  const m = t.pilih(b.jauh), a = t.balok(w, h, d, [m, m, ATAP, ATAP, m, m], x, -1.3, z, 1), uv = a.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 8, uv.getY(i) / 12); atapGedung(t, x, h - 1.3, z, w, d);
}
/** Muka sepanjang gang depan: gedung di atas toko kiri, dan deret bercelah di kanan supaya matahari jatuh berpetak. */
function gangDepan(t: Tukang, b: Bahan): void {
  [[7.4, 5.4, 12], [2.2, 4.8, 9], [-3.1, 5.6, 15], [-9.9, 7.8, 10.5]].forEach(([z, w, h], i) => { kotak(t, b, -7.4, 3.7, z!, 5.6, h!, w!, i); t.rakit(-4.6, 3.7, z!, Math.PI / 2, () => mukaGedung(t, { w: w!, h: h!, alas: 1.05, kisi: KISI[i % 3]!, kusen: KUSEN[i]!, balkon: i % 2 ? null : [BESI, HITAM, HIJAU_TUA][i % 3]!, batas: 9 }, i)); });
  // Lantai dasar di balik toko, dan muka utara yang terlihat dari peron.
  t.balok(5.3, 5, 5.2, b.dekat[3]!, -7.45, -1.3, -11.2, 1.6); t.balok(3.4, 5, 19, b.dekat[2]!, -8.4, -1.3, 0.8, 4);
  t.rakit(-7.45, -0.1, -13.8, Math.PI, () => { lantaiDasar(t, 5, 1); mukaGedung(t, { w: 5.3, h: 14, alas: 4.9, kisi: 'geser', kusen: KUSEN[3]!, balkon: HIJAU_TUA, batas: 12 }, 4); });
  [[9.5, 5, 7], [-0.2, 3.4, 5], [-8.6, 3.4, 6.2]].forEach(([z, w, h], i) => {
    kotak(t, b, 11.4, -1.3, z!, 5, h!, w!, i + 1); t.rakit(8.9, -0.1, z!, -Math.PI / 2, () => { lantaiDasar(t, w!, i + 1); if (h! > 5.5) mukaGedung(t, { w: w!, h: h! - 1.2, alas: 4.1, kisi: 'geser', kusen: PUTIH, balkon: null, batas: 9 }, i + 3); });
    for (const s of [1, -1]) t.rakit(11.4, -0.1, z! + (s * w!) / 2, s > 0 ? 0 : Math.PI, () => mukaGedung(t, { w: 5, h: h! - 1, alas: 1.1, kisi: 'silang', kusen: KUSEN[i]!, balkon: null, batas: 9 }, i + (s > 0 ? 6 : 1)));
  });
  parkir(t, 8.9, 4.25, 5.1, '#b8564a'); parkir(t, 8.9, -4.4, 4.8, '#c9c4b8');
  mobil(t, 7.2, -0.1, -10.5, 0, '#6d8794'); mobil(t, 7.2, -0.1, 16, 0, '#d2ccbf'); for (const z of [13, 20, 27, -12.2]) pohon(t, 8.45, -0.1, z, 4.4);
}
/** Deret bangunan dengan jendela sungguhan di sepanjang satu garis. `ry` memutar muka ke arah pemain. */
function deret(t: Tukang, b: Bahan, x: number, z0: number, z1: number, y: number, ry: number, benih: number): void {
  const arah = ry > 0 ? 1 : -1; let z = z0;
  for (let i = benih; z > z1; i++) {
    const kecil = (i * 3) % 5 < 2, w = kecil ? 6.2 : 5.4 + ((i * 7) % 4) * 0.9, h = 7.4 + ((i * 5) % 4) * 1.9, mundur = ((i * 3) % 4) * 0.4;
    t.rakit(x - arah * mundur, y, z - w / 2, ry, () => {
      if (kecil) { rumah(t, w - 0.6, 6.5, b.dekat[(i * 3) % 8]!, i % 2 ? '#5d6472' : '#80594c', i); return; }
      kotak(t, b, 0, 0, -4, w - 0.3, h, 8, i); if (i % 3) lantaiDasar(t, w - 0.3, i); else { t.rakit(-0.6, 0.9, 0, 0, () => jendela(t, { w: 1.6, h: 1.5, kaca: i % 8, kusen: KUSEN[i % 4]!, kisi: 'tiga' })); t.balok(1, 2.2, 0.08, polos('#565e66'), w / 2 - 1.1, 0.1, 0.04); t.balok(1.5, 0.08, 0.7, ABU, w / 2 - 1.1, 2.5, 0.35); }
      mukaGedung(t, { w: w - 0.3, h, alas: 4.1, kisi: KISI[i % 3]!, kusen: KUSEN[i % 4]!, balkon: i % 2 ? null : [BESI, HIJAU_TUA, KREM][i % 3]!, batas: 13 }, i); atapGedung(t, 0, h + 0.1, -4, w - 0.4, 7.6);
    });
    z -= w + (i % 4 === 0 ? 1.1 : 0.15);
  }
}
export function bangunKota(t: Tukang): void {
  const b = buatBahan(); gangDepan(t, b);
  t.tanpaBayangan(() => {
    // Tepi kanan: jalan sampai tembok penahan, lalu gang di seberang rel. Kiri: deret di belakang kereta.
    deret(t, b, 17, 42, -14.4, -0.1, -Math.PI / 2, 1); deret(t, b, 15.6, -15, -99, -1.27, -Math.PI / 2, 4); deret(t, b, -13.6, -15, -99, -1.3, Math.PI / 2, 9);
    [[-11.5, 7, 9], [-3.6, 8.2, 11], [4.8, 8.2, 8.5]].forEach(([x, w, h], i) => { kotak(t, b, x!, -1.3, 19, w!, h!, 8, i + 4); t.rakit(x!, -1.3, 15, Math.PI, () => mukaGedung(t, { w: w!, h: h!, alas: 5.9, kisi: 'silang', kusen: KUSEN[i]!, balkon: i === 1 ? BESI : null, batas: 12 }, i + 6)); });
    for (let z = 46; z > -125; z -= 9) { siluet(t, b, 31 + t.rng() * 3, z, 11, 12 + t.rng() * 15, 8.7); siluet(t, b, -30 - t.rng() * 2, z, 11, 17 + t.rng() * 18, 8.8); }
    for (let i = 0; i < 9; i++) { siluet(t, b, -28 + i * 7.6, 47 + t.rng() * 4, 7.4, 11 + t.rng() * 14, 9); const x = -52 + i * 13; if (Math.abs(x) > 8) siluet(t, b, x, -124 - t.rng() * 8, 11, 16 + t.rng() * 26, 10); siluet(t, b, -40 + i * 10, -196, 10.3, 26 + t.rng() * 30, 10); }
    jembatan(t, -106); pagar(t, 9.4, -14.8, 9.4, -99, -1.3, 1.5); pagar(t, -9.6, -14.6, -9.6, -99, -1.3, 1.5); pagar(t, 4.95, -14.5, 60, -14.5, -0.02, 1.15, polos('#6d8078'));
    semak(t, 14.6, -1.3, -16, -98); for (const z of [-19, -33, -52, -71, -88]) { pohon(t, 14.3, -1.27, z, 4.6); pohon(t, -11.4, -1.3, z - 5, 5.2); }
    for (const [z, w] of [[-24, '#c9c4b8'], [-41, '#6d8794'], [-60, '#a8564a'], [-78, '#d2ccbf']] as const) mobil(t, 12, -1.26, z, 0, w); for (const z of [-29, -30, -47]) sepeda(t, 14.1, -1.26, z, 1.3, '#56707e');
  });
  papanJauh(t); papanLorong(t); jaringan(t);
}
/** Menara air, ruang lift, dan antena supaya garis langit tidak rata. */
function atapGedung(t: Tukang, x: number, y: number, z: number, w: number, d: number): void {
  t.balok(w + 0.2, 0.5, d + 0.2, polos('#8f8a8c'), x, y - 0.1, z); const k = t.rng();
  if (k < 0.45) { t.tabung(1, 1.5, polos('#a9a5a3'), x - w * 0.2, y + 1.3, z, 1, 14); t.tabung(1.02, 0.3, polos('#8f8a8c'), x - w * 0.2, y + 2.8, z, 0.3, 14); for (const a of [-1, 1]) for (const b of [-1, 1]) t.balok(0.12, 1.1, 0.12, BESI, x - w * 0.2 + a * 0.6, y + 0.3, z + b * 0.6); }
  else if (k < 0.8) { t.balok(w * 0.4, 1.8, d * 0.4, polos('#9c9797'), x + w * 0.15, y + 0.3, z); t.balok(w * 0.42, 0.14, d * 0.42, polos('#7e797b'), x + w * 0.15, y + 2.1, z); }
  if (k > 0.35) { t.balok(0.07, 3, 0.07, BESI, x + w * 0.3, y + 0.3, z); for (const v of [2.2, 2.7, 3.1]) t.balok(1.1, 0.05, 0.05, BESI, x + w * 0.3, y + v, z); }
}
function papanJauh(t: Tukang): void {
  let k = 0;
  for (let z = -20; z > -100; z -= 5.5) for (const sisi of [-1, 1]) {
    const n = k++ % KATA.length, [dasar, huruf] = RONA[(n * 5) % 6]!, h = 1.1 * [...KATA[n]!].length + 0.6 + (n % 2) * 0.5, x = sisi < 0 ? -13.2 : 14.9;
    papanTegak(t, { teks: KATA[n]!, dasar, huruf, gaya: n % 2 ? 'pita' : 'lis' }, 1.1, h, x, sisi < 0 ? 3.5 + t.rng() * 5 : 1.6 + t.rng() * 1.6, z, 0);
    if (sisi > 0) t.balok(0.1, 4, 0.1, BESI, x, -1.3, z - 0.2).castShadow = false;
  }
}
/** Papan yang menjorok bertumpuk di atas lorong, spanduk, dan lampu jalan bulat. */
function papanLorong(t: Tukang): void {
  const isi = [[8.6, 4.4, 2.9, 1.1, '焼肉', 3], [6.4, 4.6, 4.4, 0.95, 'カラオケ', 0], [4.2, 4.5, 2.6, 1.05, '麻雀', 2], [1.6, 4.5, 4.2, 0.92, 'ラーメン', 1], [-0.9, 4.4, 2.7, 1.05, '古着', 4], [-3, 4.7, 4.4, 0.95, '夜行喫茶', 0], [-5.6, 4.4, 2.7, 1, '占い', 5], [-8.2, 4.5, 3.4, 0.95, 'まんが', 1], [-11, 4.4, 2.8, 1, '薬局', 4]] as const;
  isi.forEach(([z, y, h, w, teks, r], i) => {
    const [dasar, huruf] = RONA[r]!; papanTegak(t, { teks, dasar, huruf, gaya: i % 2 ? 'pita' : 'lis' }, w, h, -4.1 + w / 2 + (i % 3) * 0.12, y, z, -1);
    if (i % 2) papanTegak(t, { teks: KATA[(i * 5) % KATA.length]!, dasar: huruf, huruf: dasar }, 0.95, 3.4, 8.35, 1.9 + (i % 4), z, 1);
  });
  for (const [x, z] of [[2.95, -2.6], [-2.95, -8.6], [2.95, -12.2]] as const) lampuJalan(t, x, z);
}
function lampuJalan(t: Tukang, x: number, z: number): void {
  const tiang = polos('#5b6a68'), tua = polos('#43504f');
  t.bergaris(() => t.rakit(x, 0, z, 0, () => {
    t.tabung(0.17, 0.08, tua, 0, 0, 0, 0.17, 20); t.tabung(0.13, 0.42, tiang, 0, 0.08, 0, 0.1, 16); t.tabung(0.12, 0.05, tua, 0, 0.5, 0, 0.12, 16); t.tabung(0.06, 4, tiang, 0, 0.55, 0, 0.05, 14); for (const y of [1.1, 2.75, 4.05]) t.tabung(0.08, 0.06, tua, 0, y, 0, 0.08, 14); t.tabung(0.05, 0.22, tua, 0, 4.55, 0, 0.005, 12);
    for (const s of [-1, 1]) {
      t.pipa([0, 4.32, 0], [s * 0.6, 4.32, 0], 0.028, tiang); t.pasang(new THREE.TorusGeometry(0.2, 0.016, 6, 12, Math.PI / 2), tiang, [s * 0.05, 4.1, 0], [0, s < 0 ? Math.PI : 0, 0]);
      t.tabung(0.09, 0.07, tua, s * 0.6, 4.32, 0, 0.11, 16); t.pasang(new THREE.SphereGeometry(0.17, 20, 14), pijar('#e9e4d8'), [s * 0.6, 4.54, 0]); t.tabung(0.1, 0.05, tua, s * 0.6, 4.68, 0, 0.03, 16);
      t.pipa([s * 0.06, 4.06, 0], [s * 0.68, 4.06, 0], 0.014, BESI); t.pipa([s * 0.06, 3.02, 0], [s * 0.68, 3.02, 0], 0.014, BESI);
    }
  }));
  for (const s of [-1, 1]) t.rakit(x + s * 0.38, 3.54, z, 0, () => spanduk(t));
  t.noda(x, z, 0.26); t.padat(x, z, 0.24, 0.24, 4);
}
function spanduk(t: Tukang): void {
  t.balok(0.5, 0.96, 0.012, polos('#8f3a30'), 0, -0.48, 0); for (const s of [1, -1]) t.bidang(0.5, 0.88, kainPasar, [0, 0, s * 0.008], [0, s < 0 ? Math.PI : 0, 0]);
}
/** Tiang listrik dengan trafo dan isolator, kabel melengkung, dan pagar rel. */
function jaringan(t: Tukang): void {
  for (let z = 4; z > -90; z -= 14) {
    t.tabung(0.17, 10, polos('#a19c98'), 10.4, -1.3, z, 0.12, 14); for (const y of [7.6, 6.9]) { t.balok(1.9, 0.1, 0.1, BESI, 10.4, y, z); for (const x of [-0.8, -0.3, 0.8]) t.tabung(0.04, 0.12, PUTIH, 10.4 + x, y + 0.1, z, 0.03, 8); }
    t.tabung(0.26, 0.7, polos('#77787f'), 10.78, 5.9, z, 0.26, 16); t.tabung(0.28, 0.05, ABU, 10.78, 6.6, z, 0.28, 16); t.balok(0.5, 0.05, 0.3, BESI, 10.6, 5.85, z); for (let k = 0; k < 4; k++) t.balok(0.22, 0.025, 0.025, BESI, 10.4, 1.6 + k * 0.45, z);
    for (const [x, y] of [[9.6, 7.82], [10.1, 7.82], [11.2, 7.82], [9.7, 7.1]] as const) for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, turun = (u: number) => y - Math.sin(u * Math.PI) * 0.35; t.pipa([x, turun(a), z - a * 14], [x, turun(b), z - b * 14], 0.016, HITAM, 4); }
  }
  for (const [x, y] of [[-4.8, 5.4], [6.6, 5.4], [-6.7, 5.7]] as const) t.balok(0.03, 0.03, 66, HITAM, x, y, -48);
}
