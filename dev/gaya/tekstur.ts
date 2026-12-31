import * as THREE from 'three';
import { mulberry32 } from '../../src/tokyo/core/rng.ts';

/** Semua permukaan contoh dilukis di kanvas: kusam, berbintik, tidak ada warna yang rata. */
type Ctx = CanvasRenderingContext2D;
type Rng = () => number;
const TEXT = '"Yu Gothic UI", "Meiryo", "Hiragino Sans", sans-serif';

function kanvas(w: number, h: number, seed: number, lukis: (c: Ctx, r: Rng) => void, ulang = true): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  lukis(el.getContext('2d')!, mulberry32(seed));
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

/** Noda, lelehan, dan bintik: yang membuat permukaan terasa dipakai orang. */
function kusam(c: Ctx, r: Rng, kuat = 1, warna = '30,18,12'): void {
  const { width: w, height: h } = c.canvas;
  for (let i = 0; i < 26 * kuat; i++) {
    const x = r() * w, y = r() * h, s = (0.05 + r() * 0.22) * w, g = c.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, `rgba(${warna},${0.1 + r() * 0.16})`); g.addColorStop(1, `rgba(${warna},0)`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 5200 * kuat; i++) { c.fillStyle = r() < 0.6 ? `rgba(${warna},${r() * 0.28})` : `rgba(255,240,215,${r() * 0.14})`; c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5); }
}
function leleh(c: Ctx, r: Rng, n: number): void {
  const { width: w, height: h } = c.canvas;
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h * 0.5, len = h * (0.1 + r() * 0.5), g = c.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(32,18,10,${0.12 + r() * 0.25})`); g.addColorStop(1, 'rgba(32,18,10,0)');
    c.fillStyle = g; c.fillRect(x, y, 2 + r() * 12, len);
  }
}

/** Bata paving sirip ikan, 2 x 2 m. */
export const bata = (rona0: number, jenuh: number, terang0: number, seed: number) => kanvas(2048, 2048, seed, (c, r) => {
  c.fillStyle = '#423a37'; c.fillRect(0, 0, 2048, 2048);
  const L = 256, W = 128;
  for (let j = -2; j < 18; j++) for (let i = -2; i < 18; i++) {
    const tidur = (((i + j) % 4) + 4) % 4 < 2, x = i * W, y = j * W;
    if ((((i + j) % 2) + 2) % 2) continue;
    const [bw, bh] = tidur ? [L, W] : [W, L], terang = terang0 + 4 + r() * 10, rona = rona0 + r() * 14;
    c.fillStyle = hsl(rona, jenuh + r() * 16, terang); c.fillRect(x + 5, y + 5, bw - 10, bh - 10);
    c.fillStyle = hsl(28, 25, 78, 0.14); c.fillRect(x + 5, y + 5, bw - 10, 5); c.fillRect(x + 5, y + 5, 5, bh - 10);
    c.fillStyle = 'rgba(20,14,14,.24)'; c.fillRect(x + 5, y + bh - 13, bw - 10, 8); c.fillRect(x + bw - 13, y + 5, 8, bh - 10);
    for (let k = 0; k < 9; k++) { c.fillStyle = r() < 0.5 ? 'rgba(20,8,5,.2)' : 'rgba(255,200,150,.1)'; c.fillRect(x + 8 + r() * (bw - 40), y + 8 + r() * (bh - 30), 6 + r() * 28, 3 + r() * 8); }
  }
  kusam(c, r, 1.6);
  for (let i = 0; i < 24; i++) { c.fillStyle = `rgba(24,16,16,${0.4 + r() * 0.3})`; c.beginPath(); c.ellipse(r() * 2048, r() * 2048, 8 + r() * 10, 7 + r() * 8, r(), 0, 7); c.fill(); } // bekas permen karet
});

/** Lantai peron: ubin beton besar, 3 x 3 m. */
export const ubinPeron = () => kanvas(1536, 1536, 11, (c, r) => {
  c.fillStyle = '#3a312d'; c.fillRect(0, 0, 1536, 1536);
  const s = 256;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    c.fillStyle = hsl(24 + r() * 10, 13 + r() * 9, 46 + r() * 9); c.fillRect(i * s + 3, j * s + 3, s - 6, s - 6);
    c.fillStyle = 'rgba(255,240,220,.12)'; c.fillRect(i * s + 3, j * s + 3, s - 6, 4);
    if (r() < 0.16) { c.strokeStyle = 'rgba(30,18,14,.55)'; c.lineWidth = 2.5; c.beginPath(); let x = i * s + r() * s, y = j * s + 4; c.moveTo(x, y); for (let k = 0; k < 7; k++) c.lineTo(x += (r() - 0.5) * 60, y += 36); c.stroke(); }
  }
  kusam(c, r, 1.7);
});

/** Ubin dinding stasiun tua, 2 x 2 m. */
export const ubinDinding = (dasar: number, seed: number) => kanvas(1024, 1024, seed, (c, r) => {
  c.fillStyle = '#4e443b'; c.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) {
    const x = i * 128 + (j % 2) * 64, y = j * 64;
    c.fillStyle = hsl(dasar + r() * 8, 12 + r() * 9, 58 + r() * 13); c.fillRect(x + 2, y + 2, 124, 60);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + 4, y + 4, 120, 5);
    if (r() < 0.05) { c.fillStyle = 'rgba(40,26,18,.6)'; c.beginPath(); c.moveTo(x + 4, y + 60); c.lineTo(x + 40 + r() * 30, y + 60); c.lineTo(x + 4, y + 20); c.fill(); }
  }
  leleh(c, r, 26); kusam(c, r, 1.2);
});

/** Plester/beton polos dengan warna dasar, 4 x 4 m. */
export const plester = (warna: string, seed: number) => kanvas(1024, 1024, seed, (c, r) => {
  c.fillStyle = warna; c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 240; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,240,220,.05)' : 'rgba(20,10,10,.07)'; c.beginPath(); c.ellipse(r() * 1024, r() * 1024, 20 + r() * 120, 10 + r() * 50, r() * 3, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(15,10,10,.4)'; c.lineWidth = 4; for (const y of [0, 512]) { c.beginPath(); c.moveTo(0, y + 2); c.lineTo(1024, y + 2); c.stroke(); }
  leleh(c, r, 40); kusam(c, r, 1.3);
});

export const kayu = (dasar: string, seed: number) => kanvas(1024, 1024, seed, (c, r) => {
  for (let i = 0; i < 8; i++) {
    c.fillStyle = dasar; c.fillRect(i * 128, 0, 128, 1024);
    c.fillStyle = `rgba(${r() < 0.5 ? '255,190,120' : '20,8,4'},${0.05 + r() * 0.15})`; c.fillRect(i * 128, 0, 128, 1024);
    for (let k = 0; k < 26; k++) { c.strokeStyle = `rgba(30,12,5,${0.08 + r() * 0.2})`; c.lineWidth = 1 + r() * 2; const x = i * 128 + r() * 128; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + r() * 14 - 7, 340, x + r() * 14 - 7, 680, x, 1024); c.stroke(); }
    c.fillStyle = 'rgba(10,4,2,.75)'; c.fillRect(i * 128, 0, 6, 1024);
  }
  kusam(c, r, 0.8);
});

export const kerikil = () => kanvas(1024, 1024, 31, (c, r) => {
  c.fillStyle = '#2a211e'; c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 7000; i++) { c.fillStyle = hsl(18 + r() * 20, 10 + r() * 14, 20 + r() * 38); c.beginPath(); c.ellipse(r() * 1024, r() * 1024, 5 + r() * 9, 4 + r() * 6, r() * 3, 0, 7); c.fill(); }
});

export const rolling = () => kanvas(512, 512, 5, (c, r) => {
  for (let j = 0; j < 16; j++) { const g = c.createLinearGradient(0, j * 32, 0, j * 32 + 32); g.addColorStop(0, '#c9b9a8'); g.addColorStop(0.5, '#8d8078'); g.addColorStop(1, '#3f3835'); c.fillStyle = g; c.fillRect(0, j * 32, 512, 32); }
  leleh(c, r, 18); kusam(c, r, 1.4);
});

/** Muka gedung: jendela, balkon, AC, pipa. 8 x 12 m. */
export const gedung = (dinding: string, seed: number) => kanvas(1024, 1536, seed, (c, r) => {
  c.fillStyle = dinding; c.fillRect(0, 0, 1024, 1536);
  const mode = Math.floor(r() * 3);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) {
    const x = i * 256 + 34, y = j * 307 + 50, w = mode === 1 ? 210 : 176, h = 178, nyala = r() < 0.32;
    c.fillStyle = 'rgba(12,8,12,.65)'; c.fillRect(x - 9, y - 9, w + 18, h + 18);
    const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, nyala ? '#f0d9ac' : '#6b7c94'); g.addColorStop(1, nyala ? '#bd9465' : '#1c2130'); c.fillStyle = g; c.fillRect(x, y, w, h);
    if (r() < 0.4) { c.fillStyle = 'rgba(235,222,200,.75)'; c.fillRect(x, y, w * (0.3 + r() * 0.4), h); }
    c.fillStyle = 'rgba(12,8,12,.8)'; c.fillRect(x + w / 2 - 4, y, 8, h);
    c.fillStyle = 'rgba(255,235,205,.35)'; c.fillRect(x - 14, y + h + 9, w + 28, 9); c.fillStyle = 'rgba(10,6,8,.5)'; c.fillRect(x - 14, y + h + 18, w + 28, 22);
    if (r() < 0.45) { const ax = x + r() * 90, ay = y + h + 26; c.fillStyle = '#cfc6b8'; c.fillRect(ax, ay, 76, 54); c.fillStyle = '#4b4644'; c.beginPath(); c.arc(ax + 30, ay + 27, 21, 0, 7); c.fill(); c.strokeStyle = '#8c857c'; c.lineWidth = 3; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(ax + 30, ay + 27, 5 + k * 5, 0, 7); c.stroke(); } }
  }
  c.fillStyle = 'rgba(20,14,16,.75)'; for (let k = 0; k < 3; k++) c.fillRect(r() * 1000, 0, 9, 1536);
  leleh(c, r, 44); kusam(c, r, 1.3);
});

export interface Papan { readonly teks: string; readonly kecil?: string; readonly dasar: string; readonly huruf: string; readonly tegak?: boolean; readonly nyala?: boolean }
/** Papan toko. tegak = ditulis dari atas ke bawah. */
export const papan = (p: Papan, w: number, h: number, seed: number) => kanvas(w, h, seed, (c, r) => {
  c.fillStyle = p.dasar; c.fillRect(0, 0, w, h);
  c.strokeStyle = p.huruf; c.lineWidth = Math.min(w, h) * 0.03; c.strokeRect(w * 0.04, h * 0.04, w * 0.92, h * 0.92);
  c.fillStyle = p.huruf; c.textAlign = 'center'; c.textBaseline = 'middle';
  if (p.tegak) {
    const n = [...p.teks], size = Math.min(w * 0.74, (h * 0.86) / n.length);
    c.font = `900 ${size}px ${TEXT}`; n.forEach((ch, i) => c.fillText(ch, w / 2, h * 0.08 + size * (i + 0.5)));
  } else {
    let size = h * (p.kecil ? 0.5 : 0.66); c.font = `900 ${size}px ${TEXT}`;
    size *= Math.min(1, (w * 0.84) / c.measureText(p.teks).width); c.font = `900 ${size}px ${TEXT}`; c.fillText(p.teks, w / 2, h * (p.kecil ? 0.4 : 0.52));
    if (p.kecil) { c.font = `700 ${h * 0.16}px ${TEXT}`; c.fillText(p.kecil, w / 2, h * 0.79); }
  }
  kusam(c, r, p.nyala ? 0.15 : 0.7);
}, false);

const JUDUL = [['終電', '今夜も走る'], ['激辛麺', '一口で目が覚める'], ['夜の音楽会', '開演十八時'], ['求人', '夜勤できる方'], ['月光珈琲', '一杯三百円'], ['消えた傘', '近日公開'], ['古本市', '土日のみ'], ['落とし物', '駅員室まで']] as const;
/** Poster: bidang tajam, matahari bergaris, titik cetak, dan judul besar. */
export const poster = (i: number) => kanvas(512, 724, 100 + i, (c, r) => {
  const [a, b, t] = [['#e8362b', '#15100f', '#fff4df'], ['#f2c230', '#1b1412', '#c8281f'], ['#1f3b73', '#f0e4cf', '#e8362b'], ['#f0e4cf', '#c8281f', '#15100f'], ['#1c6a63', '#f2c230', '#fff4df']][i % 5]!;
  c.fillStyle = a!; c.fillRect(0, 0, 512, 724);
  c.fillStyle = b!; c.beginPath(); c.moveTo(0, 724); c.lineTo(0, 420 + r() * 100); c.lineTo(512, 250 + r() * 120); c.lineTo(512, 724); c.fill();
  c.fillStyle = t!; c.beginPath(); c.arc(150 + r() * 210, 220 + r() * 60, 92, 0, 7); c.fill(); c.fillStyle = a!; for (let k = 0; k < 5; k++) c.fillRect(0, 235 + k * 17, 512, 3 + k * 1.6);
  c.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < 724; y += 11) for (let x = (y / 11) % 2 * 5; x < 512; x += 11) { const s = Math.max(0, (y - 300) / 424) * 4.6; if (s > 0.4) { c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); } }
  const [judul, sub] = JUDUL[i % JUDUL.length]!; c.save(); c.translate(256, 540); c.rotate(-0.07 + r() * 0.05); c.textAlign = 'center'; c.textBaseline = 'middle';
  let size = 178; c.font = `900 ${size}px ${TEXT}`; size *= Math.min(1, 450 / c.measureText(judul).width); c.font = `900 ${size}px ${TEXT}`; c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = '#120c0b'; c.strokeText(judul, 0, 0); c.fillStyle = '#fff'; c.fillText(judul, 0, 0);
  c.font = `900 38px ${TEXT}`; c.lineWidth = 12; c.strokeText(sub, 0, size * 0.62 + 16); c.fillText(sub, 0, size * 0.62 + 16); c.restore();
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(0, r() * 724); c.lineTo(512, r() * 724); c.stroke(); }
  kusam(c, r, 0.35);
}, false);

/** Muka mesin minuman: botol berderet dan tombol. */
export const mesin = (warna: string, seed: number) => kanvas(512, 1024, seed, (c, r) => {
  c.fillStyle = warna; c.fillRect(0, 0, 512, 1024); c.fillStyle = '#fdf6e4'; c.fillRect(34, 60, 444, 520);
  for (let j = 0; j < 3; j++) { for (let i = 0; i < 8; i++) { const x = 46 + i * 54, y = 78 + j * 168; c.fillStyle = hsl(r() * 360, 78, 46); c.beginPath(); c.roundRect(x, y + 18, 40, 100, 9); c.fill(); c.fillRect(x + 12, y, 16, 24); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(x, y + 48, 40, 32); c.fillStyle = '#3a9bff'; c.fillRect(x + 4, y + 130, 32, 10); } c.fillStyle = '#9d9486'; c.fillRect(34, 218 + j * 168, 444, 8); }
  c.fillStyle = '#f7efe0'; c.font = `900 86px ${TEXT}`; c.textAlign = 'center'; c.fillText('つめた〜い', 256, 690, 420); c.fillStyle = '#120e0e'; c.fillRect(60, 820, 392, 110); c.fillStyle = '#2b2624'; c.fillRect(380, 610, 70, 150);
  kusam(c, r, 0.4);
}, false);

/** Rak buku atau barang yang padat. */
export const rak = (seed: number) => kanvas(1024, 1024, seed, (c, r) => {
  c.fillStyle = '#1d120d'; c.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 6; j++) { let x = 14; while (x < 1000) { const w = 12 + r() * 34, h = 96 + r() * 44; c.fillStyle = r() < 0.3 ? '#efe2c8' : hsl([4, 16, 38, 205, 350, 160][Math.floor(r() * 6)]!, 40 + r() * 22, 32 + r() * 24); c.fillRect(x, j * 170 + 152 - h, w, h); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x + w * 0.3, j * 170 + 165 - h, Math.max(2, w * 0.14), h * 0.5); x += w + 2; } c.fillStyle = '#8a552b'; c.fillRect(0, j * 170 + 152, 1024, 16); }
});

/** Pudar bulat untuk bayangan sentuh dan halo lampu. */
export const pudar = () => kanvas(128, 128, 1, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }, false);
/** Gelap di kaki dinding, tegak lurus ke atas. */
export const tepi = () => kanvas(8, 128, 1, (c) => { const g = c.createLinearGradient(0, 128, 0, 0); g.addColorStop(0, 'rgba(8,3,8,.8)'); g.addColorStop(0.35, 'rgba(8,3,8,.32)'); g.addColorStop(1, 'rgba(8,3,8,0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); }, false);
