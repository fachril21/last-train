import './cap.css';
import { hash, mulberry32 } from '../core/rng.ts';
import type { Station } from '../types.ts';
import { s } from './dom.ts';
import { type Goresan, MOTIF, type NamaMotif, motifUntuk } from './cap-motif.ts';

const PUSAT = 100;
const KERTAS = 'var(--kertas-cap, #f5efdf)';
const titik = (r: number, derajat: number): string => { const a = derajat * Math.PI / 180; return `${(PUSAT + r * Math.cos(a)).toFixed(1)} ${(PUSAT + r * Math.sin(a)).toFixed(1)}`; };
const segi = (n: number, r: number, awal: number): string => `M${Array.from({ length: n }, (_, i) => titik(r, awal + (i * 360) / n)).join('L')}z`;
const gerigi = (n: number, r: number): string => `M${titik(r, 0)}${Array.from({ length: n }, (_, i) => `A${(r * Math.PI) / n} ${(r * Math.PI) / n} 0 0 1 ${titik(r, ((i + 1) * 360) / n)}`).join('')}z`;
/** Garis luar cap di bidang 200 x 200. */
const BINGKAI = {
  lingkar: 'M6 100a94 94 0 1 0 188 0a94 94 0 1 0-188 0z', gerigi: gerigi(20, 84), ume: gerigi(8, 74), segi8: segi(8, 100, 22.5), segi6: segi(6, 100, 0),
  kotak: 'M26 12H174Q188 12 188 26V174Q188 188 174 188H26Q12 188 12 174V26Q12 12 26 12z', tiket: 'M28 10H172a18 18 0 0 0 18 18V172a18 18 0 0 0-18 18H28a18 18 0 0 0-18-18V28a18 18 0 0 0 18-18z', atap: 'M100 4L192 54L182 60V190H18V60L8 54z',
} as const;
type Bingkai = keyof typeof BINGKAI;
const NAMA_BINGKAI = Object.keys(BINGKAI) as readonly Bingkai[];
const TINTA = ['#b3301f', '#23408e', '#1d6b5c', '#6d3a86', '#8a4a12', '#17647d'] as const;
const LANGIT = {
  sinar: Array.from({ length: 12 }, (_, i) => `M100 118L${titik(150, i * 30)}L${titik(150, i * 30 + 13)}z`).join(''),
  garis: Array.from({ length: 13 }, (_, i) => `M0 ${22 + i * 8}h200v${(3.6 - i * 0.26).toFixed(2)}H0z`).join(''),
  bintik: Array.from({ length: 77 }, (_, i) => `M${(i % 11) * 19 + (Math.floor(i / 11) % 2) * 9} ${20 + Math.floor(i / 11) * 15}a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0z`).join(''),
  polos: '',
} as const;
type Langit = keyof typeof LANGIT;
type Tata = 'pita' | 'tegak' | 'malam';

export interface Rancangan { readonly motif: NamaMotif; readonly bingkai: Bingkai; readonly langit: Langit; readonly tata: Tata; readonly tinta: string; readonly miring: number; readonly geser: readonly [number, number] }
/** Tetap untuk satu stasiun di semua jalur dan semua perangkat. */
export function rancang(st: Station): Rancangan {
  const acak = mulberry32(hash(st.id)), pilih = <T>(isi: readonly T[]): T => isi[Math.floor(acak() * isi.length)]!;
  return {
    motif: motifUntuk(st), bingkai: pilih(NAMA_BINGKAI), langit: pilih(Object.keys(LANGIT) as Langit[]), tata: pilih<Tata>(st.kanji.length <= 4 ? ['pita', 'tegak', 'malam'] : ['pita', 'malam']), tinta: pilih(TINTA),
    miring: Math.round((acak() - 0.5) * 22), geser: [Math.round((acak() - 0.5) * 8), Math.round((acak() - 0.5) * 6)],
  };
}

/** Bentuk potongan dipakai bersama semua cap, jadi cukup sekali di halaman. */
const definisiCap = (): SVGSVGElement => s('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, s('defs', {},
  ...NAMA_BINGKAI.map((b) => s('clipPath', { id: `cap-${b}` }, s('path', { d: BINGKAI[b], transform: 'translate(100 100) scale(.9) translate(-100 -100)' })))));

function lukis(goresan: readonly Goresan[], ubah: string, balik: boolean): SVGElement {
  const depan = balik ? KERTAS : 'currentColor', belakang = balik ? 'currentColor' : KERTAS;
  return s('g', { transform: ubah, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, ...goresan.map(([jenis, d]) => {
    const warna = jenis === 'T' || jenis === 'G' ? depan : belakang;
    return jenis === 'T' || jenis === 'K' ? s('path', { d, fill: warna }) : s('path', { d, fill: 'none', stroke: warna, 'stroke-width': jenis === 'G' ? 4 : 3 });
  }));
}
function tulis(st: Station, tata: Tata): readonly SVGElement[] {
  const huruf = [...st.kanji], ganda = huruf.length > 5, belah = Math.ceil(huruf.length / 2);
  if (tata === 'tegak') {
    const besar = Math.min(38, 128 / huruf.length), tinggi = besar * huruf.length + 14;
    return [s('path', { d: `M132 ${100 - tinggi / 2}h44v${tinggi}h-44z`, fill: 'currentColor', stroke: KERTAS, 'stroke-width': 5, 'paint-order': 'stroke' }),
      ...huruf.map((k, i) => s('text', { x: 154, y: 100 - tinggi / 2 + 7 + besar * (i + 0.87), 'font-size': besar, fill: KERTAS }, k))];
  }
  const baris = ganda ? [huruf.slice(0, belah).join(''), huruf.slice(belah).join('')] : [st.kanji], besar = Math.min(ganda ? 27 : 38, (tata === 'pita' ? 172 : 122) / Math.max(...baris.map((b) => b.length)));
  const lebar = Math.min(200, Math.max(...baris.map((b) => b.length)) * besar + 24), tinggi = baris.length * besar + 14, atas = (tata === 'pita' ? 148 : 144) - tinggi / 2;
  const pita = tata === 'pita' && s('path', { d: `M${100 - lebar / 2} ${atas}h${lebar}l-7 ${tinggi / 2}l7 ${tinggi / 2}H${100 - lebar / 2}l7-${tinggi / 2}z`, fill: 'currentColor', stroke: KERTAS, 'stroke-width': 6, 'paint-order': 'stroke' });
  return [...(pita ? [pita] : []), ...baris.map((b, i) => s('text', { x: 100, y: atas + 7 + besar * (i + 0.87), 'font-size': besar, fill: KERTAS }, b))];
}

let siap = false;
/** Memasang bentuk potongan dan noda tinta di halaman, sekali saja. `gambarCap` sudah memanggilnya. */
export function siapkanCap(): void {
  if (siap) return;
  siap = true;
  document.documentElement.style.setProperty('--noda-tinta', nodaTinta());
  document.body.append(definisiCap()); // di body: bentuk potongan di layar tersembunyi tidak berlaku
}

/** Gambar satu cap. Tinta tidak rata datang dari CSS mask di `.kt-cap`. */
export function gambarCap(st: Station): SVGSVGElement {
  siapkanCap();
  const r = rancang(st), malam = r.tata === 'malam', garis = BINGKAI[r.bingkai], acak = mulberry32(hash(st.id) ^ 7);
  const letak = r.tata === 'tegak' ? 'translate(22 63) scale(.86)' : r.bingkai === 'atap' ? 'translate(46 44) scale(.9)' : 'translate(43 32) scale(.95)';
  return s('svg', { viewBox: '-4 -4 208 208', class: 'kt-cap', lang: 'ja', 'aria-hidden': 'true', '--tinta-cap': r.tinta, '--miring': `${r.miring}deg`, '--gx': `${r.geser[0]}px`, '--gy': `${r.geser[1]}px`, '--noda': `${hash(st.id) % 230}px ${hash(st.name) % 230}px` },
    s('path', { d: garis, fill: 'none', stroke: 'currentColor', 'stroke-width': 6, 'stroke-linejoin': 'round' }),
    s('g', { 'clip-path': `url(#cap-${r.bingkai})` }, malam && s('path', { d: 'M0 0H200V200H0z', fill: 'currentColor' }), s('path', { d: LANGIT[r.langit], fill: malam ? KERTAS : 'currentColor', opacity: malam ? 0.3 : 0.32 })),
    !malam && s('path', { d: garis, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, transform: 'translate(100 100) scale(.9) translate(-100 -100)' }),
    lukis(MOTIF[r.motif](acak), letak, malam), ...tulis(st, r.tata));
}

/** Noda tinta: alfa rendah = tinta tipis. Digambar sekali, lalu dipakai semua cap dengan posisi berbeda. */
function nodaTinta(): string {
  const N = 256, K = 8, kanvas = document.createElement('canvas'), acak = mulberry32(9);
  kanvas.width = kanvas.height = N;
  const c = kanvas.getContext('2d');
  if (!c) return 'none';
  const kasar = Array.from({ length: K * K }, acak), data = c.createImageData(N, N), lembut = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const gx = (x / N) * K, gy = (y / N) * K, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = lembut(gx - x0), fy = lembut(gy - y0), v = (i: number, j: number) => kasar[(j % K) * K + (i % K)]!;
    const awan = (v(x0, y0) * (1 - fx) + v(x0 + 1, y0) * fx) * (1 - fy) + (v(x0, y0 + 1) * (1 - fx) + v(x0 + 1, y0 + 1) * fx) * fy;
    data.data[(y * N + x) * 4 + 3] = acak() < 0.02 + Math.max(0, 0.42 - awan) * 0.75 ? 70 : 205 + awan * 50;
  }
  c.putImageData(data, 0, 0);
  return `url(${kanvas.toDataURL()})`;
}
