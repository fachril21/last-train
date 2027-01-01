import * as THREE from 'three';
import { mulberry32 } from '../../core/rng.ts';
import { type Ctx, type Rng, isi, jalur } from '../../seni/lukis.ts';

/** Satu gambar untuk seluruh kota, dan kembarannya yang menyala waktu malam. Dinding netral, warnanya dari titik. */
export interface Sel { readonly u0: number; readonly v0: number; readonly u1: number; readonly v1: number }
type Lukis = (c: Ctx, m: Ctx, w: number, h: number, r: Rng) => void;
const SISI = 2048, MALAM = 0.5, TEXT = '"Yu Gothic UI", "Meiryo", "Hiragino Sans", sans-serif', HANGAT = '#e8ac5c', SEJUK = '#b9c7c4';
const kertas = (s: number) => { const el = document.createElement('canvas'); el.width = el.height = s; return el.getContext('2d')!; };
const SIANG = kertas(SISI), GELAP = kertas(SISI * MALAM), rng = mulberry32(77);
GELAP.scale(MALAM, MALAM); isi(GELAP, '#000', 0, 0, SISI, SISI);
// Urutan pemakaian di bawah dari yang tinggi ke yang pendek, supaya barisnya tidak banyak terbuang.
let px = 0, py = 0, tinggi = 0;
function sel(w: number, h: number, lukis: Lukis): Sel {
  if (px + w > SISI) { px = 0; py += tinggi; tinggi = 0; }
  if (py + h > SISI) throw new Error('Atlas kota penuh');
  for (const c of [SIANG, GELAP]) { c.save(); c.translate(px, py); c.beginPath(); c.rect(0, 0, w, h); c.clip(); }
  lukis(SIANG, GELAP, w, h, rng); SIANG.restore(); GELAP.restore();
  const s = { u0: (px + 1.5) / SISI, u1: (px + w - 1.5) / SISI, v0: 1 - (py + h - 1.5) / SISI, v1: 1 - (py + 1.5) / SISI };
  px += w; tinggi = Math.max(tinggi, h); return s;
}
const seri = <A>(l: readonly A[], w: number, h: number, f: (a: A) => Lukis): readonly Sel[] => l.map((a) => sel(w, h, f(a)));

const DINDING = '#e2ded8';
function dinding(c: Ctx, w: number, h: number, ubin: boolean): void {
  isi(c, DINDING, 0, 0, w, h);
  if (ubin) for (let y = 0; y < h; y += 15) { isi(c, 'rgba(70,56,54,.2)', 0, y, w, 2); for (let x = (y / 15) % 2 ? 0 : 16; x < w; x += 32) isi(c, 'rgba(70,56,54,.16)', x, y, 2, 15); }
  isi(c, 'rgba(60,48,50,.3)', 0, h - 5, w, 5); isi(c, 'rgba(255,255,255,.4)', 0, 0, w, 4);
}
interface Jendela { readonly nyala?: string; readonly tirai?: 'kain' | 'kerai' | 'separuh'; readonly tinggi?: number; readonly kisi?: number; readonly ubin?: boolean }
/** Satu petak dinding 2,4 x 2,9 m dengan jendelanya: kusen berbayang, pantulan miring, tirai. */
const jendela = (o: Jendela): Lukis => (c, m, w, h) => {
  dinding(c, w, h, o.ubin ?? false);
  const p = 138, t = o.tinggi ?? 112, x = (w - p) / 2, y = 62;
  isi(c, '#5f5a5d', x - 10, y - 10, p + 20, t + 22); isi(c, '#f3efe8', x - 14, y + t + 6, p + 28, 9); isi(c, 'rgba(50,40,46,.45)', x - 14, y + t + 15, p + 28, 8);
  isi(c, '#46566a', x, y, p, t); jalur(c, '#8199ae', 0, [[x, y], [x + p, y], [x + p, y + t * 0.2], [x, y + t * 0.72]], true); jalur(c, '#b1c1cc', 0, [[x + 14, y], [x + 48, y], [x, y + t * 0.36], [x, y + 14]], true);
  if (o.nyala) { isi(m, o.nyala, x, y, p, t); isi(m, 'rgba(60,30,20,.45)', x, y + t * 0.7, p, t * 0.3); }
  if (o.tirai === 'kerai') for (let k = 0; k < t * 0.7; k += 10) { isi(c, '#d5cfc3', x, y + k, p, 7); isi(c, '#96918a', x, y + k + 7, p, 3); isi(m, 'rgba(0,0,0,.45)', x, y + k + 7, p, 3); }
  if (o.tirai === 'kain' || o.tirai === 'separuh') for (const [a, b] of o.tirai === 'kain' ? [[0, p]] as const : [[0, 40], [p - 34, 34]] as const) for (let k = 0; k < b; k += 12) { isi(c, k % 24 ? '#c9bfb0' : '#dcd4c7', x + a + k, y, 12, t); isi(m, k % 24 ? 'rgba(60,20,10,.4)' : 'rgba(60,20,10,.25)', x + a + k, y, 12, t); }
  const n = o.kisi ?? 2; for (let k = 0; k <= n; k++) for (const q of [c, m]) isi(q, q === c ? '#39383f' : '#000', x + (p / n) * k - 3, y, 6, t);
  for (const v of [y, y + t - 5]) isi(c, '#39383f', x - 2, v, p + 4, 5);
};
export const JENDELA = seri<Jendela>([{}, { nyala: HANGAT, tirai: 'separuh' }, { tirai: 'kain' }, { tirai: 'kerai', kisi: 3 }, { nyala: SEJUK, tirai: 'kerai' }, { tinggi: 86, kisi: 3 }, { nyala: HANGAT, tirai: 'kain' }, { tirai: 'separuh', kisi: 3 }], 224, 270, jendela);
export const JENDELA_UBIN = seri<Jendela>([{ ubin: true }, { ubin: true, nyala: HANGAT, tirai: 'separuh' }, { ubin: true, tirai: 'kain' }, { ubin: true, tirai: 'kerai' }, { ubin: true, nyala: SEJUK, tirai: 'kain' }, { ubin: true, tinggi: 86, kisi: 3 }], 224, 270, jendela);
const KOSONG = [false, true].map((u) => sel(224, 270, (c, _m, w, h) => { dinding(c, w, h, u); isi(c, '#8f8a86', 150, 70, 34, 24); for (let k = 0; k < 4; k++) isi(c, '#5f5a5d', 153, 74 + k * 5, 28, 2); })) as [Sel, Sel];
export const dindingKosong = (ubin: boolean): Sel => KOSONG[ubin ? 1 : 0];

const kucing = (c: Ctx, x: number, y: number, s: number, w: string, muka = '#2a2329') => {
  c.fillStyle = w; c.beginPath(); c.ellipse(x, y, s, s * 0.86, 0, 0, 7); c.fill(); for (const k of [-1, 1]) jalur(c, w, 0, [[x + k * s * 0.95, y - s * 0.1], [x + k * s * 0.82, y - s * 1.2], [x + k * s * 0.2, y - s * 0.76]], true);
  for (const k of [-1, 1]) jalur(c, muka, Math.max(2, s * 0.1), [[x + k * s * 0.6, y - s * 0.02], [x + k * s * 0.42, y - s * 0.16], [x + k * s * 0.24, y - s * 0.02]]); jalur(c, muka, Math.max(2, s * 0.09), [[x - s * 0.18, y + s * 0.26], [x, y + s * 0.38], [x + s * 0.18, y + s * 0.26]]);
};
interface Toko { readonly isi: readonly string[]; readonly jenis: 'rak' | 'kaca' | 'tutup' | 'mesin' }
/** Lantai dasar 4,6 x 2,7 m: rangka, kaca, dan isinya sebagai bidang besar. */
const muka = (o: Toko): Lukis => (c, m, w, h, r) => {
  if (o.jenis === 'tutup') { isi(c, '#a9a8a4', 0, 0, w, h); for (let y = 0; y < h; y += 13) isi(c, '#85847f', 0, y, w, 4); isi(c, '#6b6a68', 0, h - 16, w, 16); isi(c, '#ece6d8', w * 0.4, 96, 84, 60); isi(c, '#a4473c', w * 0.4 + 12, 116, 60, 7); return; }
  const n = 3, p = w / n; isi(c, '#3b3337', 0, 0, w, h); isi(c, '#7b6350', 0, 26, w, h * 0.62); isi(c, '#d9bd8b', 0, 26, w, 34); isi(m, '#d89a50', 0, 26, w, h * 0.68); isi(m, '#f1c988', 0, 26, w, 40);
  for (let y = 88; y < h * 0.74; y += 46) { isi(c, '#5c473c', 0, y + 34, w, 7); isi(m, '#5a3418', 0, y + 34, w, 7); for (let x = 6; x < w - 16;) { const b = 16 + r() * 22, t = 16 + r() * 17, q = o.isi[Math.floor(r() * o.isi.length)]!; for (const k of [c, m]) isi(k, q, x, y + 34 - t, b, t); isi(m, 'rgba(0,0,0,.25)', x, y + 34 - t, b, t); x += b + 3; } }
  if (o.jenis === 'mesin') for (let k = 0; k < 5; k++) { const x = 20 + k * (w / 5); isi(c, '#d6d5cf', x, 92, 66, 122); c.fillStyle = '#46566a'; c.beginPath(); c.arc(x + 33, 150, 24, 0, 7); c.fill(); isi(m, '#b8a787', x, 92, 66, 122); }
  if (o.jenis === 'kaca') { jalur(c, 'rgba(190,212,222,.38)', 0, [[60, 26], [170, 26], [40, h], [0, h], [0, 150]], true); jalur(c, 'rgba(190,212,222,.3)', 0, [[300, 26], [340, 26], [190, h], [150, h]], true); }
  isi(c, '#64594f', 0, h * 0.78, w, h * 0.22); isi(c, '#4a4140', 0, h * 0.78, w, 6); isi(m, '#1c0f08', 0, h * 0.78, w, h * 0.22);
  const pintu = p; isi(c, '#5a6a74', pintu, 40, p, h - 40); jalur(c, '#93a9b5', 0, [[pintu, 40], [pintu + p, 40], [pintu, h * 0.6]], true); isi(m, '#c98f4c', pintu, 40, p, h - 60);
  for (let k = 0; k <= n; k++) { isi(c, '#2f2c33', k * p - 5, 0, 10, h); isi(m, '#000', k * p - 5, 0, 10, h); } isi(c, '#2f2c33', pintu + p / 2 - 3, 40, 6, h); isi(m, '#000', pintu + p / 2 - 3, 40, 6, h); isi(c, '#2f2c33', 0, 0, w, 26); isi(m, '#000', 0, 0, w, 26);
};
export const TOKO = seri<Toko>([
  { jenis: 'rak', isi: ['#7f9a56', '#c98a3e', '#b4523f', '#d5c273', '#5d7f4d'] }, { jenis: 'kaca', isi: ['#c99a5f', '#a8713f', '#e0c08c'] }, { jenis: 'rak', isi: ['#8d5a50', '#4f6d86', '#c4a65c', '#d5cbb8', '#5f7a5f'] }, { jenis: 'mesin', isi: ['#7f97a5', '#d8d3c6'] },
  { jenis: 'kaca', isi: ['#b8747c', '#e3d2bb', '#7a8f6c', '#c9a452'] }, { jenis: 'tutup', isi: [] }, { jenis: 'kaca', isi: ['#5c7282', '#cfc6b2', '#a65444'] }, { jenis: 'rak', isi: ['#d9d1c0', '#a65444', '#46708a', '#c4a65c'] }], 408, 260, muka);

type Papan = readonly [teks: string, kecil: string, dasar: string, huruf: string];
const muat = (c: Ctx, teks: string, x: number, y: number, t: number, lebar: number) => { c.font = `900 ${t}px ${TEXT}`; const s = t * Math.min(1, lebar / c.measureText(teks).width); c.font = `900 ${s}px ${TEXT}`; c.fillText(teks, x, y); };
const rata = (c: Ctx) => { c.textAlign = 'center'; c.textBaseline = 'middle'; };
const keDua = (c: Ctx, m: Ctx, f: (q: Ctx) => void, redup = 0.18) => { f(c); f(m); isi(m, `rgba(0,0,0,${redup})`, 0, 0, SISI, SISI); };
const papan = ([teks, kecil, dasar, huruf]: Papan): Lukis => (c, m, w, h) => keDua(c, m, (q) => { rata(q); isi(q, dasar, 0, 0, w, h); isi(q, huruf, 0, h - 9, w, 4); q.fillStyle = huruf; muat(q, teks, w * 0.42, h * 0.47, h * 0.6, w * 0.6); muat(q, kecil, w * 0.86, h * 0.5, h * 0.24, w * 0.2); });
const tegak = ([teks, , dasar, huruf]: Papan): Lukis => (c, m, w, h) => keDua(c, m, (q) => { const n = [...teks], s = Math.min(w * 0.76, (h * 0.86) / n.length); rata(q); isi(q, dasar, 0, 0, w, h); q.strokeStyle = huruf; q.lineWidth = 3; q.strokeRect(6, 6, w - 12, h - 12); q.fillStyle = huruf; q.font = `900 ${s}px ${TEXT}`; n.forEach((k, i) => q.fillText(k, w / 2, h / 2 + (i - (n.length - 1) / 2) * s * 1.05)); });
export const TEGAK = seri<Papan>([['喫茶', '', '#6b4a3c', '#ecd9b0'], ['歯科', '', '#d9dad3', '#3f6480'], ['学習塾', '', '#3f5474', '#ece0c2'], ['質', '', '#a34338', '#f2e6cc'], ['鍼灸', '', '#d8c79f', '#4c5a48'], ['酒', '', '#39444f', '#e8c98a']], 96, 270, tegak);

/** Muka gedung jauh, 9,6 x 8,7 m: hanya jendela, tanpa rincian yang berkedip. */
export const JAUH = seri([0, 1, 2], 256, 256, (mode) => (c, m, w, h, r) => {
  isi(c, DINDING, 0, 0, w, h); for (let j = 0; j < 3; j++) { const y = j * 85.4; isi(c, '#b9b3ae', 0, y + 78, w, 8); if (mode === 1) isi(c, '#cfcac4', 0, y + 52, w, 26);
    for (let i = 0; i < 4; i++) { const x = i * 64 + (mode === 2 ? 6 : 14), l = mode === 2 ? 52 : 36, t = mode === 1 ? 32 : 42, nyala = r() < 0.36; isi(c, '#5c6a7a', x, y + 18, l, t); jalur(c, '#8397a8', 0, [[x, y + 18], [x + l, y + 18], [x, y + 18 + t * 0.7]], true); if (nyala) isi(m, r() < 0.75 ? '#b98a4e' : '#94a19d', x, y + 18, l, t); } }
});
export const GENTENG = sel(256, 256, (c, _m, w, h) => { isi(c, '#dcd8d6', 0, 0, w, h); for (let y = 0; y < h; y += 32) isi(c, 'rgba(38,32,42,.3)', 0, y, w, 5); for (let x = 0; x < w; x += 32) { isi(c, 'rgba(38,32,42,.18)', x, 0, 5, h); isi(c, 'rgba(255,255,255,.28)', x + 9, 0, 5, h); } });
export const PAPAN_KAYU = sel(256, 270, (c, _m, w, h) => { isi(c, '#e4dfd8', 0, 0, w, h); for (let y = 0; y < h; y += 27) { isi(c, 'rgba(50,38,40,.3)', 0, y, w, 4); isi(c, 'rgba(255,255,255,.35)', 0, y + 4, w, 3); } });
/** Batu trotoar 2 x 2 m. */
export const BATU = sel(256, 256, (c, _m, w, h, r) => { isi(c, '#c2bcb4', 0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) { isi(c, ['#dcd7cf', '#d5d0c8', '#e0dbd3'][Math.floor(r() * 3)]!, i * 128 + (j % 2) * 64 + 2, j * 64 + 2, 124, 60); } });
export const JENDELA_RUMAH = seri([true, false], 256, 270, (nyala) => (c, m, w, h) => { isi(c, '#e4dfd8', 0, 0, w, h); for (let y = 0; y < h; y += 27) isi(c, 'rgba(50,38,40,.26)', 0, y, w, 4); isi(c, '#6b625e', 46, 66, 164, 116); isi(c, '#4b5a6b', 54, 74, 148, 100); jalur(c, '#8fa5b5', 0, [[54, 74], [202, 74], [54, 150]], true); isi(c, '#39383f', 125, 74, 6, 100); isi(c, '#f0ece4', 40, 182, 176, 9); isi(c, 'rgba(50,40,46,.4)', 40, 191, 176, 7); if (!nyala) { for (let x = 54; x < 118; x += 16) isi(c, x % 32 ? '#c9bfb0' : '#dad2c5', x, 74, 16, 100); return; } isi(m, HANGAT, 54, 74, 148, 100); isi(m, '#000', 125, 74, 6, 100); });

/** Gapura jalan toko dan papan arah ke kuil. Nama jalan dan kuilnya karangan. */
export const GAPURA = sel(1024, 150, (c, m, w, h) => keDua(c, m, (q) => { rata(q); isi(q, '#ece4d0', 0, 0, w, h); isi(q, '#a34338', 0, 0, w, 12); isi(q, '#a34338', 0, h - 12, w, 12); q.fillStyle = '#3a2f33'; muat(q, 'ねこみち商店街', w / 2, h * 0.52, 104, 700); for (const x of [84, w - 84]) kucing(q, x, 84, 44, '#a34338', '#ece4d0'); }, 0.1));
export const ARAH = seri([-1, 1], 420, 150, (s) => (c, m, w, h) => keDua(c, m, (q) => { rata(q); isi(q, '#6d4636', 0, 0, w, h); isi(q, '#f0e8d6', 7, 7, w - 14, h - 14); const x = s < 0 ? 70 : w - 70; jalur(q, '#a34338', 17, [[x + s * -34, 75], [x + s * 28, 75]]); jalur(q, '#a34338', 17, [[x + s * 2, 45], [x + s * 32, 75], [x + s * 2, 105]]); kucing(q, w / 2 - s * 126, 82, 38, '#3a2f33', '#f0e8d6'); q.fillStyle = '#3a2f33'; muat(q, '三毛寺', w / 2 - s * 8, 64, 62, 160); muat(q, 'KUIL MIKEDERA', w / 2 - s * 8, 116, 23, 170); }, 0.25));
export const TENDA = seri([['#a5493d', '#e2d8c5'], ['#4d7063', '#e2d8c5'], ['#c0a05a', '#e8dfcd']] as const, 128, 128, ([a, b]) => (c, _m, w, h) => { for (let k = 0; k < 8; k++) isi(c, k % 2 ? b : a, k * 16, 0, 16, h); isi(c, 'rgba(40,28,34,.25)', 0, h - 5, w, 5); });

/** Kolam cahaya di aspal, bertingkat seperti bayangan sentuh. */
export const KOLAM = sel(128, 128, (c, m, w, h) => { isi(c, '#fff', 0, 0, w, h); for (const [s, t] of [[60, 0.13], [44, 0.22], [26, 0.3]] as const) { m.fillStyle = `rgb(${t * 255},${t * 176},${t * 92})`; m.beginPath(); m.arc(64, 64, s, 0, 7); m.fill(); } });
export const NAMA = seri<Papan>([
  ['まるはち青果', 'SAYUR', '#4f6f4c', '#efe6cf'], ['ひなたパン', 'ROTI', '#d8c79f', '#8a4a34'], ['ふみづき書房', 'BUKU', '#3f5474', '#ece0c2'], ['しろいと洗濯', 'KOIN', '#d5d6cf', '#3f6480'],
  ['花のたね', 'BUNGA', '#b77f7f', '#f5ecdc'], ['ことぶき時計', 'JAM', '#4a4248', '#d4b56a'], ['みみ喫茶', 'KOPI', '#6b4a3c', '#ecd9b0'], ['肉球薬局', 'OBAT', '#e0dccd', '#3f7a62'],
  ['福まねき堂', 'PATUNG', '#a34338', '#f2e6cc'], ['だんご三毛', 'DANGO', '#c79a48', '#4c2f28'], ['つばめ床屋', 'CUKUR', '#dfe0da', '#9a4038'], ['かわら食堂', 'MAKAN', '#39444f', '#e8c98a']], 400, 80, papan);
export const LAMPION = sel(128, 64, (c, m, w, h) => keDua(c, m, (q) => { isi(q, '#e6cfa4', 0, 0, w, h); isi(q, '#a34338', 0, 0, w, 8); isi(q, '#a34338', 0, h - 8, w, 8); for (const x of [0, 32, 64, 96]) kucing(q, x + 16, 36, 9, '#a34338', '#e6cfa4'); }, 0));
const PUTIH = sel(64, 64, (c, _m, w, h) => isi(c, '#fff', 0, 0, w, h)), PU = (PUTIH.u0 + PUTIH.u1) / 2, PV = (PUTIH.v0 + PUTIH.v1) / 2;
/** Satu titik saja: kalau melebar, warna petak sebelah merembes di balok tipis yang jauh. */
export const POLOS: Sel = { u0: PU, u1: PU, v0: PV, v1: PV };
export const LAMPU = sel(64, 64, (c, m, w, h) => { isi(c, '#ece6d6', 0, 0, w, h); isi(m, '#ffdf9f', 0, 0, w, h); });
const gambar = (c: Ctx) => { const t = new THREE.CanvasTexture(c.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const ATLAS = gambar(SIANG), ATLAS_MALAM = gambar(GELAP);
