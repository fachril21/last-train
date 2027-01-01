import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Prop, StationPlan } from '../../types.ts';
import { ABU, BESI, HIJAU, HIJAU_MUDA, HIJAU_TUA, HITAM, KREM, KUNING, MERAH, PUTIH, type Tukang, nyala, pijar, polos } from '../../seni/alat.ts';
import { kotakLampu, tulisan } from '../../seni/papan.ts';
import type { Aset } from './bagian.ts';
import { cetakan, satukan } from './aula-bahan.ts';
import { type BarisGerbang, letakProp } from './aula-denah.ts';
import { KACA, KAYU, TARIF, TIKET, UBIN, UBIN_HIJAU } from './aula-lukis.ts';
import { TINGGI } from './aula-ruang.ts';

/** Isi aula. Tiap benda memenuhi kotaknya di `plan.props`. */
type Taruh = (m: THREE.Group, x: number, y: number, z: number, ry: number, skala?: readonly [number, number, number]) => void;
export const penaruh = (ke: THREE.Group): Taruh => (m, x, y, z, ry, skala = [1, 1, 1]) => { m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(...skala); ke.add(m); };

const BADAN = 0.72; // gerbang 1,9 m dipendekkan: selnya hanya semeter, menonjol 18 cm di tiap ujung
/** Dua gerbang berdampingan, satu untuk tiap arah, dengan bak di sela keduanya. */
export function mesinGerbang(aset: Aset, mesin: readonly number[]): THREE.Group {
  const g = new THREE.Group(), taruh = penaruh(g); for (const z of mesin) for (const s of [-1, 1]) taruh(aset.model('SM_Gerbang'), 0, 0, z + 0.5 + s * 0.3, s * Math.PI / 2, [1.12, 1, BADAN]);
  return satukan(g);
}
export function selaGerbang(t: Tukang, b: BarisGerbang): void {
  for (const z of b.mesin) {
    for (const s of [-1, 1]) t.noda(b.x + 0.5, z + 0.5 + s * 0.3, 0.8, 0.28);
    t.balok(1.1, 0.86, 0.26, HIJAU, b.x + 0.5, 0, z + 0.5); t.balok(1.14, 0.05, 0.27, HIJAU_MUDA, b.x + 0.5, 0.86, z + 0.5);
  }
}
/** Bak ubin berisi perdu, menutup sisa baris gerbang sampai dinding. */
export const bakTanaman = (pj: number): THREE.Group => cetakan(`bak${pj}`, (t) => {
  const [x, z] = [0, 0];
  t.balok(1, 0.52, pj, UBIN_HIJAU, x, 0, z); t.balok(1.02, 0.12, pj + 0.02, polos('#4d5552'), x, 0, z); t.balok(1.04, 0.06, pj + 0.02, KREM, x, 0.52, z); t.balok(0.86, 0.04, pj - 0.14, polos('#4a3a34'), x, 0.56, z);
  const n = Math.round(pj * 3); for (let i = 0; i < n * 2; i++) { const g = new THREE.IcosahedronGeometry(0.2 + t.rng() * 0.08, 1); t.pasang(g, polos(t.pilih(['#476b43', '#557a4c', '#3a5a3c'])), [x + (i % 2 ? 0.2 : -0.2), 0.74 + t.rng() * 0.14, z - pj / 2 + 0.2 + (Math.floor(i / 2) * (pj - 0.4)) / Math.max(1, n - 1)], [t.rng() * 3, t.rng() * 3, 0]); }
});
/** Balok di atas gerbang. Alasnya 2,9 m karena kamera dibatasi tepat di bawahnya. */
export function kepalaGerbang(t: Tukang, x: number): void {
  const muka = (teks: string, kecil: string, dasar: string): THREE.Material => nyala(tulisan({ teks, kecil, dasar, huruf: '#f5f2ec', gaya: 'petunjuk' }, 1024, 256), 0.84);
  t.balok(0.26, 0.6, 10.8, HIJAU, x + 0.5, 2.98, 7.5); for (const y of [2.94, 3.56]) t.balok(0.36, 0.06, 10.9, HIJAU_MUDA, x + 0.5, y, 7.5);
  for (const z of [2.3, 12.6]) { t.balok(0.2, TINGGI - 0.3, 0.2, HIJAU, x + 0.5, 0, z); t.balok(0.3, 0.12, 0.3, HIJAU_TUA, x + 0.5, 2.8, z); }
  for (const s of [-1, 1]) for (const [k, m] of [[-3.7, muka('改札口', 'GERBANG TIKET', '#30504a')], [0, muka('豪徳寺', 'GOTOKUJI', '#8f2f28')], [3.7, muka('改札口', 'GERBANG TIKET', '#30504a')]] as const) t.rakit(x + 0.5 + s * 0.16, 3.28, 7.5 + k, s * Math.PI / 2, () => kotakLampu(t, 2.1, 0.52, 0.06, m, false, HIJAU_TUA));
}

/** Kucing pembawa rezeki, tinggi sekitar satu meter pada skala 1. Alas di y 0, muka ke +z. */
function kucing(t: Tukang, x: number, y: number, z: number, ry: number, s: number, kiri = false): void {
  const badan = polos('#e9e3d6'), bola = (r: number, m: THREE.Material, p: readonly [number, number, number], k: readonly [number, number, number], seg = 14): void => { t.pasang(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.6)), m, p).scale.set(...k); };
  t.rakit(x, y, z, ry, () => {
    const a = kiri ? -1 : 1, kecil = s < 0.5 ? 9 : 16; bola(0.3, badan, [0, 0.3, 0], [1, 1.02, 0.86], kecil); bola(0.27, badan, [0, 0.72, 0.03], [1.12, 0.92, 0.94], kecil);
    for (const k of [-1, 1]) { t.pasang(new THREE.ConeGeometry(0.1, 0.18, 4), badan, [k * 0.18, 0.97, 0.02], [0, Math.PI / 4, -k * 0.24]); t.pasang(new THREE.ConeGeometry(0.055, 0.1, 4), polos('#c9675a'), [k * 0.18, 0.95, 0.065], [0, Math.PI / 4, -k * 0.24]); bola(0.1, badan, [k * 0.15, 0.08, 0.2], [1, 0.75, 1.2], kecil); t.pasang(new THREE.TorusGeometry(0.045, 0.012, 4, 8, Math.PI), HITAM, [k * 0.12, 0.72, 0.268], [-0.1, k * 0.35, 0]); }
    t.pasang(new THREE.CylinderGeometry(0.075, 0.095, 0.46, kecil), badan, [a * 0.31, 0.68, 0.06], [0, 0, -a * 0.12]); bola(0.105, badan, [a * 0.345, 0.94, 0.08], [1, 1, 0.9], kecil); bola(0.09, badan, [-a * 0.24, 0.34, 0.2], [0.9, 1.3, 0.9], kecil);
    t.pasang(new THREE.TorusGeometry(0.21, 0.035, 6, kecil), MERAH, [0, 0.52, 0.02], [Math.PI / 2, 0, 0]); bola(0.055, KUNING, [0, 0.47, 0.26], [1, 1, 1], kecil); bola(0.024, polos('#c9675a'), [0, 0.665, 0.29], [1.3, 0.8, 1], 6);
  }).scale.setScalar(s);
}
/** Rak dinding berisi deretan kucing kecil, tebal 26 cm. */
export const rakKucing = (): THREE.Group => cetakan('rak', (t) => {
  const w = 2;  t.balok(w, 1.7, 0.03, polos('#8f2f28'), 0, 0.95, 0.02); for (const y of [0.95, 1.5, 2.05]) { t.balok(w, 0.04, 0.24, KAYU, 0, y, 0.12); const n = Math.floor(w / 0.3); for (let i = 0; i < n; i++) kucing(t, -w / 2 + 0.2 + i * ((w - 0.4) / (n - 1)), y + 0.04, 0.13, (t.rng() - 0.5) * 0.4, 0.3 + t.rng() * 0.09, t.rng() < 0.4); }
  for (const s of [-1, 1]) t.balok(0.05, 1.76, 0.26, KAYU, s * (w / 2 + 0.02), 0.93, 0.13); t.balok(w + 0.2, 0.06, 0.28, KAYU, 0, 2.66, 0.14);
});
export const patung = (kiri: boolean): THREE.Group => cetakan(`patung${kiri}`, (t) => kucing(t, 0, 0, 0, 0, 1.35, kiri));

function petugas(t: Tukang, x: number, z: number): void {
  const jas = polos('#2f3f63'), kulit = polos('#d9a684');
  t.rakit(x, 0, z, 0, () => {
    t.pasang(new RoundedBoxGeometry(0.44, 0.62, 0.25, 3, 0.09), jas, [0, 1.14, 0]); t.balok(0.36, 0.9, 0.2, HITAM, 0, 0, 0); t.balok(0.1, 0.22, 0.02, PUTIH, 0, 1.2, 0.124); t.balok(0.04, 0.2, 0.026, MERAH, 0, 1.19, 0.126); for (const y of [0.98, 1.08]) t.balok(0.03, 0.03, 0.02, KUNING, 0.05, y, 0.128);
    for (const s of [-1, 1]) { t.pipa([s * 0.25, 1.38, 0], [s * 0.29, 1.12, 0.05], 0.062, jas); t.pipa([s * 0.29, 1.12, 0.05], [s * 0.15, 1.08, 0.3], 0.055, jas); t.pasang(new THREE.SphereGeometry(0.055, 10, 7), PUTIH, [s * 0.14, 1.08, 0.33]); }
    t.tabung(0.055, 0.12, kulit, 0, 1.42, 0); t.pasang(new THREE.SphereGeometry(0.125, 16, 12), kulit, [0, 1.63, 0.01]).scale.set(0.92, 1.14, 1); t.pasang(new THREE.SphereGeometry(0.13, 14, 8, 0, 6.3, 0, 1.75), HITAM, [0, 1.655, -0.018]);
    t.tabung(0.135, 0.07, jas, 0, 1.7, 0, 0.165, 18); t.tabung(0.165, 0.025, jas, 0, 1.77, 0, 0.15, 18); t.tabung(0.137, 0.03, MERAH, 0, 1.7, 0, 0.142, 18); t.pasang(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 14, 1, false, -1.1, 2.2), HITAM, [0, 1.7, 0.035], [0.2, 0, 0]); t.balok(0.035, 0.035, 0.01, KUNING, 0, 1.725, 0.15);
    for (const s of [-1, 1]) { t.balok(0.032, 0.014, 0.012, HITAM, s * 0.048, 1.632, 0.128); } t.balok(0.04, 0.008, 0.012, polos('#8f5440'), 0, 1.56, 0.118);
  });
}
/** Loket petugas 2 x 2 m: meja terbuka di depan, dinding belakang terang, atap berpapan. */
const loket = (): THREE.Group => cetakan('loket', (t) => {
    const krem = polos('#e2d6ba');
    t.balok(2, 1, 0.12, UBIN, 0, 0, 0.92); for (const s of [-1, 1]) t.balok(0.1, 1, 1.9, UBIN, s * 0.95, 0, 0); t.balok(2.02, 0.12, 2.02, polos('#4d5552'), 0, 0, 0); t.balok(2.08, 0.06, 0.5, KAYU, 0, 1, 0.8); for (const s of [-1, 1]) t.balok(0.14, 0.05, 1.6, KAYU, s * 0.95, 1, -0.2);
    t.balok(2, 2.6, 0.06, krem, 0, 0, -0.96); t.balok(1.9, 0.05, 1.9, polos('#8a7a6a'), 0, 0.02, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) t.balok(0.1, 1.56, 0.1, HIJAU_TUA, a * 0.94, 1.04, b * 0.93);
    for (const s of [-1, 1]) { const q = t.bidang(1.76, 1.44, KACA, [s * 0.95, 1.8, 0], [0, Math.PI / 2, 0]); q.receiveShadow = false; q.renderOrder = 5; }
    t.balok(2.1, 0.44, 2, HIJAU, 0, 2.56, 0); t.balok(2.18, 0.06, 2.08, HIJAU_MUDA, 0, 3, 0); t.balok(1.7, 0.03, 0.3, pijar('#f8f0da'), 0, 2.53, 0.2); t.rakit(0, 2.78, 1.02, 0, () => kotakLampu(t, 1.9, 0.42, 0.05, nyala(tulisan({ teks: '駅員  Petugas', dasar: '#24489c', huruf: '#f5f2ec' }, 1024, 224), 0.88), false, HIJAU_TUA));
    isiLoket(t); petugas(t, -0.3, 0.12);
    t.noda(0, 0, 1.25);
});
function isiLoket(t: Tukang): void {
  t.balok(0.5, 0.34, 0.04, HITAM, 0.42, 1.14, 0.5); t.balok(0.44, 0.28, 0.01, pijar('#6fa3cf'), 0.42, 1.17, 0.475); t.balok(0.16, 0.1, 0.12, HITAM, 0.42, 1.06, 0.52); kucing(t, 0.78, 1.06, 0.86, -0.15, 0.3);
  t.balok(0.26, 0.02, 0.34, PUTIH, -0.62, 1.06, 0.82); t.balok(0.18, 0.13, 0.14, KREM, -0.8, 1.06, 0.55);
  t.pasang(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 20), PUTIH, [0.5, 2.15, -0.91], [Math.PI / 2, 0, 0]); t.balok(0.015, 0.12, 0.01, HITAM, 0.5, 2.15, -0.885); t.balok(0.09, 0.015, 0.01, HITAM, 0.54, 2.145, -0.885);
  for (const y of [1.3, 1.62]) { t.balok(0.9, 0.03, 0.18, KAYU, -0.4, y, -0.84); for (let i = 0; i < 9; i++) t.balok(0.07, 0.2 + t.rng() * 0.06, 0.14, polos(t.pilih(['#a5503f', '#4b6f8a', '#c9ab62', '#5b8175', '#d3cfc6'])), -0.78 + i * 0.094, y + 0.03, -0.84); }
  t.balok(0.5, 0.36, 0.02, polos('#6b4a3a'), 0.5, 1.4, -0.91); for (let i = 0; i < 8; i++) t.balok(0.03, 0.09, 0.01, KUNING, 0.33 + (i % 4) * 0.11, 1.47 + Math.floor(i / 4) * 0.15, -0.895);
}

/** Tiga mesin tiket dalam satu dinding baja, dengan papan tarif di atasnya. */
const mesinTiket = (w: number): THREE.Group => cetakan(`tiket${w}`, (t) => {
    t.balok(w, 2.5, 0.62, HIJAU, 0, 0, -0.19); t.balok(w, 0.1, 0.98, HIJAU_TUA, 0, 0, 0); t.balok(w + 0.06, 0.07, 0.9, HIJAU_MUDA, 0, 2.5, -0.05); t.balok(w, 0.05, 0.1, pijar('#f8f0da'), 0, 2.42, 0.2);
    for (let i = 0; i < w; i++) t.rakit(i - (w - 1) / 2, 0, 0, 0, () => { t.pasang(new RoundedBoxGeometry(0.9, 1.5, 0.7, 3, 0.04), PUTIH, [0, 0.83, 0.14]); t.bidang(0.78, 1.04, TIKET, [0, 0.98, 0.494]); t.balok(0.84, 0.04, 0.12, ABU, 0, 0.4, 0.46); t.balok(0.9, 0.05, 0.4, BESI, 0, 0.05, 0.28); for (const s of [-1, 1]) t.balok(0.02, 0.5, 0.2, HIJAU_MUDA, s * 0.485, 0.75, 0.38); });
    t.rakit(0, 2.05, 0.14, 0, () => kotakLampu(t, w - 0.1, 0.63, 0.06, TARIF, false, HIJAU_TUA));
    t.noda(0, 0.1, 1.8, 0.7);
});

/** Loker berpintu timbul: tiga baris kecil di atas satu baris besar. */
const loker = (w: number): THREE.Group => cetakan(`loker${w}`, (t) => {
    const n = w * 2;
    t.balok(w, 2.1, 0.96, polos('#54655f'), 0, 0, -0.02); t.balok(w + 0.02, 0.12, 0.98, HITAM, 0, 0, 0); t.balok(w + 0.04, 0.06, 1, HIJAU_TUA, 0, 2.1, 0);
    for (let i = 0; i < n; i++) for (const [j, [y, h]] of ([[0.16, 0.68], [0.88, 0.38], [1.3, 0.38], [1.72, 0.34]] as const).entries()) {
      const x = -w / 2 + (i + 0.5) / 2, pakai = t.rng() < 0.45, m = polos((i + j) % 7 === 3 ? '#c98f3f' : j ? '#e0b45a' : '#d3a446');
      t.balok(0.46, h, 0.05, m, x, y, 0.46); t.balok(0.4, h - 0.06, 0.02, m, x, y + 0.03, 0.488); t.balok(0.07, 0.13, 0.03, BESI, x + 0.15, y + h / 2 - 0.065, 0.49); t.balok(0.035, 0.03, 0.03, pijar(pakai ? '#d9493a' : '#58c48c'), x + 0.15, y + h / 2 + 0.02, 0.495); t.balok(0.1, 0.05, 0.012, PUTIH, x - 0.12, y + h - 0.12, 0.496);
    }
    t.rakit(0, 2.42, 0.2, 0, () => kotakLampu(t, 2.2, 0.42, 0.1, nyala(tulisan({ teks: 'コインロッカー', dasar: '#3f5f56', huruf: '#f5f2ec' }, 1024, 200), 0.84), false, HIJAU_TUA));
    if (w > 3) { t.pasang(new RoundedBoxGeometry(0.62, 0.42, 0.34, 3, 0.05), polos('#7b4a3a'), [-1.3, 2.37, 0.1], [0, 0.2, 0]); }
    t.noda(0, 0, w / 2 + 0.2, 0.75);
});
const VARIAN = [undefined, 'biru', 'krem'] as const;
const mesinMinuman = (aset: Aset, p: Prop, w: number): THREE.Group => {
  const g = new THREE.Group(); for (let i = 0; i < w; i++) penaruh(g)(aset.model('SM_MesinMinum', VARIAN[(p.seed + i) % 3]), i - (w - 1) / 2, 0, 0.12, 0);
  g.add(cetakan(`minuman${w}`, (t) => { t.balok(w, 1.7, 0.2, HIJAU_TUA, 0, 0, -0.39); t.noda(0, 0, w / 2 + 0.15, 0.7); })); return g;
};
export function pasangBenda(plan: StationPlan, aset: Aset, taruh: Taruh): void {
  for (const p of plan.props) {
    if (p.y !== 0) continue; const l = letakProp(p), g = p.kind === 'petugas' ? loket() : p.kind === 'mesin-tiket' ? mesinTiket(l.w) : p.kind === 'loker' ? loker(l.w) : p.kind === 'mesin-minuman' ? mesinMinuman(aset, p, l.w) : null;
    if (g) taruh(g, l.x, 0, l.z, l.ry);
  }
}
// Dirakit saat modul dimuat (di belakang layar), bukan saat pemain sampai.
loket(); mesinTiket(3); loker(4); rakKucing(); patung(false); patung(true); bakTanaman(1); bakTanaman(2);
