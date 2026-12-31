import * as THREE from 'three';
import { ABU, BESI, KREM, type Mat, PUTIH, type Tukang, dalam, lukisan, nyala, pijar, polos } from './alat.ts';
import { toon } from '../toon.ts';
import { isiSoba, isiWarung, kapsul, mesinTiket, pintuGulung, rakKoran } from './barang-toko.ts';
import { BARANG, kemasan } from './label.ts';
import { leherAngsa, tenda } from './bagian.ts';
import { KAYU, LEBAR, PANEL, UBIN } from './aula.ts';
import { kotakLampu, tulisan } from './papan.ts';
import type { Tempat } from './tempat.ts';

/** Deret toko di kiri aula. Dirakit menghadap +z lalu diputar, muka toko di z = 0, isi toko ke belakang. */
const DINDING = lukisan(PANEL, '#6e4440'), RAK_GELAP = lukisan(KAYU, '#5f4337');
const BUKU = ['#9c4a40', '#c9a452', '#466f86', '#597a5c', '#cfc6b2', '#8a4d63', '#5f5680', '#38434f', '#b3784a', '#d8d1c1'];

interface Petak { readonly z: number; readonly w: number; readonly nama: string; readonly kecil: string; readonly dasar: string; readonly huruf: string; readonly tenda?: readonly [string, string]; readonly dinding: Mat }
function rangka(t: Tukang, p: Petak): void {
  const { w } = p;
  for (const s of [-1, 1]) { t.balok(0.32, 3.6, 0.34, p.dinding, s * (w / 2 - 0.16), 0, -0.1, 3); t.balok(0.38, 0.4, 0.42, polos('#4f4a4d'), s * (w / 2 - 0.16), 0, -0.1); t.balok(0.36, 0.05, 0.4, KREM, s * (w / 2 - 0.16), 0.4, -0.1); t.balok(0.36, 0.08, 0.4, KREM, s * (w / 2 - 0.16), 2.5, -0.1); }
  t.balok(w, 0.95, 0.35, p.dinding, 0, 2.65, -0.12, 3); t.balok(w, 0.07, 0.62, KREM, 0, 3.6, -0.06); t.balok(w, 0.05, 0.5, polos('#7d766f'), 0, 3.55, -0.08);
  for (let i = 0, n = Math.round(w / 0.17); i < n; i++) t.balok(0.085, 0.07, 0.12, KREM, -w / 2 + (w / n) * (i + 0.5), 3.48, 0.1); // deret gigi di bawah lis
  for (const s of [-1, 1]) for (const [y, h] of [[0.6, 0.85], [1.6, 0.75]] as const) { const x = s * (w / 2 - 0.16), m = polos('#4f4a4d'); for (const k of [-1, 1]) { t.balok(0.018, h, 0.02, m, x + k * 0.095, y, 0.075); t.balok(0.2, 0.018, 0.02, m, x, k > 0 ? y + h : y, 0.075); } }
  t.rakit(0, 3.11, 0.16, 0, () => { kotakLampu(t, w - 0.5, 0.74, 0.18, nyala(tulisan({ teks: p.nama, kecil: p.kecil, dasar: p.dasar, huruf: p.huruf }, 1024, 192), 0.88), false, polos('#5c5048')); for (const s of [-1, 1]) t.balok(0.06, 0.1, 0.3, BESI, s * (w * 0.36), -0.44, -0.08); });
  for (const s of [-1, 0, 1]) leherAngsa(t, s * w * 0.28, 3.64);
  if (p.tenda) t.rakit(0, 2.7, 0.2, 0, () => tenda(t, w - 0.5, 0.75, ...p.tenda!));
}
type Isi = 'buku' | 'barang' | 'mangkuk';
const RAK_TERANG = toon({ map: KAYU, warna: '#6f5040', bayangan: '#e2cfb4' }), KERAMIK = ['#c9c1b2', '#6d8494', '#a5644c', '#b9b09e'];
function tumpukan(t: Tukang, x: number, y: number, z: number): void {
  if (t.rng() < 0.3) { const botol = dalam('#4d6b57'); t.tabung(0.045, 0.2, botol, x, y, z, 0.045, 10); t.tabung(0.045, 0.07, botol, x, y + 0.2, z, 0.016, 10); t.tabung(0.047, 0.09, dalam('#d8cfba'), x, y + 0.05, z, 0.047, 10); return; }
  const n = 2 + Math.floor(t.rng() * 4), m = dalam(t.pilih(KERAMIK)); for (let k = 0; k < n; k++) t.tabung(0.045, 0.045, k % 2 ? dalam('#ded7c8') : m, x, y + k * 0.036, z, 0.085, 14);
}
/** Rak berisi benda sungguhan: buku tegak, buku miring, atau kotak dan botol. */
function rak(t: Tukang, w: number, tinggi: number, tebal: number, jarak: number, isi: Isi): void {
  t.balok(w, tinggi, 0.04, RAK_GELAP, 0, 0, -tebal); for (const s of [-1, 0, 1]) t.balok(0.05, tinggi, tebal, RAK_TERANG, s * (w / 2 - 0.025), 0, -tebal / 2);
  for (let y = 0.08; y < tinggi - 0.1; y += jarak) {
    t.balok(w, 0.035, tebal, RAK_TERANG, 0, y, -tebal / 2); t.balok(w, 0.05, 0.02, dalam('#a97c5a'), 0, y - 0.01, 0.005);
    if (isi === 'mangkuk') { for (let x = -w / 2 + 0.17; x < w / 2 - 0.1; x += 0.2) if (Math.abs(x) > 0.1) tumpukan(t, x, y + 0.035, -0.13); continue; }
    if (isi === 'barang') { deretKemasan(t, w, y + 0.035, jarak); continue; }
    for (let x = -w / 2 + 0.07; x < w / 2 - 0.1;) {
      if (Math.abs(x) < 0.05) { x = 0.05; continue; }
      const lebar = 0.028 + t.rng() * 0.04, h = jarak * (0.62 + t.rng() * 0.24), z = -0.1 - t.rng() * 0.025;
      t.balok(lebar - 0.004, h, 0.17, dalam(t.pilih(BUKU)), x + lebar / 2, y + 0.035, z).castShadow = false; if (t.rng() < 0.55) t.balok(lebar - 0.002, h * 0.12, 0.172, dalam('#d8d1c1'), x + lebar / 2, y + 0.035 + h * 0.68, z).castShadow = false;
      x += lebar + (t.rng() < 0.06 ? 0.07 : 0.002);
    }
  }
}
/** Tiap jenis kemasan mengisi beberapa muka berturut-turut, dua lapis ke atas kalau muat, seperti rak kios sungguhan. */
function deretKemasan(t: Tukang, w: number, y: number, jarak: number): void {
  let i = Math.floor(t.rng() * BARANG.length);
  for (let x = -w / 2 + 0.08; x < w / 2 - 0.16; i += 3) {
    const b = BARANG[i % BARANG.length]!, tumpuk = b.h * 2.4 < jarak ? 2 : 1;
    for (let k = 0, n = 3 + (i % 2); k < n && x + b.w < w / 2 - 0.06; k++, x += b.w * 1.06) { if (Math.abs(x + b.w / 2) < b.w / 2 + 0.03) continue; for (let v = 0; v < tumpuk; v++) kemasan(t, i, x + b.w / 2, y + v * b.h * 1.02, -0.1, 1); }
    x += 0.025;
  }
}
function ruang(t: Tukang, w: number, isi: Isi): void {
  const jarak = isi === 'buku' ? 0.34 : 0.42;
  t.balok(w, 0.05, 2, polos('#5e4a40'), 0, 0, -1); t.balok(w, 0.1, 2, polos('#8a7a6a'), 0, 2.75, -1);
  t.rakit(0, 0, -1.35, 0, () => rak(t, w - 0.5, 2.6, 0.3, jarak, isi));
  for (const s of [-1, 1]) t.rakit(s * (w / 2 - 0.3), 0, -0.85, -s * Math.PI / 2, () => rak(t, 1, 2.6, 0.24, jarak, isi));
  for (const s of [-1, 1]) { t.balok(0.9, 0.05, 0.16, PUTIH, s * w * 0.2, 2.69, -0.6); t.balok(0.84, 0.02, 0.1, pijar('#f6ecd6'), s * w * 0.2, 2.675, -0.6); }
}
function meja(t: Tukang, w: number, warna: Mat): void {
  t.balok(w, 0.92, 0.6, warna, 0, 0, 0); t.balok(w + 0.02, 0.14, 0.64, polos('#4a3833'), 0, 0, 0); t.balok(w + 0.12, 0.05, 0.78, PUTIH, 0, 0.92, 0.02); t.balok(w + 0.08, 0.03, 0.72, ABU, 0, 0.89, 0.02);
  const n = Math.round(w / 0.75), s = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + s * (i + 0.5); for (const k of [-1, 1]) { t.balok(0.035, 0.6, 0.03, polos('#a97c5a'), x + k * (s / 2 - 0.07), 0.21, 0.31); t.balok(s - 0.11, 0.035, 0.03, polos('#a97c5a'), x, k > 0 ? 0.78 : 0.21, 0.31); } }
}

function soba(t: Tukang, p: Petak): void {
  rangka(t, p); ruang(t, p.w, 'mangkuk'); meja(t, p.w - 0.7, lukisan(KAYU, '#7a5444')); isiSoba(t, p.w);
  const tiang = polos('#8a6243'); t.pipa([-2.02, 2.54, 0.3], [2.02, 2.54, 0.3], 0.024, tiang); for (const s of [-1, 1]) { t.pasang(new THREE.SphereGeometry(0.04, 12, 8), tiang, [s * 2.03, 2.54, 0.3]); t.balok(0.05, 0.08, 0.32, tiang, s * 1.8, 2.5, 0.16); }
  // Noren: tiap lembar sedikit miring sendiri, dengan simpul gantungan dan lipit.
  for (let i = 0; i < 6; i++) t.rakit(-1.65 + i * 0.66, 2.52, 0.3 + (i % 3) * 0.014, (i % 2 ? 1 : -1) * 0.05, () => {
    const kain = polos(i % 2 ? '#87312b' : '#8f362f'); t.balok(0.63, 0.58, 0.015, kain, 0, -0.61, 0); t.balok(0.63, 0.03, 0.02, polos('#d8cbb4'), 0, -0.57, 0); t.tabung(0.13, 0.02, polos('#d8cbb4'), 0, -0.33, 0, 0.13, 20).rotation.x = Math.PI / 2; t.tabung(0.075, 0.024, kain, 0, -0.33, 0, 0.075, 20).rotation.x = Math.PI / 2;
    for (const x of [-0.24, 0, 0.24]) t.balok(0.05, 0.1, 0.055, kain, x, -0.05, 0); for (const x of [-0.27, 0.26]) t.balok(0.014, 0.42, 0.02, polos('#74271f'), x, -0.5, 0.002);
  });
}
function warung(t: Tukang, p: Petak): void { rangka(t, p); ruang(t, p.w, 'barang'); meja(t, p.w - 0.7, lukisan(KAYU, '#94765a')); isiWarung(t, p.w); }
function tutup(t: Tukang, p: Petak): void { rangka(t, p); pintuGulung(t, p.w - 0.64); }
/** Petak buku versi lama, dipakai selama SM_TokoBuku belum ada. */
function buku(t: Tukang, p: Petak): void {
  rangka(t, p); ruang(t, p.w, 'buku'); meja(t, p.w - 0.7, lukisan(KAYU, '#7d5a44'));
  for (let i = 0; i < 9; i++) for (let k = 0, y = 0.97; k < 2 + (i * 7) % 4; k++) { const h = 0.03 + t.rng() * 0.03; t.balok(0.2, h, 0.28, polos(t.pilih(BUKU)), -1.7 + i * 0.42, y, 0.1, 1, (t.rng() - 0.5) * 0.3); t.balok(0.19, h * 0.7, 0.284, polos('#d8d1c1'), -1.695 + i * 0.42, y + h * 0.15, 0.1); y += h; }
}

export function bangunToko(t: Tukang, tempat: Tempat): void {
  const X = -LEBAR + 0.17, petak: Record<string, Petak> = {
    soba: { z: 7.6, w: 4.6, dinding: DINDING, nama: '立ち食いそば', kecil: 'SOBA MARUHI', dasar: '#231c20', huruf: '#e8c063' },
    buku: { z: 2.8, w: 4.6, dinding: lukisan(PANEL, '#475a7a'), nama: 'つきかげ書店', kecil: 'BUKU BEKAS', dasar: '#dccb9f', huruf: '#74302a', tenda: ['#3d5478', '#c9c3b4'] },
    warung: { z: -2, w: 4.6, dinding: lukisan(PANEL, '#958a75'), nama: 'ひかり売店', kecil: 'HIKARI', dasar: '#a83c33', huruf: '#efe4cf', tenda: ['#a83c33', '#d6cfc0'] },
    tutup: { z: -6.6, w: 4.2, dinding: lukisan(PANEL, '#6d6a6a'), nama: '準備中', kecil: 'TUTUP', dasar: '#38464a', huruf: '#c9c2b4' },
  };
  const pasang = (p: Petak, f: (t: Tukang, p: Petak) => void) => t.bergaris(() => t.rakit(X, 0, p.z, Math.PI / 2, () => f(t, p)));
  pasang(petak.soba!, soba); pasang(petak.warung!, warung); pasang(petak.tutup!, tutup);
  tempat('SM_TokoBuku', X, petak.buku!.z, Math.PI / 2, () => pasang(petak.buku!, buku));
  // Barang di trotoar: mesin tiket soba, mesin kapsul, dan rak koran.
  const depan = (z: number, jauh: number, w: number, tinggi: number, f: () => void) => { t.bergaris(() => t.rakit(X, 0, z, Math.PI / 2, f)); t.noda(X + jauh, z, 0.32, w * 0.62); t.padat(X + jauh, z, 0.45, w, tinggi); };
  depan(9.35, 0.62, 0.65, 1.7, () => mesinTiket(t, 0, 0.62)); depan(-2.75, 0.62, 0.42, 0, () => kapsul(t, 0, 0.62, '#a83c33')); depan(-3.2, 0.62, 0.42, 0, () => kapsul(t, 0, 0.62, '#3d5478')); depan(-1.75, 0.64, 0.6, 0, () => rakKoran(t, 0, 0.64));
  tempat('SM_PotTanaman', X + 0.55, -8.35, 0.7, () => {}); t.noda(X + 0.55, -8.35, 0.28); tempat('SM_Peti', X + 0.52, -4.95, Math.PI / 2 - 0.08, () => {}); t.noda(X + 0.52, -4.95, 0.4, 0.5); t.padat(X + 0.52, -4.95, 0.6, 0.85);
  for (const p of Object.values(petak)) t.padat(X, p.z, p === petak.tutup ? 0.4 : 1.1, p.w);
  t.balok(0.3, 3.9, 4.2, lukisan(UBIN, '#cfcac4'), -LEBAR, 0, -10.8); t.balok(0.36, 0.2, 4.2, polos('#7d766f'), -LEBAR, 0, -10.8); t.balok(0.4, 0.08, 4.2, KREM, -LEBAR, 3.88, -10.8);
  t.padat(-LEBAR, -2, 0.5, 26);
}
