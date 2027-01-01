import * as THREE from 'three';
import { lukisan, nyala } from '../../seni/alat.ts';
import * as L from '../../seni/lukis.ts';

/** Gambar khusus aula Gotokuji. Dilukis sekali saat modul dimuat, bukan saat stasiun dirakit. */
const { isi, jalur, kanvas } = L, TEXT = '"Yu Gothic UI", "Meiryo", "Hiragino Sans", sans-serif';
type Ctx = L.Ctx;
const bulat = (c: Ctx, x: number, y: number, r: number, w: string): void => { c.fillStyle = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const tulis = (c: Ctx, s: string, x: number, y: number, besar: number, w: string): void => { c.font = `900 ${besar}px ${TEXT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = w; c.fillText(s, x, y); };

/** Lantai 4 x 4 m: ubin setengah meter, dengan ubin hijau kecil di sebagian sudut. */
const lantaiTex = kanvas(1024, 1024, 81, (c, r) => {
  isi(c, '#8c8577', 0, 0, 1024, 1024);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 128, y = j * 128; isi(c, L.ambil(r, ['#c9c0ae', '#c3baa8', '#cdc5b4', '#c6bdab']), x + 2, y + 2, 124, 124); isi(c, 'rgba(255,252,240,.4)', x + 2, y + 2, 124, 3); isi(c, 'rgba(60,48,40,.12)', x + 2, y + 122, 124, 4); }
  for (const [x, y] of [[0, 0], [512, 0], [0, 512], [512, 512], [1024, 0], [0, 1024], [1024, 512], [512, 1024], [1024, 1024]] as const) jalur(c, '#5f8576', 0, [[x, y - 26], [x + 26, y], [x, y + 26], [x - 26, y]], true);
});
/** Ubin dinding mengilap 20 x 10 cm, 2 x 2 m. Terangnya hampir rata supaya dinding tidak ramai. */
const ubinTex = (seed: number, nat: string, nada: readonly string[]): THREE.Texture => kanvas(1024, 1024, seed, (c, r) => {
  isi(c, nat, 0, 0, 1024, 1024); const w = 102.4, h = 51.2;
  for (let j = 0; j < 20; j++) for (let i = -1; i < 10; i++) { const x = (i + (j % 2) / 2) * w, y = j * h; isi(c, L.ambil(r, nada), x + 1.5, y + 1.5, w - 3, h - 3); isi(c, 'rgba(255,255,250,.5)', x + 4, y + 4, w - 8, 3); if (r() < 0.05) isi(c, 'rgba(255,255,250,.3)', x + 12, y + 14, w * 0.4, 5); }
});
/** Ubin pemandu: kiri batang (jalan), kanan titik (awas). Satu ubin 40 cm. */
const pemanduTex = kanvas(512, 256, 82, (c) => {
  isi(c, '#d8ae3e', 0, 0, 512, 256); for (const x of [0, 256]) { c.strokeStyle = '#8f7430'; c.lineWidth = 6; c.strokeRect(x, 0, 256, 256); }
  for (let k = 0; k < 4; k++) { isi(c, '#a88530', 34 + k * 54, 26, 32, 208); isi(c, '#efca62', 31 + k * 54, 22, 28, 206); }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { bulat(c, 296 + i * 45, 41 + j * 45, 15, '#a88530'); bulat(c, 294 + i * 45, 38 + j * 45, 13, '#efca62'); }
});
const kepala = (c: Ctx, x: number, y: number, s: number): void => {
  for (const k of [-1, 1]) { jalur(c, '#f4efe4', 0, [[x + k * s * 0.95, y - s * 0.1], [x + k * s * 0.86, y - s * 1.2], [x + k * s * 0.2, y - s * 0.75]], true); jalur(c, '#d8735c', 0, [[x + k * s * 0.8, y - s * 0.45], [x + k * s * 0.76, y - s * 0.95], [x + k * s * 0.42, y - s * 0.7]], true); }
  c.fillStyle = '#f4efe4'; c.beginPath(); c.ellipse(x, y, s * 1.06, s * 0.9, 0, 0, 7); c.fill();
  for (const k of [-1, 1]) { c.strokeStyle = '#231c22'; c.lineWidth = s * 0.09; c.lineCap = 'round'; c.beginPath(); c.arc(x + k * s * 0.45, y + s * 0.02, s * 0.2, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); for (const u of [-0.1, 0.12]) jalur(c, '#231c22', s * 0.035, [[x + k * s * 0.72, y + s * (0.28 + u)], [x + k * s * 1.2, y + s * (0.24 + u * 2)]]); }
  jalur(c, '#c9402f', 0, [[x - s * 0.1, y + s * 0.2], [x + s * 0.1, y + s * 0.2], [x, y + s * 0.31]], true);
};
/** Poster kucing pembawa rezeki, gambar sendiri. */
const kucingTex = kanvas(512, 726, 83, (c) => {
  isi(c, '#b8332a', 0, 0, 512, 726); bulat(c, 256, 300, 212, '#dcab3a'); bulat(c, 256, 300, 196, '#e8c05a');
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283; if (k % 2) jalur(c, '#dcab3a', 0, [[256, 300], [256 + Math.cos(a) * 196, 300 + Math.sin(a) * 196], [256 + Math.cos(a + 0.26) * 196, 300 + Math.sin(a + 0.26) * 196]], true); }
  c.fillStyle = '#f4efe4'; c.beginPath(); c.ellipse(256, 478, 128, 118, 0, 0, 7); c.fill(); c.lineCap = 'round'; c.strokeStyle = '#cfc6b5'; c.lineWidth = 66; c.beginPath(); c.moveTo(364, 430); c.lineTo(400, 232); c.stroke(); c.strokeStyle = '#f4efe4'; c.lineWidth = 58; c.beginPath(); c.moveTo(364, 430); c.lineTo(400, 232); c.stroke(); bulat(c, 398, 214, 40, '#f4efe4');
  kepala(c, 256, 290, 112); c.strokeStyle = '#c9402f'; c.lineWidth = 24; c.beginPath(); c.arc(256, 306, 118, 0.7, 2.44); c.stroke(); bulat(c, 256, 430, 23, '#e0ab35'); bulat(c, 256, 436, 6, '#5b3a1e');
  isi(c, '#26202a', 0, 588, 512, 138); isi(c, '#dcab3a', 0, 582, 512, 8); tulis(c, '招き猫の街', 256, 638, 76, '#f4efe4'); tulis(c, 'ようこそ 豪徳寺へ', 256, 698, 30, '#e8c05a'); c.strokeStyle = '#f0ebe0'; c.lineWidth = 12; c.strokeRect(6, 6, 500, 714);
}, false);
/** Muka mesin tiket: layar tombol, celah uang, dan celah kartu. Tanpa nama stasiun supaya rute tidak bocor. */
const tiketTex = kanvas(384, 512, 84, (c) => {
  isi(c, '#d9d6cd', 0, 0, 384, 512); isi(c, '#26303c', 22, 20, 340, 216); isi(c, '#2f6aa0', 32, 30, 320, 44); tulis(c, 'きっぷ  Tiket', 192, 53, 28, '#f4f1e8');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { isi(c, j === 2 && i > 2 ? '#d98235' : '#e9e4d4', 36 + i * 63, 84 + j * 48, 56, 40); isi(c, '#8b98a5', 46 + i * 63, 100 + j * 48, 36, 8); }
  isi(c, '#3b3a42', 34, 262, 150, 58); isi(c, '#0f1014', 48, 284, 122, 12); isi(c, '#48b482', 34, 326, 150, 7); isi(c, '#3b3a42', 210, 262, 140, 58); isi(c, '#0f1014', 262, 276, 34, 30); isi(c, '#d3ac45', 210, 326, 140, 7);
  isi(c, '#1f4d86', 34, 352, 150, 62); tulis(c, 'タッチ', 109, 384, 36, '#f4f1e8'); isi(c, '#26202a', 210, 356, 140, 92); isi(c, '#4a4850', 220, 366, 120, 40); isi(c, '#b9b5ab', 0, 470, 384, 42);
}, false);
/** Papan tarif: jalur berwarna tanpa nama, sengaja abstrak. */
const tarifTex = kanvas(1024, 224, 85, (c, r) => {
  isi(c, '#ece7da', 0, 0, 1024, 224); isi(c, '#30504a', 0, 0, 1024, 40); tulis(c, '運賃表   Tarif', 512, 21, 26, '#f4f1e8');
  for (const [w, y, b] of [['#c8322b', 132, 0], ['#3f79a8', 84, 60], ['#d3a23a', 184, -40]] as const) { const titik: [number, number][] = [[40, y], [330, y], [430, y + b * 0.5], [984, y + b * 0.5]]; jalur(c, w, 9, titik); for (let k = 0; k < 15; k++) { const x = 60 + k * 64, v = x < 330 ? y : x > 430 ? y + b * 0.5 : y + (b * 0.5 * (x - 330)) / 100; bulat(c, x, v, 10, '#f7f4ec'); c.strokeStyle = '#26202a'; c.lineWidth = 3; c.stroke(); isi(c, r() < 0.5 ? '#8e8a84' : '#aca79e', x - 15, v + 15, 30, 7); } }
}, false);
/** Kaca jendela: dua pantulan miring di atas bidang hampir bening. */
const kacaTex = kanvas(256, 256, 86, (c) => { isi(c, 'rgba(190,212,222,.16)', 0, 0, 256, 256); for (const [x, w] of [[70, 44], [136, 14]] as const) jalur(c, 'rgba(240,247,250,.3)', 0, [[x + 90, 0], [x + 90 + w, 0], [x + w - 60, 256], [x - 60, 256]], true); });
const jejakTex = kanvas(256, 256, 87, (c) => { bulat(c, 128, 128, 126, 'rgba(255,255,255,.4)'); bulat(c, 128, 128, 92, 'rgba(255,255,255,.55)'); }, false);

export const LANTAI = lukisan(lantaiTex), PEMANDU = lukisan(pemanduTex), KUCING = lukisan(kucingTex), TIKET = nyala(tiketTex, 0.8), TARIF = nyala(tarifTex, 0.78), UBIN = lukisan(ubinTex(89, '#a79f8e', ['#e6dfcd', '#e2dac7', '#e9e3d3', '#dfd8c6'])), UBIN_HIJAU = lukisan(ubinTex(90, '#40594f', ['#64877a', '#608274', '#698c7f', '#5c7d70'])), PLAFON = lukisan(L.panel(), '#d2d0c8'), KAYU = lukisan(L.kayu(), '#8a5d47'), BATU = lukisan(L.batuTepi(), '#dedad8');
export const KACA = new THREE.MeshBasicMaterial({ map: kacaTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
/** Kolam cahaya lampu di lantai. */
export const KOLAM = new THREE.MeshBasicMaterial({ map: jejakTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#181610' });

const LANTAI_TANGGA = new Map<string, THREE.Material>();
/** Lingkaran di lantai depan tangga: huruf jalur dan nomor rel, terbaca juga dari atas. */
export function tandaTangga(huruf: string, warna: string, nomor: string): THREE.Material {
  const k = huruf + warna + nomor, ada = LANTAI_TANGGA.get(k); if (ada) return ada;
  const m = lukisan(kanvas(512, 512, 88, (c) => { bulat(c, 256, 256, 254, warna); bulat(c, 256, 256, 222, '#f2ede2'); jalur(c, '#26202a', 0, [[256, 56], [330, 128], [182, 128]], true); tulis(c, huruf, 256, 236, 190, warna); tulis(c, nomor, 256, 392, 96, '#26202a'); }, false));
  LANTAI_TANGGA.set(k, m); return m;
}
