import * as THREE from 'three';
import { mulberry32 } from '../../../src/tokyo/core/rng.ts';

/** Permukaan dilukis datar dan grafis: bidang warna, garis tegas, sedikit gompal. Banyak yang netral supaya satu tekstur bisa diwarnai lewat `warna`. */
export type Ctx = CanvasRenderingContext2D;
export type Rng = () => number;

export function kanvas(w: number, h: number, seed: number, lukis: (c: Ctx, r: Rng) => void, ulang = true): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  lukis(el.getContext('2d')!, mulberry32(seed));
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  if (ulang) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const isi = (c: Ctx, warna: string, x: number, y: number, w: number, h: number): void => { c.fillStyle = warna; c.fillRect(x, y, w, h); };
export function jalur(c: Ctx, warna: string, tebal: number, titik: readonly (readonly [number, number])[], isian = false): void {
  c.beginPath(); titik.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (isian) { c.closePath(); c.fillStyle = warna; c.fill(); return; }
  c.strokeStyle = warna; c.lineWidth = tebal; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}
export const ambil = <A>(r: Rng, l: readonly A[]): A => l[Math.floor(r() * l.length)]!;

/** Satu balok pasangan: warna rata, garis terang di sisi atas-kiri, garis teduh di bawah, kadang gompal di sudut. */
function ubin(c: Ctx, r: Rng, x: number, y: number, w: number, h: number, o: { warna: string; nat: string; sela: number; gompal: number; terang?: string; gelap?: string }): void {
  const s = o.sela, [a, b, p, q] = [x + s, y + s, w - s * 2, h - s * 2];
  isi(c, o.warna, a, b, p, q);
  isi(c, o.terang ?? 'rgba(255,248,236,.2)', a, b, p, 3); isi(c, o.terang ?? 'rgba(255,248,236,.2)', a, b, 3, q);
  isi(c, o.gelap ?? 'rgba(40,24,30,.16)', a, b + q - 4, p, 4); isi(c, o.gelap ?? 'rgba(40,24,30,.16)', a + p - 4, b, 4, q);
  if (r() > o.gompal) return;
  const g = Math.min(p, q, 72) * (0.2 + r() * 0.2), kiri = r() < 0.5, bawah = r() < 0.5, ux = kiri ? a : a + p, uy = bawah ? b + q : b, dx = kiri ? 1 : -1, dy = bawah ? -1 : 1;
  jalur(c, o.nat, 0, [[ux, uy], [ux + dx * g * 1.6, uy], [ux + dx * g * 0.9, uy + dy * g * 0.45], [ux + dx * g * 0.35, uy + dy * g]], true);
  jalur(c, 'rgba(255,248,236,.34)', 2, [[ux + dx * g * 1.6, uy], [ux + dx * g * 0.9, uy + dy * g * 0.45], [ux + dx * g * 0.35, uy + dy * g]]);
}
/** Retak: garis patah yang bercabang sekali. */
function retak(c: Ctx, r: Rng, x: number, y: number, len: number, warna: string): void {
  let a = r() * 6.3; const titik: [number, number][] = [[x, y]];
  for (let i = 0; i < 6; i++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * len; y += Math.sin(a) * len; titik.push([x, y]); }
  jalur(c, warna, 2.5, titik); const [u, v] = titik[3]!; jalur(c, warna, 1.8, [[u, v], [u + Math.cos(a + 1.2) * len, v + Math.sin(a + 1.2) * len]]);
}

/** Bata sirip ikan, 2 x 2 m. Beda warna antar-bata sengaja kecil: lantai tidak boleh ramai. */
export const bata = () => kanvas(1024, 1024, 7, (c, r) => {
  const nat = '#6b5f5d', nada = ['#957d77', '#9a817a', '#917973', '#9d857e', '#967f7a'], L = 128, W = 64;
  isi(c, nat, 0, 0, 1024, 1024);
  const pilihan = new Map<string, number>();
  for (let j = -2; j < 18; j++) for (let i = -2; i < 18; i++) {
    if ((((i + j) % 2) + 2) % 2) continue;
    const tidur = (((i + j) % 4) + 4) % 4 < 2, k = `${(i + 16) % 16},${(j + 16) % 16}`, n = pilihan.get(k) ?? r();
    pilihan.set(k, n);
    ubin(c, () => (n * 7.31) % 1, i * W, j * W, tidur ? L : W, tidur ? W : L, { warna: nada[Math.floor(n * nada.length)]!, nat, sela: 2.5, gompal: 0.09, terang: 'rgba(255,225,205,.16)', gelap: 'rgba(60,30,30,.12)' });
  }
});
/** Batu trotoar persegi, 2 x 2 m, dengan lajur sempit di antaranya. */
export const batuTepi = () => kanvas(1024, 1024, 8, (c, r) => {
  const nat = '#8b8279', nada = ['#aaa196', '#afa69b', '#a59c92', '#aca499'];
  isi(c, nat, 0, 0, 1024, 1024);
  for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) { const x = i * 256 + (j % 2) * 128; ubin(c, r, x, j * 256, 256, 192, { warna: ambil(r, nada), nat, sela: 3, gompal: 0.1 }); for (let k = 0; k < 4; k++) ubin(c, r, x + k * 64, j * 256 + 192, 64, 64, { warna: ambil(r, ['#9a9187', '#a1988d', '#958c84']), nat, sela: 3, gompal: 0.04 }); }
});
/** Lantai peron: ubin beton 0,75 m, 3 x 3 m. */
export const ubinPeron = () => kanvas(1024, 1024, 11, (c, r) => {
  const nat = '#77726f', nada = ['#9d9791', '#a19b95', '#99938e', '#a09a93'];
  isi(c, nat, 0, 0, 1024, 1024);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const [x, y] = [i * 256, j * 256]; ubin(c, r, x, y, 256, 256, { warna: ambil(r, nada), nat: '#87827e', sela: 2.5, gompal: 0.05 });
    if ((i + j * 3) % 5 === 0) { c.strokeStyle = 'rgba(80,66,62,.28)'; c.lineWidth = 2; c.strokeRect(x + 14, y + 14, 228, 228); }
    if (r() < 0.12) retak(c, r, x + 90 + r() * 60, y + 90 + r() * 60, 18, 'rgba(88,72,68,.75)');
  }
});
/** Ubin dinding stasiun, 2 x 2 m: bata panjang dengan lis lebih gelap tiap satu meter. */
export const ubinDinding = () => kanvas(1024, 1024, 41, (c, r) => {
  const nat = '#8d857a'; isi(c, nat, 0, 0, 1024, 1024);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) ubin(c, r, i * 128 + (j % 2) * 64, j * 64, 128, 64, { warna: j % 8 === 3 ? '#8a9a8c' : ambil(r, ['#c5bdb0', '#cbc3b6', '#bfb7aa', '#c8bfb3']), nat, sela: 2.5, gompal: 0.05, terang: 'rgba(255,255,250,.45)' });
});
/** Plester netral, 4 x 4 m: panel bersekat, lubang cetakan, dan retak seperlunya. */
export const panel = () => kanvas(512, 512, 42, (c, r) => {
  c.scale(0.5, 0.5);
  isi(c, '#e6e3de', 0, 0, 1024, 1024);
  for (const [x, y] of [[0, 0], [512, 512]] as const) isi(c, '#dedad5', x, y, 512, 512);
  for (const y of [0, 512]) { isi(c, '#8f8a86', 0, y, 1024, 6); isi(c, '#fbf9f5', 0, y + 6, 1024, 4); }
  for (const x of [0, 512]) { isi(c, '#a39e9a', x, 0, 5, 1024); isi(c, '#f6f3ef', x + 5, 0, 3, 1024); }
  for (const x of [80, 432, 592, 944]) for (const y of [86, 426, 598, 938]) { c.fillStyle = '#a8a39e'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); jalur(c, '#f8f6f2', 3, [[x - 7, y + 9], [x + 4, y + 11]]); }
  for (let i = 0; i < 4; i++) retak(c, r, r() * 1024, r() * 1024, 34, '#a19b96');
  for (let i = 0; i < 9; i++) { const x = r() * 1000, y = r() * 1000, l = 24 + r() * 60; jalur(c, '#c9c4bf', 5, [[x, y], [x + l, y]]); jalur(c, '#c9c4bf', 4, [[x + 12, y + 14], [x + l * 0.7, y + 14]]); }
});
/** Papan kayu netral, 2 x 2 m, serat memanjang ke atas. */
export const kayu = () => kanvas(1024, 1024, 43, (c, r) => {
  for (let i = 0; i < 8; i++) {
    const x = i * 128; isi(c, ambil(r, ['#efe5da', '#e6dace', '#f3eae0', '#e2d5c8']), x, 0, 128, 1024);
    for (let k = 0; k < 5; k++) { const u = x + 18 + k * 21 + r() * 8, b = (r() - 0.5) * 16, y0 = r() * 500, y1 = y0 + 260 + r() * 500; c.beginPath(); c.moveTo(u, y0); c.bezierCurveTo(u + b, y0 + 160, u - b, y1 - 160, u, y1); c.strokeStyle = 'rgba(120,84,62,.5)'; c.lineWidth = 2 + r() * 2.5; c.lineCap = 'round'; c.stroke(); }
    if (r() < 0.6) { const u = x + 42 + r() * 40, v = 80 + r() * 860; for (const [s, w] of [[26, 'rgba(120,84,62,.55)'], [15, 'rgba(110,72,52,.75)']] as const) { c.strokeStyle = w; c.lineWidth = 3; c.beginPath(); c.ellipse(u, v, s * 0.55, s, 0, 0, 7); c.stroke(); } }
    isi(c, '#5d4236', x, 0, 6, 1024); isi(c, 'rgba(255,255,255,.55)', x + 6, 0, 3, 1024);
    const s = r() * 1024; isi(c, '#6d5144', x, s, 128, 5); for (const u of [26, 100]) { c.fillStyle = '#59443b'; c.beginPath(); c.arc(x + u, s + 24, 5, 0, 7); c.arc(x + u, s - 18, 5, 0, 7); c.fill(); }
  }
});
/** Kerikil rel: batu bersegi tiga nada, 2 x 2 m. */
export const kerikil = () => kanvas(512, 512, 31, (c, r) => {
  isi(c, '#544d4c', 0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512, y = r() * 512, s = 7 + r() * 8, a = r() * 6.3, p = [0, 1, 2, 3, 4].map((k) => [x + Math.cos(a + k * 1.256) * s * (0.75 + ((i * k) % 3) * 0.12), y + Math.sin(a + k * 1.256) * s * 0.8] as const);
    jalur(c, ambil(r, ['#7a716d', '#857b76', '#6d6562', '#8e847f']), 0, p, true); jalur(c, 'rgba(48,42,44,.7)', 1.6, [p[0]!, p[1]!, p[2]!]);
  }
});
/** Aspal: rata dengan tambalan dan garis sambung, 4 x 4 m. */
export const aspal = () => kanvas(512, 512, 32, (c, r) => {
  isi(c, '#86838a', 0, 0, 512, 512); isi(c, '#7d7a81', 60, 90, 190, 150); c.strokeStyle = '#5f5b63'; c.lineWidth = 3; c.strokeRect(60, 90, 190, 150); isi(c, '#6a666d', 0, 380, 512, 4);
  for (let i = 0; i < 3; i++) retak(c, r, r() * 512, r() * 512, 26, '#5f5b63');
});
/** Muka ubin kecil untuk gedung, 2 x 2 m, netral. */
export const ubinKecil = () => kanvas(512, 512, 44, (c, r) => {
  isi(c, '#b1aba6', 0, 0, 512, 512);
  for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) isi(c, ambil(r, ['#e8e4df', '#e3deda', '#ece8e4', '#dcd7d2']), i * 64 + (j % 2) * 32 + 1.5, j * 32 + 1.5, 61, 29);
});

/** Kaca jendela: 4 x 2 kotak. Pantulan langit bergaris miring, tirai, kerai, dan ruang yang menyala. */
export const KACA = [4, 2] as const;
export const kaca = () => kanvas(1024, 512, 51, (c, r) => {
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 256, nyala = i === 3 || i === 6;
    c.save(); c.beginPath(); c.rect(x, y, 256, 256); c.clip();
    isi(c, nyala ? '#c9a878' : '#48586b', x, y, 256, 256);
    if (nyala) { isi(c, '#e0c391', x, y, 256, 110); isi(c, '#8d6b4c', x, y + 196, 256, 60); for (const k of [20, 96, 190]) isi(c, '#7c5b42', x + k, y + 120 + (k % 7) * 6, 46, 90); c.fillStyle = '#fbeac4'; c.beginPath(); c.arc(x + 128, y + 44, 26, 0, 7); c.fill(); isi(c, '#5b4433', x + 126, y, 4, 22); }
    else { jalur(c, '#8198ad', 0, [[x, y], [x + 256, y], [x + 256, y + 60], [x, y + 170]], true); jalur(c, '#aebfcb', 0, [[x, y], [x + 120, y], [x, y + 70]], true); isi(c, '#36424f', x, y + 214, 256, 42); }
    if (i === 1 || i === 6 || i === 4) for (const [a, b] of i === 4 ? [[0, 256]] : [[0, 84], [190, 66]]) for (let k = 0; k < b! / 16; k++) { isi(c, k % 2 ? '#c5bcae' : '#d8d0c3', x + a! + k * 16, y, 16, 256); isi(c, '#a2998d', x + a! + k * 16, y, 2.5, 256); }
    if (i === 2) for (let k = 0; k < 11; k++) { isi(c, '#ccc6ba', x, y + k * 16, 256, 12); isi(c, '#8e8a84', x, y + k * 16 + 12, 256, 3); }
    if (i === 5) { isi(c, '#5d4a3e', x + 30, y + 206, 200, 50); for (let k = 0; k < 6; k++) jalur(c, ambil(r, ['#4c7a56', '#5d8d62']), 11, [[x + 60 + k * 28, y + 208], [x + 40 + k * 34, y + 140 + r() * 30]]); }
    if (!nyala) for (const [a, b] of [[60, 34], [112, 12]] as const) jalur(c, 'rgba(225,238,246,.34)', 0, [[x + a + 90, y], [x + a + 90 + b, y], [x + a + b - 60, y + 256], [x + a - 60, y + 256]], true);
    c.restore();
  }
}, false);

/** Gedung jauh, 8 x 12 m: jendela berbingkai, ambang, balkon, AC, dan pipa digambar rapi. */
export const gedungJauh = (mode: number) => kanvas(512, 768, 200 + mode, (c, r) => {
  isi(c, '#dedad6', 0, 0, 512, 768);
  for (let j = 0; j < 4; j++) {
    const y = j * 192; isi(c, '#c3beba', 0, y + 178, 512, 14); isi(c, '#f2efeb', 0, y + 174, 512, 4); isi(c, '#9c9794', 0, y, 512, 4);
    for (let i = 0; i < 4; i++) {
      const lebar = mode === 1 ? 104 : 84, x = i * 128 + (128 - lebar) / 2, w = lebar, h = mode === 2 ? 112 : 96, v = y + 40, nyala = r() < 0.2;
      isi(c, '#8d8884', x - 6, v - 6, w + 12, h + 12); isi(c, nyala ? '#d3b584' : '#526274', x, v, w, h); if (!nyala) jalur(c, '#7f94a7', 0, [[x, v], [x + w, v], [x, v + h * 0.75]], true);
      if (r() < 0.45) { const t = w * (0.3 + r() * 0.3); isi(c, '#cfc7ba', x, v, t, h); for (let k = 8; k < t; k += 10) isi(c, '#b3ab9e', x + k, v, 2, h); }
      isi(c, '#4a4a50', x + w / 2 - 2, v, 4, h); isi(c, '#4a4a50', x, v, w, 3); isi(c, '#f7f4f0', x - 9, v + h + 5, w + 18, 6); isi(c, '#9a9591', x - 9, v + h + 11, w + 18, 5);
      if (mode === 0) { isi(c, '#b9b4b0', x - 14, v + 58, w + 28, 5); for (let k = 0; k <= 10; k++) isi(c, '#b9b4b0', x - 14 + k * ((w + 25) / 10), v + 58, 3, 52); }
      if (r() < 0.35) { isi(c, '#efece6', x + w - 36, y + 150, 40, 27); c.strokeStyle = '#8c8884'; c.lineWidth = 2; c.beginPath(); c.arc(x + w - 22, y + 163, 9, 0, 7); c.stroke(); }
    }
  }
  for (const x of [4, 262]) { isi(c, '#a39e9a', x, 0, 7, 768); isi(c, '#efece8', x, 0, 2, 768); for (let y = 40; y < 768; y += 128) isi(c, '#8b8682', x - 2, y, 11, 6); }
});

/** Tutup lubang orang: cincin dan kotak timbul. */
export const tutupLubang = () => kanvas(256, 256, 61, (c) => {
  isi(c, '#5f5a5a', 0, 0, 256, 256); c.strokeStyle = '#8a8482'; c.lineWidth = 9; for (const s of [118, 96, 34]) { c.beginPath(); c.arc(128, 128, s, 0, 7); c.stroke(); }
  for (let k = 0; k < 12; k++) for (const s of [48, 66, 84]) { c.save(); c.translate(128, 128); c.rotate((k / 12) * Math.PI * 2 + (s === 66 ? 0.26 : 0)); isi(c, '#8a8482', s - 6, -s * 0.13, 12, s * 0.26); isi(c, '#aaa4a0', s - 6, -s * 0.13, 12, 3); c.restore(); }
}, false);
/** Bayangan sentuh dua tingkat, tepinya tegas seperti dilukis. */
export const sentuh = () => kanvas(128, 128, 1, (c) => { for (const [s, a] of [[62, 0.32], [48, 0.45]] as const) { c.fillStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.arc(64, 64, s, 0, 7); c.fill(); } }, false);
