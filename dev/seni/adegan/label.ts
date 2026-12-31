import { type Mat, type Tukang, dalam } from './alat.ts';
import { toon } from '../toon.ts';
import { type Ctx, isi, jalur, kanvas } from './lukis.ts';

/** Delapan kemasan karangan sendiri di satu atlas. `w` dan `h` = ukuran benda di rak (meter). */
interface Barang { readonly nama: string; readonly jenis: string; readonly a: string; readonly b: string; readonly c: string; readonly w: number; readonly h: number; readonly gambar: (c: Ctx) => void }
const bulat = (c: Ctx, x: number, y: number, r: number, w: string) => { c.fillStyle = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const kucing = (c: Ctx, x: number, y: number, s: number, w: string) => { jalur(c, w, 0, [[x - s, y - s * 0.2], [x - s * 0.85, y - s * 1.25], [x - s * 0.3, y - s * 0.8], [x + s * 0.3, y - s * 0.8], [x + s * 0.85, y - s * 1.25], [x + s, y - s * 0.2]], true); bulat(c, x, y, s, w); for (const k of [-1, 1]) bulat(c, x + k * s * 0.4, y - s * 0.1, s * 0.12, '#26202a'); jalur(c, '#26202a', 3, [[x - s * 0.2, y + s * 0.3], [x, y + s * 0.42], [x + s * 0.2, y + s * 0.3]]); };
export const BARANG: readonly Barang[] = [
  { nama: '夕やけ', jenis: 'ポテト', a: '#b8402f', b: '#dcb23c', c: '#f5ecd8', w: 0.15, h: 0.2, gambar: (c) => { bulat(c, 64, 78, 36, '#dcb23c'); for (const [x, y] of [[40, 92], [68, 80], [90, 96]] as const) { c.fillStyle = '#f0d58a'; c.beginPath(); c.ellipse(x, y, 21, 13, -0.4, 0, 7); c.fill(); jalur(c, '#c99a45', 2.5, [[x - 11, y + 3], [x + 11, y - 4]]); } } },
  { nama: 'ねこ飴', jenis: 'みるく', a: '#d99aa6', b: '#f5ecd8', c: '#7c3247', w: 0.1, h: 0.15, gambar: (c) => kucing(c, 64, 86, 30, '#f5ecd8') },
  { nama: 'まる焼', jenis: 'ビスケット', a: '#33507d', b: '#dcb23c', c: '#f5ecd8', w: 0.17, h: 0.11, gambar: (c) => { for (const [x, y] of [[42, 88], [84, 80]] as const) { bulat(c, x, y, 24, '#c58c4e'); bulat(c, x, y, 19, '#dba866'); for (const [u, v] of [[-7, -6], [7, -6], [-7, 7], [7, 7]] as const) bulat(c, x + u, y + v, 2.6, '#8a5a34'); } } },
  { nama: '夜食', jenis: 'カレー', a: '#2c2a36', b: '#cf6a35', c: '#f0d58a', w: 0.13, h: 0.18, gambar: (c) => { c.fillStyle = '#f5ecd8'; c.beginPath(); c.ellipse(64, 90, 44, 22, 0, 0, 7); c.fill(); c.fillStyle = '#a45a2b'; c.beginPath(); c.ellipse(76, 90, 29, 16, 0, 0, 7); c.fill(); for (const x of [66, 80, 92]) bulat(c, x, 88, 5, '#d98c3a'); } },
  { nama: 'のり巻', jenis: 'せんべい', a: '#3f6d4e', b: '#e6dcc4', c: '#26302a', w: 0.13, h: 0.17, gambar: (c) => { for (const [x, y] of [[40, 86], [72, 78], [92, 98]] as const) { isi(c, '#d9ab66', x - 15, y - 19, 30, 38); isi(c, '#26302a', x - 15, y - 9, 30, 18); } } },
  { nama: 'ゆき餅', jenis: 'あずき', a: '#e6dcc9', b: '#93384a', c: '#93384a', w: 0.16, h: 0.09, gambar: (c) => { for (const [x, y] of [[38, 92], [88, 92], [63, 76]] as const) { bulat(c, x, y, 21, '#fbf7ee'); bulat(c, x - 6, y - 7, 5, '#ffffff'); } } },
  { nama: 'みかん', jenis: 'グミ', a: '#d98235', b: '#f5ecd8', c: '#f5ecd8', w: 0.11, h: 0.16, gambar: (c) => { bulat(c, 64, 88, 31, '#f0b04a'); bulat(c, 64, 88, 25, '#f5cf83'); for (let k = 0; k < 8; k++) { const a = k * 0.785; jalur(c, '#e79a3c', 3, [[64, 88], [64 + Math.cos(a) * 25, 88 + Math.sin(a) * 25]]); } } },
  { nama: '月豆', jenis: 'コーヒー', a: '#5b3d31', b: '#dcb23c', c: '#f0e2c4', w: 0.1, h: 0.17, gambar: (c) => { bulat(c, 64, 84, 30, '#dcb23c'); bulat(c, 76, 76, 26, '#5b3d31'); c.fillStyle = '#f0e2c4'; c.beginPath(); c.ellipse(74, 96, 13, 19, 0.5, 0, 7); c.fill(); jalur(c, '#5b3d31', 3.5, [[68, 82], [77, 96], [79, 111]]); } },
];
const FONT = '"Yu Gothic UI", "Meiryo", "Hiragino Sans", sans-serif';
const atlas = kanvas(512, 320, 71, (c) => BARANG.forEach((b, i) => {
  c.save(); c.translate((i % 4) * 128, Math.floor(i / 4) * 160); c.beginPath(); c.rect(0, 0, 128, 160); c.clip();
  isi(c, b.a, 0, 0, 128, 160); jalur(c, b.b, 0, [[0, 122], [128, 108], [128, 160], [0, 160]], true); b.gambar(c);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = b.c; c.font = `900 ${Math.min(42, 112 / b.nama.length)}px ${FONT}`; c.fillText(b.nama, 64, 27);
  c.fillStyle = b.b === b.c || b.b === '#f5ecd8' ? b.a : b.c; c.font = `800 ${Math.min(24, 108 / b.jenis.length)}px ${FONT}`; c.fillText(b.jenis, 64, 139);
  c.strokeStyle = b.c; c.lineWidth = 3; c.strokeRect(3, 3, 122, 154); c.restore();
}), false);
const LABEL: Mat = toon({ map: atlas, bayangan: '#e2cfb4' });
/** Satu kemasan: kotak berwarna merek dengan muka berlabel. Alas di y, muka ke +z. */
export function kemasan(t: Tukang, i: number, x: number, y: number, z: number, besar = 1, tebal = 0.09): void {
  const b = BARANG[i % BARANG.length]!, w = b.w * besar, h = b.h * besar; t.balok(w, h, tebal, dalam(b.a), x, y, z).castShadow = false;
  const q = t.bidang(w, h, LABEL, [x, y + h / 2, z + tebal / 2 + 0.002]), uv = q.geometry.getAttribute('uv'), k = i % BARANG.length;
  for (let n = 0; n < uv.count; n++) uv.setXY(n, ((k % 4) + uv.getX(n)) / 4, 1 - (Math.floor(k / 4) + 1 - uv.getY(n)) / 2);
}
