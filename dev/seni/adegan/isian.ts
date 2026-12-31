import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ABU, BESI, HITAM, KREM, MERAH, PUTIH, type Tukang, lukisan, nyala, pijar, polos } from './alat.ts';
import { GERBANG, KAYU } from './aula.ts';
import { poster, tulisan } from './papan.ts';
import type { Tempat } from './tempat.ts';

/** Properti di jalan dan peron. Tiap model Blender punya pengganti sederhana dari kode. */
function gerbangLama(t: Tukang, x: number): void {
  const badan = polos('#bdbbb8');
  t.rakit(x, 0, GERBANG, 0, () => {
    t.pasang(new RoundedBoxGeometry(0.34, 1.05, 1.9, 3, 0.06), badan, [0, 0.525, 0]); t.balok(0.36, 0.05, 1.7, HITAM, 0, 1.03, 0); t.balok(0.36, 0.1, 1.8, polos('#5d5b62'), 0, 0, 0); for (const s of [-1, 1]) { t.balok(0.01, 0.5, 1.3, polos('#8f8d8c'), s * 0.171, 0.3, 0); t.balok(0.012, 0.07, 1.86, polos('#4b7d62'), s * 0.171, 0.86, 0); }
    t.bidang(0.24, 0.2, nyala(tulisan({ teks: 'タッチ', dasar: '#234a80', huruf: '#dff1ff' }, 256, 200)), [0, 1.09, 0.6], [-Math.PI / 2, 0, 0]); t.bidang(0.2, 0.2, nyala(tulisan({ teks: '↑', dasar: '#1d3f30', huruf: '#7fe0a6' }, 128, 128)), [0, 0.72, 0.955]);
  });
}
function mesinLama(t: Tukang, x: number, z: number, ry: number, warna: string): void {
  t.rakit(x, 0, z, ry, () => {
    const b = polos(warna), minum = ['#b54a3a', '#cda345', '#4a7699', '#5c8a63', '#a8587a', '#6a5b91']; t.balok(1, 1.86, 0.7, b, 0, 0.04, 0); t.balok(1.02, 0.04, 0.72, polos('#4a474e'), 0, 0, 0); t.balok(0.86, 1.02, 0.02, pijar('#dedace'), 0, 0.82, 0.352);
    for (let j = 0; j < 3; j++) { t.balok(0.86, 0.025, 0.08, ABU, 0, 0.86 + j * 0.32, 0.38); for (let i = 0; i < 8; i++) { const u = -0.36 + i * 0.103, m = polos(minum[(i * 5 + j) % 6]!); t.tabung(0.034, 0.15, m, u, 0.885 + j * 0.32, 0.385, 0.034, 8); t.tabung(0.026, 0.04, PUTIH, u, 1.035 + j * 0.32, 0.385, 0.016, 8); t.balok(0.05, 0.018, 0.012, pijar('#6fa3cf'), u, 0.863 + j * 0.32, 0.422); } }
    for (const s of [-1, 1]) t.balok(0.05, 1.8, 0.09, b, s * 0.46, 0.06, 0.38); t.balok(0.88, 0.06, 0.09, b, 0, 1.84, 0.38); t.balok(0.88, 0.05, 0.08, b, 0, 0.78, 0.38); t.balok(0.7, 0.2, 0.02, HITAM, -0.05, 0.22, 0.36); t.balok(0.74, 0.03, 0.05, ABU, -0.05, 0.42, 0.37); t.balok(0.14, 0.26, 0.02, HITAM, 0.32, 0.5, 0.358);
  });
}
function papanLipatLama(t: Tukang, x: number, z: number, ry: number, i: number): void {
  const rangka = polos('#6b4334'), gambar = lukisan(poster(i));
  t.rakit(x, 0, z, ry, () => { for (const s of [-1, 1]) { const g = t.rakit(0, 0.56, s * 0.17, s < 0 ? Math.PI : 0, () => { t.balok(0.62, 0.98, 0.025, rangka, 0, -0.49, 0); t.bidang(0.6, 0.86, gambar, [0, 0.02, 0.014]); for (const k of [-1, 1]) t.balok(0.05, 1.15, 0.05, rangka, k * 0.33, -0.575, 0); for (const k of [0.46, -0.44]) t.balok(0.62, 0.05, 0.045, rangka, 0, k, 0); }); g.rotation.order = 'YXZ'; g.rotation.x = -0.24; } });
}
function bangkuLama(t: Tukang, x: number, z: number): void {
  for (let i = 0; i < 4; i++) { const m = i % 2 ? MERAH : polos('#c39d49'); t.pasang(new RoundedBoxGeometry(0.42, 0.07, 0.42, 3, 0.03), m, [x, 0.43, z + 0.75 - i * 0.5]); t.pasang(new RoundedBoxGeometry(0.06, 0.42, 0.42, 3, 0.03), m, [x + 0.2, 0.7, z + 0.75 - i * 0.5], [0, 0, -0.12]); }
  t.balok(0.08, 0.07, 1.9, BESI, x, 0.35, z); for (const k of [0.75, -0.75]) t.balok(0.3, 0.36, 0.06, BESI, x, 0, z - k);
}
function tanamanLama(t: Tukang, x: number, z: number): void {
  t.tabung(0.17, 0.32, polos('#95543f'), x, 0, z, 0.21, 18); t.tabung(0.235, 0.06, polos('#a8624a'), x, 0.3, z, 0.235, 18); t.tabung(0.2, 0.01, polos('#4a3a34'), x, 0.35, z, 0.2, 18);
  for (let i = 0; i < 22; i++) { const d = t.pasang(new THREE.ConeGeometry(0.05, 0.5 + t.rng() * 0.35, 4), polos(t.pilih(['#476b43', '#557a4c', '#3a5a3c'])), [x, 0.5, z]); d.rotation.order = 'YXZ'; d.rotation.set(0.15 + t.rng() * 0.7, t.rng() * 6.3, 0); d.translateY(0.12); }
}
function kerucut(t: Tukang, x: number, z: number): void {
  const j = polos('#c2573a'); t.balok(0.4, 0.04, 0.4, HITAM, x, 0, z); t.tabung(0.15, 0.22, j, x, 0.04, z, 0.108, 20); t.tabung(0.108, 0.13, PUTIH, x, 0.26, z, 0.078, 20); t.tabung(0.078, 0.1, j, x, 0.39, z, 0.055, 20); t.tabung(0.055, 0.07, PUTIH, x, 0.49, z, 0.038, 20); t.tabung(0.038, 0.09, j, x, 0.56, z, 0.02, 20);
  t.noda(x, z, 0.27); t.padat(x, z, 0.3, 0.3);
}
function kursi(t: Tukang, x: number, z: number): void {
  t.tabung(0.18, 0.07, polos('#9e3d33'), x, 0.64, z, 0.17, 22); t.tabung(0.185, 0.025, KREM, x, 0.625, z, 0.185, 22); t.tabung(0.03, 0.6, ABU, x, 0.03, z); t.tabung(0.2, 0.03, BESI, x, 0, z, 0.17, 22); t.pasang(new THREE.TorusGeometry(0.13, 0.012, 6, 18), ABU, [x, 0.26, z], [Math.PI / 2, 0, 0]); for (const a of [0, 2.1, 4.2]) t.pipa([x, 0.26, z], [x + Math.cos(a) * 0.13, 0.26, z + Math.sin(a) * 0.13], 0.008, ABU);
  t.noda(x, z, 0.24); t.padat(x, z, 0.3, 0.3);
}
function lampion(t: Tukang, x: number, y: number, z: number): void {
  const p = [[0.06, -0.24], [0.13, -0.2], [0.17, -0.1], [0.18, 0], [0.17, 0.1], [0.13, 0.2], [0.06, 0.24]].map(([a, b]) => new THREE.Vector2(a, b));
  t.pasang(new THREE.LatheGeometry(p, 22), polos('#c2473a'), [x, y, z]); for (const [v, r] of [[-0.15, 0.152], [-0.075, 0.176], [0, 0.181], [0.075, 0.176], [0.15, 0.152]] as const) t.pasang(new THREE.TorusGeometry(r, 0.005, 5, 22), polos('#8b2f27'), [x, y + v, z], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) t.tabung(0.08, 0.04, HITAM, x, y + s * 0.25 - 0.02, z, 0.08, 16); t.pipa([x, y + 0.27, z], [x, y + 0.5, z], 0.008, HITAM);
}
/** Tempat sampah botol dan kaleng dengan dua lubang. */
function sampah(t: Tukang, x: number, z: number, ry: number, warna: string): void {
  t.rakit(x, 0, z, ry, () => { t.pasang(new RoundedBoxGeometry(0.44, 0.78, 0.4, 3, 0.04), polos(warna), [0, 0.43, 0]); t.balok(0.46, 0.06, 0.42, polos('#4a4b50'), 0, 0.76, 0); t.balok(0.4, 0.05, 0.36, polos('#4a4b50'), 0, 0, 0); for (const s of [-1, 1]) { t.pasang(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 18), KREM, [s * 0.1, 0.62, 0.2], [Math.PI / 2, 0, 0]); t.pasang(new THREE.CylinderGeometry(0.046, 0.046, 0.02, 18), HITAM, [s * 0.1, 0.62, 0.202], [Math.PI / 2, 0, 0]); } t.balok(0.3, 0.16, 0.012, PUTIH, 0, 0.32, 0.2); t.balok(0.2, 0.025, 0.014, ABU, 0, 0.42, 0.2); t.balok(0.24, 0.02, 0.014, ABU, 0, 0.37, 0.2); });
  t.noda(x, z, 0.36); t.padat(x, z, 0.5, 0.5);
}
function petiLama(t: Tukang, x: number, z: number, y: number, ry: number): void {
  const papan = lukisan(KAYU, '#b08a62'); t.rakit(x, y, z, ry, () => { t.balok(0.5, 0.34, 0.4, polos('#5a463a'), 0, 0.02, 0); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) t.balok(0.56, 0.1, 0.02, papan, 0, 0.02 + k * 0.12, s * 0.21); for (const u of [-1, 1]) t.balok(0.05, 0.38, 0.03, papan, u * 0.24, 0, s * 0.225); } });
}

function bendaKecil(t: Tukang): void {
  for (const x of [0, 1, 2, 3]) kursi(t, -3.6, 6.3 + x * 0.85); for (const z of [5.65, 9.55]) lampion(t, -3.95, 2.3, z);
  for (const [x, z] of [[3.7, -11.4], [3.3, -12.1], [3.6, -38]] as const) kerucut(t, x, z);
  for (const [x, z, ry, w] of [[-4.15, -12.85, Math.PI / 2, '#4f7a86'], [4.05, -4.05, -Math.PI / 2, '#4f7a86'], [4.05, -4.55, -Math.PI / 2, '#7a6f5a'], [3.75, -17.5, 0, '#4f7a86'], [1.12, -25.2, 0, '#4f7a86'], [1.12, -37.2, 0, '#4f7a86'], [1.12, -49.2, 0, '#4f7a86'], [1.12, -61.2, 0, '#4f7a86']] as const) sampah(t, x, z, ry, w);
}

export function bangunIsian(t: Tukang, tempat: Tempat): void {
  for (let i = 0; i < 5; i++) { const x = -3.2 + i * 1.6; tempat('SM_Gerbang', x, GERBANG, 0, () => gerbangLama(t, x)); t.noda(x, GERBANG, 0.3, 1.02); t.padat(x, GERBANG, 0.4, 2); }
  for (const [x, ry] of [[-3.2, 0], [-1.6, Math.PI]] as const) tempat('SM_GerbangPintu', x, GERBANG, ry, () => {}); t.padat(-2.4, GERBANG, 1.3, 0.5); // satu lorong ditutup
  const mesin = (x: number, z: number, ry: number, warna: string, varian?: string) => { tempat('SM_MesinMinum', x, z, ry, () => mesinLama(t, x, z, ry, warna), 0, varian); t.noda(x, z, 0.66, 0.66); t.padat(x, z, ry ? 0.8 : 1, ry ? 1 : 0.8, 1.9); };
  mesin(-4, -9.7, Math.PI / 2, '#a83c33'); mesin(-4, -10.85, Math.PI / 2, '#3b5a8a', 'T_MesinBadanBiru'); mesin(-4, -12, Math.PI / 2, '#c9c4b9', 'T_MesinBadanKrem');
  for (const [x, z, ry, i] of [[-3, -0.75, 0.25, 1], [3.6, -8.2, -0.5, 3], [3.2, -24, -0.4, 4]] as const) { tempat('SM_PapanLipat', x, z, ry, () => papanLipatLama(t, x, z, ry, i)); t.noda(x, z, 0.44, 0.36); t.padat(x, z, 0.7, 0.6); }
  for (const [x, z, ry] of [[-3.75, 5.25, 0], [4, 2.6, 1], [4, 1.5, 2.4], [4.05, -6.7, 0.4]] as const) { tempat('SM_PotTanaman', x, z, ry, () => tanamanLama(t, x, z)); t.noda(x, z, 0.28); t.padat(x, z, 0.4, 0.4); }
  for (let z = -20; z > -66; z -= 12) { tempat('SM_Bangku', -0.5, z - 2.25, -Math.PI / 2, () => bangkuLama(t, -0.5, z - 2.25)); t.noda(-0.5, z - 2.25, 0.36, 1.05); t.padat(-0.5, z - 2.25, 0.6, 2.1); const [warna, varian] = t.pilih([['#a83c33', ''], ['#3b5a8a', 'T_MesinBadanBiru'], ['#c9c4b9', 'T_MesinBadanKrem']] as const); mesin(0.3, z - 5.2, 0, warna, varian); }
  // Peti di depan toko buku: dua di bawah, satu di atas, satu berdiri sendiri.
  for (const [x, z, y, ry] of [[-3.7, 1.12, 0, 0.06], [-3.72, 1.1, 0.51, -0.14], [-3.62, 0.18, 0, -0.1], [-3.45, 4.55, 0, 0.12]] as const) { tempat('SM_Peti', x, z, Math.PI / 2 + ry, () => petiLama(t, x, z, y ? 0.38 : 0, Math.PI / 2 + ry), y); if (!y) { t.noda(x, z, 0.4, 0.5); t.padat(x, z, 0.6, 0.85); } }
  t.bergaris(() => bendaKecil(t));
  for (const [x, z, r, i] of [[1.4, 3.2, 0.5, 6], [-0.9, -3.2, 2.1, 2], [2.1, -26, 1.1, 4]] as const) t.pasang(new THREE.PlaneGeometry(0.24, 0.34), lukisan(poster(i)), [x, 0.012, z], [-Math.PI / 2, 0, r]).castShadow = false;
}
