import * as THREE from 'three';
import { ABU, BESI, HITAM, KREM, MERAH, PUTIH, type Tukang, dalam, lukisan, nyala, pijar, polos } from './alat.ts';
import { kemasan } from './label.ts';
import { poster, tulisan } from './papan.ts';

/** Barang di muka toko. Sumbu toko: x = kanan, +z = keluar ke jalan, meja setinggi 0,97 m. */
const TEMBAGA = polos('#a97c5a'), KAYU_TUA = polos('#5b4036');
const kaca = new THREE.MeshBasicMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.22, depthWrite: false });

/** Mesin tiket makanan: tombol bergambar, layar, dan celah uang. */
export function mesinTiket(t: Tukang, x: number, z: number): void {
  t.rakit(x, 0, z, 0, () => {
    t.balok(0.62, 1.5, 0.4, polos('#b9b2a4'), 0, 0.06, 0); t.balok(0.66, 0.06, 0.44, HITAM, 0, 0, 0); t.balok(0.66, 0.12, 0.44, MERAH, 0, 1.56, 0); t.balok(0.54, 0.8, 0.02, polos('#4b474e'), 0, 0.68, 0.205);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const y = 1.34 - j * 0.155; t.balok(0.108, 0.12, 0.025, polos('#d8d1c1'), -0.19 + i * 0.127, y, 0.215); t.balok(0.09, 0.06, 0.008, polos(['#a5644c', '#c9a452', '#6d8494', '#7a8f5c'][(i + j) % 4]!), -0.19 + i * 0.127, y + 0.05, 0.23); t.balok(0.07, 0.014, 0.008, HITAM, -0.19 + i * 0.127, y + 0.018, 0.23); }
    t.balok(0.18, 0.09, 0.02, pijar('#7fd0a2'), -0.14, 0.72, 0.215); t.balok(0.12, 0.02, 0.03, HITAM, 0.14, 0.78, 0.215); t.tabung(0.02, 0.02, ABU, 0.14, 0.72, 0.215); t.balok(0.32, 0.14, 0.03, HITAM, 0, 0.42, 0.2); t.balok(0.36, 0.03, 0.06, ABU, 0, 0.4, 0.21);
  });
}
/** Mangkuk soba berkuah dengan mi, potongan daun bawang, dan sumpit di atasnya. */
function mangkuk(t: Tukang, x: number, z: number, warna: string): void {
  t.tabung(0.065, 0.02, polos(warna), x, 0.97, z, 0.065, 18); t.tabung(0.075, 0.08, polos(warna), x, 0.985, z, 0.125, 20); t.pasang(new THREE.TorusGeometry(0.122, 0.008, 6, 22), PUTIH, [x, 1.065, z], [Math.PI / 2, 0, 0]); t.tabung(0.112, 0.008, polos('#7a4a2c'), x, 1.053, z, 0.112, 18);
  for (let k = 0; k < 4; k++) t.pasang(new THREE.TorusGeometry(0.03 + k * 0.016, 0.007, 5, 14, 4.2), polos('#c8ab7a'), [x - 0.015, 1.064, z + 0.01], [Math.PI / 2, 0, k * 1.7]);
  for (let k = 0; k < 3; k++) t.tabung(0.014, 0.01, polos('#6d9a55'), x + 0.055 - k * 0.02, 1.062, z - 0.05 + k * 0.02, 0.014, 8);
  for (const s of [-0.01, 0.012]) t.pipa([x - 0.15, 1.076, z + 0.05 + s], [x + 0.14, 1.076, z + 0.03 + s * 1.6], 0.005, KAYU_TUA, 6);
}
export function isiSoba(t: Tukang, w: number): void {
  for (let i = 0; i < 4; i++) { const x = -1.3 + i * 0.85; if (i % 2 === 0) mangkuk(t, x, 0.16, i ? '#47627e' : '#94423a'); bumbu(t, x + 0.42, 0.02); }
  for (const x of [-0.95, 0.85]) { t.tabung(0.22, 0.34, ABU, x, 0.97, -0.8, 0.22, 22); for (const y of [1.0, 1.29]) t.tabung(0.228, 0.025, KREM, x, y, -0.8, 0.228, 22); for (const s of [-1, 1]) t.pasang(new THREE.TorusGeometry(0.045, 0.01, 6, 10), BESI, [x + s * 0.23, 1.2, -0.8], [0, 0, 0]); t.pipa([x + 0.05, 1.25, -0.8], [x + 0.24, 1.62, -0.72], 0.01, KREM); t.pipa([x - 0.05, 1.25, -0.8], [x - 0.2, 1.58, -0.7], 0.01, TEMBAGA); }
  t.balok(w - 1.5, 0.28, 0.6, polos('#8d8b8c'), 0, 2.38, -0.85); t.balok(w - 1.4, 0.05, 0.66, ABU, 0, 2.34, -0.85); // tudung asap
  for (let i = 0; i < 8; i++) t.rakit(-1.55 + i * 0.44, 1.98, -0.5, 0, () => { t.balok(0.15, 0.36, 0.012, dalam('#dccfb0'), 0, 0, 0); for (let k = 0; k < 4; k++) t.balok(0.07, 0.045, 0.014, dalam(k ? '#4a3833' : '#a5443a'), 0, 0.28 - k * 0.075, 0); });
  t.pipa([-1.7, 2.36, -0.5], [1.7, 2.36, -0.5], 0.012, KAYU_TUA);
  for (let i = 0; i < 3; i++) t.rakit(-1.15 + i * 1.1, 0.34, 0.325, 0, () => { t.balok(0.5, 0.36, 0.025, KAYU_TUA, 0, 0, 0); t.balok(0.44, 0.3, 0.03, polos('#d9cfb8'), 0, 0.03, 0); t.tabung(0.09, 0.012, polos('#94423a'), -0.1, 0.18, 0.018, 0.09, 18).rotation.x = Math.PI / 2; for (let k = 0; k < 3; k++) t.balok(0.13, 0.025, 0.034, HITAM, 0.11, 0.1 + k * 0.07, 0); });
}
/** Tempat sumpit, botol kecap, dan stoples cabai di atas meja. */
function bumbu(t: Tukang, x: number, z: number): void {
  t.balok(0.26, 0.02, 0.12, KAYU_TUA, x, 0.97, z); t.tabung(0.034, 0.12, polos('#8a5a3c'), x - 0.08, 0.99, z, 0.038, 12); for (let k = 0; k < 6; k++) t.pipa([x - 0.08 + Math.cos(k) * 0.015, 1.05, z + Math.sin(k) * 0.015], [x - 0.08 + Math.cos(k) * 0.03, 1.2, z + Math.sin(k) * 0.03], 0.005, polos('#c9ab7e'), 5);
  t.tabung(0.026, 0.09, polos('#3d2a26'), x, 0.99, z, 0.024, 12); t.tabung(0.012, 0.03, MERAH, x, 1.08, z, 0.01, 10); t.tabung(0.026, 0.06, polos('#b5563c'), x + 0.08, 0.99, z, 0.026, 12); t.tabung(0.028, 0.018, PUTIH, x + 0.08, 1.05, z, 0.028, 12);
}

const WARNA = ['#b54a3a', '#cda345', '#4a7699', '#5c8a63', '#d2c9b6', '#a8587a', '#c97a45'];
/** Mesin mainan kapsul bertumpuk dua. */
export function kapsul(t: Tukang, x: number, z: number, warna: string): void {
  t.rakit(x, 0, z, 0, () => {
    for (const y of [0.1, 0.72]) {
      t.balok(0.4, 0.6, 0.36, polos(warna), 0, y, 0); t.balok(0.33, 0.27, 0.02, polos('#3a3a44'), 0, y + 0.3, 0.175); t.balok(0.43, 0.035, 0.39, PUTIH, 0, y + 0.59, 0);
      for (let k = 0; k < 12; k++) { const u = -0.12 + (k % 4) * 0.08, v = y + 0.345 + Math.floor(k / 4) * 0.068, m = polos(WARNA[(k * 3 + (y > 0.5 ? 2 : 0)) % 7]!); t.pasang(new THREE.SphereGeometry(0.036, 10, 7), m, [u, v, 0.195]); }
      t.balok(0.35, 0.02, 0.05, PUTIH, 0, y + 0.29, 0.2); t.tabung(0.05, 0.03, PUTIH, 0.08, y + 0.17, 0.185, 0.05, 16).rotation.x = Math.PI / 2; t.balok(0.085, 0.02, 0.03, ABU, 0.08, y + 0.175, 0.205); t.balok(0.13, 0.11, 0.02, HITAM, -0.08, y + 0.07, 0.178); t.balok(0.12, 0.08, 0.012, PUTIH, -0.09, y + 0.2, 0.185);
    }
    for (const s of [-1, 1]) t.balok(0.06, 0.1, 0.3, BESI, s * 0.14, 0, 0);
  });
}
/** Rak kawat berisi koran terlipat, menghadap jalan. */
export function rakKoran(t: Tukang, x: number, z: number): void {
  t.rakit(x, 0, z, 0, () => {
    for (const s of [-1, 1]) { t.pipa([s * 0.3, 0, 0.14], [s * 0.3, 1.12, -0.14], 0.014, BESI); t.pipa([s * 0.3, 0, -0.18], [s * 0.3, 1.12, -0.14], 0.014, BESI); }
    for (let j = 0; j < 3; j++) { const y = 0.22 + j * 0.3, d = 0.11 - j * 0.075; t.pipa([-0.3, y, d], [0.3, y, d], 0.01, BESI); t.pipa([-0.3, y + 0.12, d + 0.05], [0.3, y + 0.12, d + 0.05], 0.01, BESI); for (let i = 0; i < 3; i++) { const u = -0.195 + i * 0.195, g = t.rakit(u, y + 0.01, d + 0.01, 0, () => { t.balok(0.17, 0.25, 0.03, PUTIH, 0, 0, 0); t.balok(0.15, 0.045, 0.034, polos((i + j) % 2 ? '#3d5478' : '#a83c33'), 0, 0.19, 0); t.balok(0.07, 0.07, 0.034, ABU, -0.035, 0.1, 0); for (let k = 0; k < 3; k++) t.balok(0.055, 0.01, 0.034, ABU, 0.045, 0.1 + k * 0.025, 0); }); g.rotation.x = -0.2; } }
    t.balok(0.62, 0.13, 0.02, polos('#3d5478'), 0, 1.1, -0.13); for (let k = 0; k < 4; k++) t.balok(0.07, 0.06, 0.024, PUTIH, -0.2 + k * 0.13, 1.135, -0.13);
  });
}
function stoples(t: Tukang, x: number, z: number, warna: string): void {
  t.tabung(0.075, 0.03, ABU, x, 0.97, z, 0.075, 18); for (let k = 0; k < 15; k++) { const a = k * 2.4; t.pasang(new THREE.SphereGeometry(0.028, 8, 6), polos(k % 3 ? warna : '#d8d1c1'), [x + Math.cos(a) * 0.04, 1.03 + Math.floor(k / 5) * 0.045, z + Math.sin(a) * 0.04]); }
  const g = t.tabung(0.08, 0.2, kaca, x, 1.0, z, 0.08, 18); g.castShadow = g.userData.garis = false; t.tabung(0.07, 0.04, MERAH, x, 1.2, z, 0.06, 18); t.tabung(0.018, 0.025, MERAH, x, 1.24, z, 0.018, 10);
}
/** Meja kios: baki berisi benda berbeda-beda, stoples permen, mesin kasir, dan renteng jajanan. */
export function isiWarung(t: Tukang, w: number): void {
  for (let i = 0; i < 4; i++) t.rakit(-1.5 + i * 0.6, 0.97, 0.14, 0, () => {
    t.balok(0.54, 0.02, 0.46, polos('#4a3f3b'), 0, 0, 0); for (const s of [-1, 1]) { t.balok(0.54, 0.1, 0.02, TEMBAGA, 0, 0, s * 0.23); t.balok(0.02, 0.1, 0.46, TEMBAGA, s * 0.26, 0, 0); }
    for (let k = 0; k < 12; k++) isiBaki(t, i, k, -0.18 + (k % 4) * 0.12, -0.14 + Math.floor(k / 4) * 0.14);
    t.balok(0.17, 0.1, 0.012, PUTIH, 0, 0.05, 0.25); t.balok(0.1, 0.02, 0.014, MERAH, 0, 0.1, 0.25); t.balok(0.07, 0.016, 0.014, ABU, 0, 0.072, 0.25);
  });
  for (const [x, c] of [[0.92, '#a8587a'], [1.1, '#cda345'], [1.28, '#5c8a63']] as const) stoples(t, x, 0.2, c);
  t.balok(0.36, 0.13, 0.32, polos('#77757c'), 1.6, 0.97, 0.05); t.balok(0.32, 0.14, 0.04, HITAM, 1.6, 1.14, -0.04); t.balok(0.26, 0.09, 0.01, pijar('#7fd0a2'), 1.6, 1.165, -0.015); for (let k = 0; k < 9; k++) t.balok(0.04, 0.012, 0.03, PUTIH, 1.53 + (k % 3) * 0.055, 1.1, 0.06 + Math.floor(k / 3) * 0.045);
  for (let i = 0; i < 6; i++) { const x = -w * 0.37 + i * 0.68; t.pipa([x, 2.6, 0.1], [x, 1.86, 0.1], 0.004, BESI, 4); for (let k = 0; k < 4; k++) t.rakit(x, 1.86 + k * 0.19, 0.1, (t.rng() - 0.5) * 0.4, () => kemasan(t, i % 2 ? 0 : 4, 0, 0, 0, 0.9, 0.035)); }
  for (let i = 0; i < 5; i++) t.rakit(-1.5 + i * 0.74, 0.62, 0.38, 0, () => { t.balok(0.3, 0.41, 0.03, PUTIH, 0, -0.2, 0); t.bidang(0.28, 0.39, lukisan(poster(i + 2)), [0, 0.005, 0.018]); });
}
function isiBaki(t: Tukang, jenis: number, k: number, x: number, z: number): void {
  const m = polos(WARNA[(jenis * 2 + Math.floor(k / 4)) % 7]!);
  if (jenis === 0) { t.tabung(0.055, 0.11, PUTIH, x, 0.02, z, 0.055, 3); t.balok(0.05, 0.05, 0.05, HITAM, x, 0.02, z + 0.012); } // nasi kepal
  else if (jenis === 1) { t.tabung(0.04, 0.13, m, x, 0.02, z, 0.05, 12); t.tabung(0.052, 0.012, PUTIH, x, 0.15, z, 0.052, 12); } // mi cangkir
  else if (jenis === 2) { t.pasang(new THREE.SphereGeometry(0.05, 12, 8), polos(k % 5 ? '#cf8b3f' : '#d8a24a'), [x, 0.065, z]); t.tabung(0.008, 0.015, polos('#4d7048'), x, 0.11, z); } // jeruk
  else kemasan(t, 1 + Math.floor(k / 4) * 5, x, 0.02, z, 0.85, 0.05);
}

/** Pintu gulung: bilah bersela gelap, pita cat, rumah gulungan, rel, gembok, dan papan libur yang digantung. */
export function pintuGulung(t: Tukang, w: number): void {
  t.balok(w, 2.7, 0.02, HITAM, 0, 0, -0.1);
  for (let i = 0; i < 25; i++) { const y = 0.12 + i * 0.096, cat = i >= 7 && i <= 11 ? '#5f7f82' : i === 6 || i === 12 ? '#c9c1b0' : i % 6 === 4 ? '#8b8582' : '#979190'; t.balok(w, 0.08, 0.04, polos(cat), 0, y, -0.06); t.balok(w, 0.014, 0.05, polos('#b7b0ab'), 0, y + 0.068, -0.058); }
  t.balok(w + 0.08, 0.24, 0.3, polos('#6b6769'), 0, 2.48, 0.02); t.balok(w + 0.12, 0.04, 0.34, ABU, 0, 2.46, 0.02); for (const x of [-1.2, 0, 1.2]) t.balok(0.05, 0.25, 0.32, polos('#57545a'), x, 2.475, 0.02);
  t.balok(w, 0.12, 0.09, ABU, 0, 0, -0.03); t.balok(w, 0.03, 0.1, HITAM, 0, 0, -0.03); for (const x of [-0.7, 0.7]) { t.balok(0.3, 0.03, 0.05, HITAM, x, 0.17, 0.0); t.balok(0.09, 0.09, 0.04, TEMBAGA, x, 0.03, 0.035); t.pasang(new THREE.TorusGeometry(0.03, 0.008, 6, 10, Math.PI), ABU, [x, 0.12, 0.035]); }
  for (const s of [-1, 1]) t.balok(0.08, 2.5, 0.14, polos('#57545a'), s * (w / 2 + 0.01), 0, -0.02);
  t.rakit(-0.45, 1.62, 0.02, 0, () => { t.balok(0.74, 0.36, 0.03, KAYU_TUA, 0, -0.18, 0); t.bidang(0.68, 0.3, lukisan(tulisan({ teks: '本日休業', kecil: 'LIBUR', dasar: '#dcd3bf', huruf: '#3a3036', gaya: 'petunjuk' }, 512, 224)), [0, 0, 0.017]); for (const s of [-1, 1]) t.pipa([s * 0.3, 0.18, 0], [0, 0.44, 0], 0.006, BESI); t.tabung(0.02, 0.03, BESI, 0, 0.43, 0); });
  t.rakit(0.75, 1.5, 0.0, -0.0, () => { t.balok(0.42, 0.56, 0.012, PUTIH, 0, -0.28, 0); t.balok(0.42, 0.1, 0.014, MERAH, 0, 0.18, 0); for (let k = 0; k < 5; k++) t.balok(k === 4 ? 0.18 : 0.32, 0.02, 0.014, ABU, 0, 0.08 - k * 0.07, 0); });
  t.rakit(1.22, 1.28, 0.0, 0, () => { t.balok(0.3, 0.42, 0.012, PUTIH, 0, -0.2, 0); t.bidang(0.28, 0.4, nyala(poster(5), 0.75), [0, 0.01, 0.008]); });
}
