import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ABU, BESI, HITAM, KREM, MERAH, type Mat, PUTIH, type Tukang, lukisan, nyala, polos } from './alat.ts';
import { PANEL } from './aula.ts';
import { jendela } from './bagian.ts';
import { kotakLampu, tulisan } from './papan.ts';

/** Isi jalan dan pinggir rel: rumah, mobil, sepeda, pohon, pagar. Sumbu sendiri, muka ke +z. */
const KACA_MOBIL = polos('#2f3b49');
export function mobil(t: Tukang, x: number, y: number, z: number, ry: number, warna: string): void {
  t.bergaris(() => t.rakit(x, y, z, ry, () => {
    const c = polos(warna), roda = (u: number, v: number) => { t.pasang(new THREE.CylinderGeometry(0.29, 0.29, 0.18, 18), HITAM, [u, 0.29, v], [0, 0, Math.PI / 2]); t.pasang(new THREE.CylinderGeometry(0.17, 0.17, 0.2, 14), ABU, [u, 0.29, v], [0, 0, Math.PI / 2]); };
    t.pasang(new RoundedBoxGeometry(1.5, 0.72, 3.3, 3, 0.1), c, [0, 0.66, 0]); t.pasang(new RoundedBoxGeometry(1.4, 0.78, 2.5, 3, 0.12), c, [0, 1.33, -0.32]);
    for (const s of [-1, 1]) { for (const [v, l] of [[0.42, 0.72], [-0.42, 0.78], [-1.13, 0.42]] as const) t.balok(0.02, 0.44, l, KACA_MOBIL, s * 0.7, 1.14, v); t.balok(0.02, 0.05, 3, polos('#6d6a70'), s * 0.755, 0.42, 0); for (const v of [0.1, -0.9]) t.balok(0.03, 0.03, 0.16, ABU, s * 0.76, 0.88, v); t.balok(0.16, 0.12, 0.08, HITAM, s * 0.82, 1.12, 0.78); }
    t.pasang(new THREE.BoxGeometry(1.22, 0.5, 0.03), KACA_MOBIL, [0, 1.36, 0.925], [-0.12, 0, 0]); t.balok(1.2, 0.42, 0.03, KACA_MOBIL, 0, 1.2, -1.57);
    for (const s of [-1, 1]) { t.balok(0.28, 0.16, 0.04, polos('#e8e2d2'), s * 0.55, 0.72, 1.64); t.balok(0.16, 0.26, 0.04, MERAH, s * 0.62, 0.72, -1.64); roda(s * 0.68, 1.05); roda(s * 0.68, -1.05); }
    t.balok(1.46, 0.17, 0.1, polos('#55535b'), 0, 0.33, 1.63); t.balok(1.46, 0.17, 0.1, polos('#55535b'), 0, 0.33, -1.63); t.balok(0.7, 0.08, 0.03, HITAM, 0, 0.74, 1.65); for (const v of [1.69, -1.69]) t.balok(0.32, 0.15, 0.01, PUTIH, 0, 0.35, v);
  }));
  t.noda(x, z, 0.85, 1.75, y + 0.012);
}
export function sepeda(t: Tukang, x: number, y: number, z: number, ry: number, warna: string): void {
  t.bergaris(() => t.rakit(x, y, z, ry, () => {
    const c = polos(warna); for (const v of [-0.52, 0.52]) { t.pasang(new THREE.TorusGeometry(0.31, 0.022, 6, 22), HITAM, [0, 0.33, v], [0, Math.PI / 2, 0]); t.pasang(new THREE.TorusGeometry(0.285, 0.008, 4, 22), ABU, [0, 0.33, v], [0, Math.PI / 2, 0]); for (let k = 0; k < 4; k++) t.pasang(new THREE.BoxGeometry(0.006, 0.56, 0.006), ABU, [0, 0.33, v], [k * 0.785, 0, 0]); }
    for (const [a, b] of [[[0.33, -0.52], [0.3, -0.1]], [[0.3, -0.1], [0.78, -0.2]], [[0.33, -0.52], [0.72, -0.19]], [[0.3, -0.1], [0.68, 0.36]], [[0.4, -0.12], [0.8, 0.34]], [[0.33, 0.52], [0.98, 0.32]]] as const) t.pipa([0, a[0], a[1]], [0, b[0], b[1]], 0.018, c, 6);
    t.balok(0.13, 0.06, 0.24, HITAM, 0, 0.8, -0.22); t.pipa([-0.26, 1, 0.26], [0.26, 1, 0.26], 0.012, ABU, 6); t.balok(0.32, 0.2, 0.24, polos('#8c8680'), 0, 0.74, 0.55); t.balok(0.29, 0.02, 0.21, HITAM, 0, 0.935, 0.55); t.pasang(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 12), ABU, [0.03, 0.3, -0.1], [0, 0, Math.PI / 2]);
  }));
}
const DAUN = ['#4a6b49', '#577b52', '#3f5d45'];
export function pohon(t: Tukang, x: number, y: number, z: number, h: number): void {
  t.tabung(0.1, h * 0.55, polos('#66554b'), x, y, z, 0.06, 8);
  for (let k = 0; k < 7; k++) { const a = k * 2.4, r = k ? h * 0.17 : 0, s = h * (0.2 + t.rng() * 0.06), d = t.pasang(new THREE.IcosahedronGeometry(s, 2), polos(DAUN[k % 3]!), [x + Math.cos(a) * r, y + h * (0.62 + (k % 3) * 0.1), z + Math.sin(a) * r]); d.scale.y = 0.82; }
}
export function semak(t: Tukang, x: number, y: number, z0: number, z1: number): void {
  for (let z = z0, i = 0; z > z1; z -= 0.62, i++) { const g = t.pasang(new THREE.IcosahedronGeometry(0.46, 1), polos(DAUN[i % 3]!), [x + ((i * 7) % 3) * 0.05, y + 0.38, z]); g.scale.y = 0.85 + ((i * 5) % 4) * 0.08; }
}
/** Pagar pipa dengan jari-jari tegak, sejajar x atau z. */
export function pagar(t: Tukang, x0: number, z0: number, x1: number, z1: number, y: number, h: number, m: Mat = KREM): void {
  const pj = Math.hypot(x1 - x0, z1 - z0); t.rakit((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), () => {
    for (const v of [0.12, h - 0.05]) t.balok(pj, 0.05, 0.05, m, 0, v, 0); const n = Math.max(1, Math.round(pj / 2)); for (let i = 0; i <= n; i++) t.balok(0.08, h + 0.05, 0.08, m, -pj / 2 + (pj / n) * i, 0, 0); for (let u = -pj / 2 + 0.22; u < pj / 2; u += 0.22) t.balok(0.022, h - 0.12, 0.022, m, u, 0.12, 0);
  });
}
/** Rumah dua lantai beratap pelana, seperti di gang perumahan. */
export function rumah(t: Tukang, w: number, d: number, dinding: Mat, genting: string, i: number): void {
  const h = 5.3, g = polos(genting), gelap = polos(i % 2 ? '#474b57' : '#6a4a40'), tr = 1.7, sisi = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.45, 0), new THREE.Vector2(d / 2 + 0.45, 0), new THREE.Vector2(0, tr)]);
  t.balok(w, h, d, dinding, 0, 0, -d / 2, 4); t.balok(w + 0.1, 0.4, d + 0.1, polos('#7a7678'), 0, 0, -d / 2); t.balok(w + 0.06, 0.12, d + 0.08, polos('#8a8380'), 0, 2.7, -d / 2);
  t.pasang(new THREE.ExtrudeGeometry(sisi, { depth: w + 0.7, bevelEnabled: false }), g, [-(w + 0.7) / 2, h, -d / 2], [0, Math.PI / 2, 0]);
  const miring = Math.atan2(tr, d / 2 + 0.45), pj = Math.hypot(tr, d / 2 + 0.45);
  for (const s of [-1, 1]) { for (let k = 0; k <= Math.round(w / 0.55); k++) t.pasang(new THREE.BoxGeometry(0.09, 0.07, pj), gelap, [-(w + 0.6) / 2 + k * ((w + 0.6) / Math.round(w / 0.55)), h + tr / 2 + 0.02, -d / 2 + s * (d / 4 + 0.22)], [s * miring, 0, 0]); t.balok(w + 0.74, 0.14, 0.12, polos('#a9a29a'), 0, h - 0.08, -d / 2 + s * (d / 2 + 0.45)); }
  t.balok(w + 0.75, 0.16, 0.22, gelap, 0, h + tr - 0.06, -d / 2);
  const kusen = polos('#9c958a'); for (const x of [-w * 0.26, w * 0.26]) t.rakit(x, 3.4, 0, 0, () => jendela(t, { w: 1.3, h: 1.15, kaca: (i * 3 + (x > 0 ? 1 : 0)) % 8, kusen, kisi: 'geser' }));
  t.rakit(-w * 0.22, 0.95, 0, 0, () => jendela(t, { w: 1.7, h: 1.35, kaca: (i + 4) % 8, kusen, kisi: 'geser' }));
  t.balok(1, 2.1, 0.06, polos(i % 2 ? '#6b4a3a' : '#4d5a60'), w * 0.27, 0.15, 0.03); t.balok(1.2, 0.1, 0.12, kusen, w * 0.27, 2.25, 0.06); for (const s of [-1, 1]) t.balok(0.1, 2.2, 0.12, kusen, w * 0.27 + s * 0.55, 0.1, 0.06); t.balok(0.04, 0.2, 0.08, ABU, w * 0.27 + 0.36, 1.05, 0.08); t.balok(1.7, 0.07, 0.8, gelap, w * 0.27, 2.45, 0.4); t.balok(1.3, 0.15, 0.7, KREM, w * 0.27, 0, 0.35);
  t.pipa([w / 2 - 0.15, 0, 0.08], [w / 2 - 0.15, h, 0.08], 0.04, polos('#a9a29a')); for (const s of [-1, 1]) t.balok(s < 0 ? w * 0.62 : w * 0.12, 0.95, 0.14, polos('#8f8880'), s < 0 ? -w * 0.19 : w * 0.44, 0, 1.2);
}
/** Lapangan parkir kecil di antara dua gedung: pagar, garis, papan P, mobil, dan sepeda. */
export function parkir(t: Tukang, x: number, z: number, d: number, warna: string): void {
  const y = -0.09; t.balok(6, 0.02, d - 0.2, polos('#7b7880'), x + 3, y - 0.01, z); for (const s of [-1, 0, 1]) t.balok(4.2, 0.012, 0.09, PUTIH, x + 3, y + 0.01, z + s * (d / 2 - 0.4)).castShadow = false;
  mobil(t, x + 2.9, y, z - d / 4 + 0.1, -Math.PI / 2, warna); pagar(t, x + 5.9, z - d / 2 + 0.1, x + 5.9, z + d / 2 - 0.1, y, 1.2, polos('#6d8078')); pohon(t, x + 7, y, z + 0.6, 4.2);
  for (let k = 0; k < 3; k++) sepeda(t, x + 0.9 + k * 0.62, y, z + d / 4, (k % 2) * 0.12, ['#56707e', '#a8564a', '#c5c0b4'][k]!);
  t.rakit(x + 0.2, y, z + d / 2 - 0.35, -Math.PI / 2, () => { t.balok(0.09, 3, 0.09, BESI, 0, 0, 0); t.rakit(0, 2.5, 0.08, 0, () => kotakLampu(t, 0.72, 0.95, 0.12, nyala(tulisan({ teks: 'P', kecil: '空', dasar: '#334f7c', huruf: '#f0ece4' }, 256, 320), 0.8))); });
}
/** Akhir rel: rangka baja bersilang dengan papan merah putih. */
export function penahanRel(t: Tukang, x: number, z: number, arah: 1 | -1): void {
  t.bergaris(() => t.rakit(x, -1.3, z, arah > 0 ? 0 : Math.PI, () => {
    for (const s of [-0.72, 0.72]) { t.balok(0.16, 1.35, 0.16, BESI, s, 0, 0); t.pipa([s, 1.2, 0], [s, 0.1, -1.1], 0.06, BESI); } t.balok(1.9, 0.3, 0.2, polos('#8f3a30'), 0, 0.85, 0.05);
    for (let k = 0; k < 4; k++) t.balok(0.24, 0.31, 0.205, PUTIH, -0.71 + k * 0.475, 0.848, 0.05); for (const s of [-0.5, 0.5]) t.pasang(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 14), HITAM, [s, 1.0, 0.24], [Math.PI / 2, 0, 0]); t.balok(2.2, 0.16, 1.4, polos('#8a8683'), 0, 0, -0.4);
  }));
}
/** Ujung peron: pagar, papan larangan, lampu, dan jembatan jalan di atas rel yang menutup pandangan. */
export function ujungPeron(t: Tukang, x0: number, x1: number, z: number): void {
  const tengah = (x0 + x1) / 2; pagar(t, x0 + 0.1, z, x1 - 0.1, z, 0, 1.15, polos('#4b6d62')); t.padat(tengah, z, x1 - x0, 0.3);
  t.bergaris(() => { t.rakit(tengah, 1.62, z + 0.05, 0, () => { kotakLampu(t, 2.1, 0.62, 0.08, lukisan(tulisan({ teks: '立入禁止', kecil: 'BUKAN JALAN UMUM', dasar: '#e2bb4a', huruf: '#26202a', gaya: 'petunjuk' }, 512, 152))); for (const s of [-0.85, 0.85]) t.balok(0.06, 1.7, 0.06, BESI, s, -1.62, -0.06); }); });
  for (const s of [-1, 1]) t.rakit(tengah + s * 1.6, 0, z + 5, 0, () => { t.tabung(0.09, 0.3, polos('#43504f'), 0, 0, 0, 0.09, 14); t.tabung(0.045, 3.9, polos('#5b6a68'), 0, 0.3, 0, 0.04, 12); t.balok(0.16, 0.08, 0.9, polos('#5b6a68'), 0, 4.15, 0.3); t.balok(0.12, 0.03, 0.6, PUTIH, 0, 4.12, 0.4); t.noda(0, 0, 0.2); });
}
export function jembatan(t: Tukang, z: number): void {
  const beton = lukisan(PANEL, '#a29d9b'), baja = polos('#4b6d62');
  t.balok(120, 0.5, 8, beton, 0, 5.2, z, 4); for (const s of [-1, 1]) { t.balok(24, 1, 0.3, baja, 0, 4.3, z + s * 3.6); t.balok(24.2, 0.1, 0.5, polos('#5f8275'), 0, 4.25, z + s * 3.6); t.balok(120, 0.75, 0.2, beton, 0, 5.7, z + s * 3.9, 4); t.balok(120, 0.08, 0.32, polos('#8d8885'), 0, 6.45, z + s * 3.9); for (let x = -11; x <= 11; x += 1.1) t.balok(0.07, 0.86, 0.42, polos('#3a554d'), x, 4.35, z + s * 3.6); }
  for (const s of [-1, 1]) { t.balok(48, 6.5, 8, beton, s * 36.2, -1.3, z, 4); t.balok(1.2, 5.6, 7.4, beton, s * 9.9 - s * 0.1, -1.3, z, 4); }
  for (let x = -40; x < 42; x += 9) { t.tabung(0.07, 5, polos('#77787f'), x, 5.7, z + 3.4, 0.05, 10); t.balok(0.16, 0.08, 1.4, polos('#77787f'), x, 10.6, z + 3.9); }
}
