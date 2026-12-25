import { mulberry32, type Rng } from '../../core/rng.ts';
import { fill, text, type AtlasOrder, type Ctx } from './atlas.ts';

export type Goods = 'rak' | 'roti' | 'ramen' | 'bunga' | 'buku' | 'kopi';
export interface Shop { readonly jp: string; readonly latin: string; readonly color: string; readonly ink: string; readonly light: string; readonly goods: Goods; readonly noren: boolean }
/** Semua nama toko rekaan. */
export const SHOPS: readonly Shop[] = [
  { jp: 'ヒカリ商店', latin: 'HIKARI MART', color: '#14806a', ink: '#ffffff', light: '#e8f6ff', goods: 'rak', noren: false },
  { jp: 'こむぎ日和', latin: 'Komugi Biyori · Roti', color: '#8a4b22', ink: '#ffe9c2', light: '#ffd9a0', goods: 'roti', noren: false },
  { jp: '麺処 夜汽笛', latin: 'Yogiteki Ramen', color: '#9c1f1c', ink: '#fff0d6', light: '#ffc887', goods: 'ramen', noren: true },
  { jp: '花うさぎ', latin: 'Hana Usagi · Bunga', color: '#d56a8d', ink: '#ffffff', light: '#ffeef2', goods: 'bunga', noren: false },
  { jp: '本の灯', latin: 'Hon no Akari · Buku', color: '#27365f', ink: '#ffe3a1', light: '#ffe6bd', goods: 'buku', noren: false },
  { jp: '珈琲こもれび', latin: 'Komorebi Coffee', color: '#33463a', ink: '#f4e7c8', light: '#ffd8a4', goods: 'kopi', noren: false },
  { jp: 'おむすび まる福', latin: 'Marufuku Onigiri', color: '#1f3f78', ink: '#ffffff', light: '#ffe7c4', goods: 'rak', noren: true },
  { jp: 'くすり みどり堂', latin: 'Midori-do · Obat', color: '#c8a800', ink: '#1d1a10', light: '#f1faff', goods: 'rak', noren: false },
];
const BRIGHT = ['#e2553f', '#f2b134', '#3f9b62', '#3b7fc4', '#f0ede2', '#c95d9a', '#6d58b0', '#ee8a3c', '#57b7b2'] as const;
const any = (r: Rng, l: readonly string[]): string => l[Math.floor(r() * l.length)]!;

function shelves(c: Ctx, w: number, h: number, r: Rng, rows: number, item: (x: number, y: number, s: number) => number): void {
  const rh = h / rows;
  for (let j = 0; j < rows; j++) {
    const base = (j + 1) * rh - 6;
    fill(c, 'rgba(0,0,0,.16)', 0, j * rh, w, 9);
    for (let x = 4; x < w - 10;) x += item(x, base, rh * (0.55 + r() * 0.2)) + 2;
    fill(c, '#8b7a66', 0, base, w, 6); fill(c, '#fff6dd', 0, base, w, 2);
  }
}

const GOODS: Readonly<Record<Goods, (c: Ctx, w: number, h: number, r: Rng) => void>> = {
  rak: (c, w, h, r) => shelves(c, w, h, r, 5, (x, y, s) => {
    const iw = 9 + r() * 9, n = 1 + Math.floor(r() * 3), color = any(r, BRIGHT);
    for (let i = 0; i < n; i++) { fill(c, color, x + i * (iw + 1), y - s, iw, s, 2); fill(c, 'rgba(255,255,255,.75)', x + i * (iw + 1) + 2, y - s * 0.65, iw - 4, s * 0.25); }
    return n * (iw + 1);
  }),
  roti: (c, w, h, r) => shelves(c, w, h, r, 4, (x, y, s) => {
    fill(c, '#7b4d26', x, y - 10, 40, 10, 3);
    for (let i = 0; i < 5; i++) { c.fillStyle = any(r, ['#d9954a', '#c47a35', '#e8b468', '#b5662a']); c.beginPath(); c.ellipse(x + 6 + i * 7, y - 11 - r() * s * 0.2, 7, 7 + r() * 3, r() * 2, 0, 7); c.fill(); }
    return 44;
  }),
  ramen: (c, w, h, r) => {
    fill(c, '#4b2a1a', 0, 0, w, h);
    for (let i = 0; i < 13; i++) { fill(c, '#f2dfb5', 8 + i * 24, 12, 18, 74, 1); for (let k = 0; k < 4; k++) fill(c, '#5c1d14', 12 + i * 24, 20 + k * 15, 10, 3 + r() * 6); }
    fill(c, '#2c1810', 0, 98, w, 8); fill(c, '#c8ccd2', 0, 106, w, 34); fill(c, '#7d828c', 0, 134, w, 6);
    for (let i = 0; i < 7; i++) { fill(c, any(r, ['#f3efe4', '#c23a2c', '#2f4f8f']), 14 + i * 44, 118, 30, 16, 6); fill(c, '#fff8e6', 17 + i * 44, 116, 24, 5, 3); }
    c.fillStyle = 'rgba(255,240,210,.25)'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(40 + i * 60, 96 - r() * 20, 18, 0, 7); c.fill(); }
  },
  bunga: (c, w, h, r) => {
    fill(c, '#e4efe2', 0, 0, w, h);
    for (let j = 0; j < 3; j++) for (let x = 14; x < w; x += 32) {
      const y = h * (0.36 + j * 0.3), color = any(r, ['#ef5d86', '#ffd24a', '#ffffff', '#b069d8', '#ff8d5c', '#f3a7c4']);
      fill(c, '#9aa6b0', x - 9, y, 18, 22, 2);
      for (let i = 0; i < 9; i++) { c.fillStyle = '#3f8a4a'; c.beginPath(); c.arc(x - 12 + r() * 24, y - 4 - r() * 14, 5, 0, 7); c.fill(); }
      for (let i = 0; i < 8; i++) { c.fillStyle = color; c.beginPath(); c.arc(x - 13 + r() * 26, y - 10 - r() * 22, 4.6, 0, 7); c.fill(); }
    }
  },
  buku: (c, w, h, r) => shelves(c, w, h, r, 5, (x, y, s) => { const iw = 5 + r() * 6; fill(c, any(r, [...BRIGHT, '#2d3550', '#7a2f2c', '#d8c9a4']), x, y - s, iw, s); fill(c, 'rgba(255,255,255,.55)', x + 1.5, y - s * 0.8, iw - 3, 3); return iw - 1; }),
  kopi: (c, w, h, r) => {
    fill(c, '#3a2a20', 0, 0, w, h); fill(c, '#18201c', 14, 12, w - 28, 62, 4);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) fill(c, k ? '#d9d3bd' : '#f0b45a', 28 + i * 96, 21 + k * 13, 44 + r() * 26, 4);
    fill(c, '#7d5334', 0, 96, w, 6);
    for (let x = 8; x < w - 12; x += 22) fill(c, any(r, ['#d8b27a', '#f4ecd8', '#8c3f2a', '#4d6a58']), x, 76 + r() * 4, 14, 20, 3);
    fill(c, '#aab0b8', 30, 112, 82, 50, 5); fill(c, '#20242c', 42, 126, 58, 12); fill(c, '#e8e4d8', 150, 122, 24, 40, 4); fill(c, '#7d5334', 0, 162, w, 14);
  },
};

function drawFront(c: Ctx, w: number, h: number, s: Shop): void {
  fill(c, s.color, 0, 0, w, h); fill(c, 'rgba(255,255,255,.18)', 0, 0, w, 4); fill(c, s.ink, 0, h - 7, w, 3);
  text(c, s.jp, 16, h * 0.46, h * 0.56, s.ink, { max: w * 0.53, weight: 800 });
  text(c, s.latin, w - 14, h * 0.48, h * 0.32, s.ink, { align: 'right', max: w * 0.4 });
}

function drawVending(c: Ctx, w: number, h: number, i: number): void {
  const body = ['#d8342c', '#2a6fc9', '#f2f2ee'][i]!, r = mulberry32(900 + i);
  fill(c, body, 0, 0, w, h); fill(c, '#f6fbff', 9, 12, w - 18, h * 0.58, 4);
  for (let j = 0; j < 4; j++) {
    const y = 22 + j * h * 0.143;
    for (let k = 0; k < 8; k++) { const x = 14 + k * ((w - 28) / 8); fill(c, any(r, BRIGHT), x, y, 12, 24, 4); fill(c, 'rgba(255,255,255,.7)', x + 2, y + 9, 8, 5); fill(c, '#17d07c', x + 1, y + 29, 10, 4); }
    fill(c, '#b9c4cf', 9, y + 26, w - 18, 2);
  }
  text(c, ['ゆきどけ', 'しずく', 'ほっと茶屋'][i]!, w / 2, h * 0.69, 24, i === 2 ? '#1c3a2c' : '#fff', { align: 'center', max: w - 24, weight: 800 });
  fill(c, '#0c1018', w - 50, h * 0.75, 38, 22, 3); text(c, '¥130', w - 31, h * 0.75 + 12, 13, '#5dffb0', { align: 'center' });
  fill(c, '#161b26', 14, h * 0.85, w - 28, h * 0.1, 5);
}

const ADS = [
  ['夏の夜、', '海へ。', 'Liburan ke pantai', '#1f5f9e', '#ffd36b'], ['月見そば', '新登場', 'Soba telur baru', '#3a2350', '#ffcf5a'], ['眠れる枕', 'ふわり', 'Bantal Fuwari', '#cfe3ef', '#2b4a78'], ['星空展', '開催中', 'Pameran bintang', '#0d1638', '#c5d3ff'],
  ['学ぼう', '英会話', 'Kursus bahasa', '#f1c232', '#1c2a52'], ['温泉行き', '週末便', 'Onsen akhir pekan', '#c2502f', '#fff1d8'], ['緑の街', '新生活', 'Kota hijau', '#3e8c5a', '#fffbe0'], ['きらり歯科', '駅前', 'Klinik gigi Kirari', '#eef6f8', '#e05d7e'],
] as const;
export const AD_COUNT = ADS.length;
function drawAd(c: Ctx, w: number, h: number, i: number): void {
  const [a, b, sub, bg, fg] = ADS[i]!, r = mulberry32(77 + i * 13);
  fill(c, bg, 0, 0, w, h);
  c.globalAlpha = 0.4; for (let k = 0; k < 9; k++) { c.fillStyle = fg; c.beginPath(); c.arc(r() * w, h * (0.45 + r() * 0.5), 6 + r() * 26, 0, 7); c.fill(); }
  c.globalAlpha = 1; c.fillStyle = fg; c.beginPath(); c.arc(w * 0.68, h * 0.63, w * 0.22, 0, 7); c.fill();
  fill(c, bg, w * 0.58, h * 0.57, w * 0.2, 5); fill(c, bg, w * 0.58, h * 0.65, w * 0.14, 5);
  text(c, a, 12, h * 0.14, 34, fg, { max: w - 20, weight: 800 }); text(c, b, 12, h * 0.31, 34, fg, { max: w - 20, weight: 800 });
  fill(c, fg, 0, h * 0.87, w, h * 0.13); text(c, sub, w / 2, h * 0.937, 17, bg, { align: 'center', max: w - 10 });
}

function drawTicket(c: Ctx, w: number, h: number): void {
  fill(c, '#d4d8de', 0, 0, w, h); fill(c, '#0f6b52', 0, 0, w, 30); text(c, 'きっぷ TIKET', w / 2, 16, 20, '#fff', { align: 'center', max: w - 8 });
  fill(c, '#0c2440', 14, 42, w - 28, 88, 4);
  for (let i = 0; i < 9; i++) { fill(c, i === 4 ? '#ffb03a' : '#57b7f0', 21 + (i % 3) * 40, 50 + Math.floor(i / 3) * 26, 34, 19, 3); text(c, `${150 + i * 30}`, 38 + (i % 3) * 40, 60 + Math.floor(i / 3) * 26, 12, '#08203a', { align: 'center' }); }
  fill(c, '#1b2230', 18, 146, 50, 12, 3); fill(c, '#2bd48a', 86, 142, 48, 22, 4); fill(c, '#1b2230', 40, 184, 80, 26, 5);
}
function drawLocker(c: Ctx, w: number, h: number): void {
  fill(c, '#5b6478', 0, 0, w, h);
  const cols = 4, rows = [3, 3, 3, 2, 2];
  let y = 4;
  for (const u of rows) { const bh = (h - 8) * (u / 13); for (let i = 0; i < cols; i++) { const x = 4 + i * ((w - 8) / cols), bw = (w - 8) / cols - 4; fill(c, '#e9c052', x, y, bw, bh - 4, 3); fill(c, 'rgba(255,255,255,.35)', x, y, bw, 3); fill(c, '#39414f', x + bw - 14, y + bh / 2 - 8, 9, 14, 2); fill(c, (i + u + y) % 3 < 1 ? '#ff5a4a' : '#4dffa0', x + bw - 12, y + bh / 2 - 6, 5, 4); } y += bh; }
}

export function orderShops(o: AtlasOrder): void {
  SHOPS.forEach((s, i) => {
    o.add(`toko:${i}`, 384, 72, (c, w, h) => drawFront(c, w, h, s));
    o.add(`isi:${i}`, 320, 176, (c, w, h) => { fill(c, s.light, 0, 0, w, h); GOODS[s.goods](c, w, h, mulberry32(i * 97 + 5)); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(60,30,10,.22)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  });
  for (let i = 0; i < 3; i++) o.add(`minuman:${i}`, 160, 288, (c, w, h) => drawVending(c, w, h, i));
  for (let i = 0; i < AD_COUNT; i++) o.add(`iklan:${i}`, 160, 224, (c, w, h) => drawAd(c, w, h, i));
  o.add('tiket', 160, 220, drawTicket);
  o.add('loker', 256, 256, drawLocker);
}
