import * as THREE from 'three';
import { ABU, BESI, HITAM, HIJAU, HIJAU_MUDA, HIJAU_TUA, KREM, type Mat, PUTIH, type Tukang, lukisan, nyala, pijar, polos } from './alat.ts';
import { KACA, kaca } from './lukis.ts';

/** Bagian bangunan yang punya tebal sungguhan. Semua dirakit di sumbu sendiri: alas di y = 0, muka ke +z. */
const kacaTex = kaca(), KACA_SIANG = lukisan(kacaTex, '#e8e6ea'), KACA_NYALA = nyala(kacaTex, 0.95), NYALA_DI = [3, 6];
export function bidangKaca(t: Tukang, w: number, h: number, i: number, x: number, y: number, z: number): void {
  const q = t.bidang(w, h, NYALA_DI.includes(i) ? KACA_NYALA : KACA_SIANG, [x, y, z]), uv = q.geometry.getAttribute('uv'), [nx, ny] = KACA;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, ((i % nx) + 0.01 + uv.getX(k) * 0.98) / nx, 1 - (Math.floor(i / nx) + 0.99 - uv.getY(k) * 0.98) / ny);
}

export interface JendelaOptions { readonly w: number; readonly h: number; readonly kaca: number; readonly kusen?: Mat; readonly bingkai?: Mat; readonly kisi?: 'geser' | 'silang' | 'tiga' }
export function jendela(t: Tukang, o: JendelaOptions): void {
  const { w, h } = o, kusen = o.kusen ?? KREM, b = o.bingkai ?? BESI;
  t.balok(w, h, 0.02, HITAM, 0, 0, 0.01); bidangKaca(t, w, h, o.kaca, 0, h / 2, 0.03);
  for (const s of [-1, 1]) t.balok(0.1, h + 0.1, 0.14, kusen, s * (w / 2 + 0.05), 0, 0.07);
  t.balok(w + 0.28, 0.12, 0.18, kusen, 0, h, 0.09); t.balok(w + 0.34, 0.08, 0.26, PUTIH, 0, -0.08, 0.13); t.balok(w + 0.22, 0.05, 0.16, ABU, 0, -0.13, 0.08);
  const tegak = o.kisi === 'tiga' ? [-w / 6, w / 6] : [0];
  for (const s of [-1, 1]) { t.balok(0.045, h, 0.07, b, s * (w / 2 - 0.022), 0, 0.045); t.balok(w, 0.045, 0.07, b, 0, s > 0 ? h - 0.045 : 0, 0.045); }
  for (const x of tegak) t.balok(0.05, h, 0.08, b, x, 0, 0.05);
  if (o.kisi === 'silang') t.balok(w, 0.04, 0.07, b, 0, h * 0.62, 0.05);
}
/** Unit luar AC: badan, kisi kipas, kaki siku, dan selang ke dinding. */
export function ac(t: Tukang): void {
  t.balok(0.78, 0.54, 0.3, PUTIH, 0, 0.06, 0.24); t.balok(0.8, 0.04, 0.32, KREM, 0, 0.6, 0.24); t.balok(0.02, 0.5, 0.01, ABU, 0.18, 0.08, 0.392);
  t.pasang(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20), polos('#4a4c52'), [-0.13, 0.33, 0.39], [Math.PI / 2, 0, 0]);
  for (const r of [0.2, 0.13, 0.06]) t.pasang(new THREE.TorusGeometry(r, 0.009, 5, 20), KREM, [-0.13, 0.33, 0.405]);
  for (const a of [0, 0.785, 1.57, 2.356]) t.pasang(new THREE.BoxGeometry(0.4, 0.012, 0.012), KREM, [-0.13, 0.33, 0.405], [0, 0, a]);
  for (let k = 0; k < 4; k++) t.balok(0.13, 0.012, 0.01, ABU, 0.28, 0.2 + k * 0.05, 0.393);
  for (const s of [-1, 1]) { t.balok(0.05, 0.05, 0.42, BESI, s * 0.3, 0, 0.21); t.balok(0.05, 0.22, 0.05, BESI, s * 0.3, -0.2, 0.03); }
  t.pipa([0.4, 0.2, 0.2], [0.5, 0.05, 0.05], 0.022, KREM); t.pipa([0.5, 0.05, 0.05], [0.5, -0.9, 0.05], 0.022, KREM);
}
export function balkon(t: Tukang, w: number, warna: Mat, isi: number): void {
  t.balok(w, 0.14, 0.9, polos('#8f8980'), 0, -0.16, 0.45); t.balok(w + 0.04, 0.05, 0.94, KREM, 0, -0.02, 0.45);
  t.balok(w, 0.07, 0.08, warna, 0, 0.98, 0.86); t.balok(w, 0.05, 0.05, warna, 0, 0.12, 0.86);
  for (const s of [-1, 1]) { t.balok(0.06, 1, 0.06, warna, s * (w / 2 - 0.03), 0, 0.86); t.balok(0.05, 0.06, 0.86, warna, s * (w / 2 - 0.03), 0.98, 0.43); for (let k = 1; k < 5; k++) t.balok(0.025, 0.86, 0.025, warna, s * (w / 2 - 0.03), 0.12, 0.86 - k * 0.17); }
  for (let x = -w / 2 + 0.16; x < w / 2 - 0.1; x += 0.15) t.balok(0.028, 0.84, 0.028, warna, x, 0.14, 0.86);
  if (isi === 1) { t.balok(0.9, 0.62, 0.08, polos('#b9c3cd'), -w * 0.18, 0.42, 0.93); t.balok(0.9, 0.08, 0.24, polos('#c8d0d8'), -w * 0.18, 1.02, 0.86); for (const k of [0.56, 0.72]) t.balok(0.9, 0.03, 0.084, polos('#8294aa'), -w * 0.18, k, 0.93); }
  if (isi === 2) { t.pipa([-w / 2, 1.75, 0.7], [w / 2, 1.75, 0.7], 0.018, KREM); ['#a9574b', '#c9c3b6', '#5b7391', '#c9ab62'].forEach((c, i) => { t.balok(0.42, 0.6, 0.03, polos(c), -w * 0.32 + i * 0.5, 1.13, 0.7); t.balok(0.62, 0.17, 0.032, polos(c), -w * 0.32 + i * 0.5, 1.54, 0.7); }); }
  if (isi === 3) for (const x of [-0.3, 0.25]) { t.tabung(0.13, 0.22, polos('#8f5440'), x * w, 0.03, 0.62, 0.17); for (let k = 0; k < 6; k++) t.pasang(new THREE.ConeGeometry(0.06, 0.5, 4), polos(k % 2 ? '#4d7048' : '#3d5e42'), [x * w + Math.cos(k) * 0.08, 0.46, 0.62 + Math.sin(k) * 0.08], [Math.sin(k) * 0.4, 0, -Math.cos(k) * 0.4]); }
}
/** Tenda kain bergaris yang miring ke depan, dengan juntai bergigi. */
export function tenda(t: Tukang, w: number, dalam: number, a: string, b: string): void {
  const n = Math.round(w / 0.3), s = w / n, miring = Math.atan2(0.42, dalam), pj = Math.hypot(0.42, dalam);
  for (let i = 0; i < n; i++) { const m = polos(i % 2 ? b : a), x = -w / 2 + s * (i + 0.5); t.pasang(new THREE.BoxGeometry(s, 0.03, pj), m, [x, -0.21, dalam / 2], [miring, 0, 0]); t.balok(s - 0.01, 0.17, 0.025, m, x, -0.59, dalam); t.pasang(new THREE.CylinderGeometry(s / 2 - 0.005, s / 2 - 0.005, 0.025, 10, 1, false, 0, Math.PI), m, [x, -0.59, dalam], [Math.PI / 2, -Math.PI / 2, 0]); }
  for (const k of [-1, 1]) { t.pipa([k * w / 2, 0, 0.02], [k * w / 2, -0.44, dalam], 0.018, BESI); t.pipa([k * w / 2, -0.55, 0.02], [k * w / 2, -0.44, dalam], 0.018, BESI); }
  t.pipa([-w / 2, -0.44, dalam], [w / 2, -0.44, dalam], 0.02, BESI);
}
/** Lampu sorot leher angsa di atas papan nama. */
export function leherAngsa(t: Tukang, x: number, y: number): void {
  t.pasang(new THREE.TorusGeometry(0.16, 0.014, 6, 10, Math.PI), HITAM, [x, y, 0.16], [0, Math.PI / 2, 0]);
  t.pasang(new THREE.ConeGeometry(0.09, 0.12, 14, 1, true), HITAM, [x, y - 0.03, 0.32]); t.pasang(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14), pijar('#f3e3c4'), [x, y - 0.085, 0.32]); t.pasang(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), HITAM, [x, y, 0.01], [Math.PI / 2, 0, 0]);
}
/** Kolom baja: badan persegi, alas, kerah, dan paku keling. */
export function kolom(t: Tukang, h: number, s: number): void {
  t.balok(s, h, s, HIJAU, 0, 0, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) t.balok(0.07, h, 0.07, HIJAU_MUDA, a * (s / 2 - 0.02), 0, b * (s / 2 - 0.02));
  t.balok(s + 0.2, 0.06, s + 0.2, HIJAU_TUA, 0, 0, 0); t.balok(s + 0.12, 0.34, s + 0.12, HIJAU_TUA, 0, 0.06, 0); t.balok(s + 0.16, 0.05, s + 0.16, HIJAU_MUDA, 0, 0.4, 0);
  for (const y of [h - 0.62, h * 0.52]) { t.balok(s + 0.08, 0.12, s + 0.08, HIJAU_MUDA, 0, y, 0); }
  t.balok(s + 0.14, 0.12, s + 0.14, HIJAU_TUA, 0, h - 0.12, 0);
  const u = s / 2 + 0.045;
  for (const y of [h - 0.56, h * 0.52 + 0.06]) for (const k of [-0.1, 0, 0.1]) { t.keling([[k, y, u]], [Math.PI / 2, 0, 0], HIJAU_TUA); t.keling([[u, y, k], [-u, y, k]], [0, 0, Math.PI / 2], HIJAU_TUA); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) t.keling([[a * (s / 2 + 0.05), 0.07, b * (s / 2 + 0.05)]], [0, 0, 0], ABU, 0.026);
}
/** Balok profil I sepanjang sumbu x: dua sayap, badan, pengaku, dan keling. */
export function balokI(t: Tukang, w: number, h: number, sela = 1.2): void {
  t.balok(w, 0.035, 0.2, HIJAU_MUDA, 0, h - 0.035, 0); t.balok(w, 0.035, 0.2, HIJAU_MUDA, 0, 0, 0); t.balok(w, h - 0.07, 0.05, HIJAU, 0, 0.035, 0);
  for (let x = -w / 2 + sela / 2; x < w / 2; x += sela) { t.balok(0.03, h - 0.07, 0.17, HIJAU_TUA, x, 0.035, 0); t.keling([[x - 0.09, h / 2, 0.03], [x + 0.09, h / 2, 0.03]], [Math.PI / 2, 0, 0], HIJAU_TUA); }
}
/** Pelat simpul segitiga di sudut kolom dan balok, terletak di bidang xy. `s` = arah x. */
export function simpul(t: Tukang, besar: number, s: 1 | -1, z = 0): void {
  const b = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s * besar, 0), new THREE.Vector2(s * besar, -0.09), new THREE.Vector2(s * 0.09, -besar), new THREE.Vector2(0, -besar)]);
  t.pasang(new THREE.ExtrudeGeometry(b, { depth: 0.04, bevelEnabled: false }), HIJAU_MUDA, [0, 0, z - 0.02]);
  t.keling([[s * 0.07, -0.08, z + 0.028], [s * besar * 0.45, -0.07, z + 0.028], [s * besar * 0.85, -0.05, z + 0.028], [s * 0.05, -besar * 0.5, z + 0.028], [s * 0.05, -besar * 0.88, z + 0.028]], [Math.PI / 2, 0, 0], HIJAU_TUA, 0.02);
}
/** Lampu TL dalam rumah logam, memanjang di z. */
export function lampuTL(t: Tukang, len: number): void {
  t.balok(0.22, 0.07, len, PUTIH, 0, 0, 0); for (const s of [-1, 1]) { t.pipa([s * 0.05, -0.02, -len / 2 + 0.05], [s * 0.05, -0.02, len / 2 - 0.05], 0.018, pijar('#f8f4ea')); t.balok(0.2, 0.08, 0.04, KREM, 0, -0.05, s * (len / 2 - 0.02)); t.balok(0.02, 0.25, 0.02, BESI, 0, 0.07, s * len * 0.35); }
}
