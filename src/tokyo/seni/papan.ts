import type * as THREE from 'three';
import { HITAM, KREM, type Mat, type Tukang, nyala, polos } from './alat.ts';
import { type Ctx, isi, jalur, kanvas } from './lukis.ts';

const TEXT = '"Yu Gothic UI", "Meiryo", "Hiragino Sans", sans-serif';
export interface Tulisan { readonly teks: string; readonly kecil?: string; readonly dasar: string; readonly huruf: string; readonly tegak?: boolean; readonly gaya?: 'lis' | 'pita' | 'petunjuk' }

function muat(c: Ctx, teks: string, x: number, y: number, tinggi: number, lebar: number, tebal = 900): void {
  c.font = `${tebal} ${tinggi}px ${TEXT}`; const s = tinggi * Math.min(1, lebar / c.measureText(teks).width);
  c.font = `${tebal} ${s}px ${TEXT}`; c.fillText(teks, x, y);
}
function tulisTegak(c: Ctx, p: Tulisan, w: number, h: number): void {
  const n = [...p.teks], atas = p.gaya === 'pita' ? 0.17 : 0.07, size = Math.min(w * 0.76, (h * (0.93 - atas)) / n.length), sisa = (h * (0.96 - atas) - size * n.length) / 2;
  if (p.gaya === 'pita') { isi(c, p.huruf, 0, 0, w, h * 0.13); c.fillStyle = p.dasar; c.beginPath(); c.arc(w / 2, h * 0.065, Math.min(w * 0.24, h * 0.045), 0, 7); c.fill(); isi(c, p.huruf, 0, h * 0.97, w, h * 0.03); }
  else { c.strokeStyle = p.huruf; c.lineWidth = w * 0.03; c.strokeRect(w * 0.06, w * 0.06, w * 0.88, h - w * 0.12); }
  c.fillStyle = p.huruf; c.font = `900 ${size}px ${TEXT}`;
  n.forEach((ch, i) => { const y = h * atas + sisa + size * (i + 0.52); if (ch !== 'ー') { c.fillText(ch, w / 2, y); return; } c.save(); c.translate(w / 2, y); c.rotate(Math.PI / 2); c.scale(1, -1); c.fillText(ch, 0, 0); c.restore(); });
}
function tulisDatar(c: Ctx, p: Tulisan, w: number, h: number): void {
  if (p.gaya === 'petunjuk') isi(c, p.huruf === '#f5f2ec' ? '#d7141a' : p.huruf, 0, h * 0.93, w, h * 0.07);
  else { c.strokeStyle = p.huruf; c.lineWidth = h * 0.025; c.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86); isi(c, p.huruf, h * 0.07, h * 0.8, w - h * 0.14, h * 0.13); }
  c.fillStyle = p.huruf; muat(c, p.teks, w / 2, h * (p.kecil ? 0.42 : 0.52), h * (p.kecil ? 0.52 : 0.7), w * 0.86);
  if (p.kecil) { c.fillStyle = p.gaya === 'petunjuk' ? p.huruf : p.dasar; muat(c, p.kecil, w / 2, h * (p.gaya === 'petunjuk' ? 0.8 : 0.87), h * (p.gaya === 'petunjuk' ? 0.16 : 0.12), w * 0.8, 700); }
}
const SUDAH = new Map<string, THREE.Texture>();
/** Tulisan yang sama memakai tekstur yang sama. */
export function tulisan(p: Tulisan, w: number, h: number): THREE.Texture {
  const k = JSON.stringify([p, w, h]), ada = SUDAH.get(k); if (ada) return ada;
  const t = kanvas(w, h, 1, (c) => { isi(c, p.dasar, 0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; (p.tegak ? tulisTegak : tulisDatar)(c, p, w, h); }, false);
  SUDAH.set(k, t); return t;
}

/** Kotak lampu berbingkai: badan gelap, bibir logam di muka, dan muka tulisan sedikit masuk. Pusat di titik asal, muka ke +z. */
export function kotakLampu(t: Tukang, w: number, h: number, d: number, muka: Mat, dua = true, bingkai: Mat = polos('#4a4850'), belakang = muka): void {
  t.balok(w - 0.03, h - 0.03, d, HITAM, 0, -h / 2 + 0.015, 0);
  for (const s of dua ? [1, -1] : [1]) {
    t.bidang(w - 0.07, h - 0.07, s > 0 ? muka : belakang, [0, 0, s * (d / 2 + 0.004)], [0, s < 0 ? Math.PI : 0, 0]);
    const z = s * (d / 2 + 0.008); for (const k of [1, -1]) { t.balok(0.045, h, 0.05, bingkai, k * (w / 2 - 0.022), -h / 2, z); t.balok(w, 0.045, 0.05, bingkai, 0, k * (h / 2 - 0.022) - 0.022, z); }
  }
}
/** Papan tegak menjorok dari dinding, dengan dua lengan besi. `lengan` = arah dinding. */
export function papanTegak(t: Tukang, p: Tulisan, w: number, h: number, x: number, y: number, z: number, lengan: -1 | 0 | 1): void {
  t.rakit(x, y + h / 2, z, 0, () => {
    kotakLampu(t, w, h, 0.2, nyala(tulisan({ ...p, tegak: true }, 192, Math.round((192 * h) / w / 32) * 32), 0.8));
    if (lengan) for (const s of [-0.32, 0.32]) { t.balok(0.45, 0.06, 0.06, KREM, lengan * (w / 2 + 0.2), s * h, 0); t.balok(0.05, 0.3, 0.2, KREM, lengan * (w / 2 + 0.4), s * h - 0.12, 0); }
  });
}

const NAMA_STASIUN = new Map<boolean, THREE.Texture>();
/** Papan nama stasiun: kanji besar, bacaan, lencana jalur, dan dua arah di pita bawah. `balik` = muka belakang, arahnya bertukar. */
export function papanNamaStasiun(balik = false): THREE.Texture {
  const ada = NAMA_STASIUN.get(balik); if (ada) return ada;
  const t = kanvas(1024, 320, 1, (c) => {
    isi(c, '#f0ece4', 0, 0, 1024, 320); isi(c, '#c8322b', 0, 232, 1024, 88); isi(c, '#262a36', 0, 224, 1024, 8);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#262a36'; c.font = `700 30px ${TEXT}`; c.letterSpacing = '14px'; c.fillText('ごうとくじ', 519, 34); c.letterSpacing = '18px'; c.font = `900 108px ${TEXT}`; c.fillText('豪徳寺', 521, 108); c.letterSpacing = '6px'; c.font = `700 34px ${TEXT}`; c.fillText('GOTOKUJI', 515, 194); c.letterSpacing = '0px';
    c.fillStyle = '#f5f2ec'; c.strokeStyle = '#c8322b'; c.lineWidth = 15; c.beginPath(); c.arc(170, 112, 62, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#262a36'; c.font = `900 78px ${TEXT}`; c.fillText('V', 170, 118);
    c.fillStyle = '#f5f2ec'; c.font = `800 42px ${TEXT}`; c.textAlign = 'left'; c.fillText(balik ? '← 成城  Seijo' : '← 新宿  Shinjuku', 44, 278); c.textAlign = 'right'; c.fillText(balik ? '新宿  Shinjuku →' : '成城  Seijo →', 980, 278);
  }, false);
  NAMA_STASIUN.set(balik, t); return t;
}

const JUDUL = [['終電', '今夜も走る'], ['激辛麺', '一口で目が覚める'], ['夜の音楽会', '開演十八時'], ['求人', '夜勤できる方'], ['月光珈琲', '一杯三百円'], ['消えた傘', '近日公開'], ['古本市', '土日のみ'], ['落とし物', '駅員室まで']] as const;
const RONA = [['#c9382e', '#221b20', '#f0e6d2'], ['#dcb23c', '#26202a', '#b8332a'], ['#2f4775', '#e6dcc9', '#c9402f'], ['#e6dcc9', '#b8332a', '#26202a'], ['#2f6e67', '#dcb23c', '#f0e6d2']] as const;
const POSTER = new Map<number, THREE.Texture>();
/** Poster: bidang tajam, matahari bergaris, raster titik, dan judul besar. */
export function poster(i: number): THREE.Texture {
  const ada = POSTER.get(i % 8); if (ada) return ada;
  const t = kanvas(384, 544, 100 + (i % 8), (c, r) => {
    const [a, b, s] = RONA[(i % 8) % 5]!, k = 280 + r() * 60, sx = 120 + r() * 150;
    isi(c, a, 0, 0, 384, 544); c.fillStyle = s; c.beginPath(); c.arc(sx, 170, 84, 0, 7); c.fill(); for (let n = 0; n < 5; n++) isi(c, a, 0, 180 + n * 15, 384, 3 + n * 1.6);
    jalur(c, b, 0, [[0, k + 60], [384, k - 60], [384, 544], [0, 544]], true); jalur(c, s, 5, [[0, k + 46], [384, k - 74]]);
    c.fillStyle = 'rgba(255,255,255,.13)'; for (let y = 0; y < 9; y++) for (let x = 0; x < 40; x++) { c.beginPath(); c.arc(x * 11 + (y % 2) * 5, 540 - y * 9, 3.6 - y * 0.38, 0, 7); c.fill(); }
    const [judul, sub] = JUDUL[i % 8]!; c.save(); c.translate(192, 392); c.rotate(-0.06); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = '#17131a'; c.fillStyle = '#f5f2ec';
    let size = 132; c.font = `900 ${size}px ${TEXT}`; size *= Math.min(1, 336 / c.measureText(judul).width); c.font = `900 ${size}px ${TEXT}`; c.lineWidth = 16; c.strokeText(judul, 0, 0); c.fillText(judul, 0, 0);
    c.font = `900 28px ${TEXT}`; c.lineWidth = 9; c.strokeText(sub, 0, size * 0.62 + 12); c.fillText(sub, 0, size * 0.62 + 12); c.restore();
    c.strokeStyle = '#f0ebe0'; c.lineWidth = 12; c.strokeRect(6, 6, 372, 532);
  }, false);
  POSTER.set(i % 8, t); return t;
}
