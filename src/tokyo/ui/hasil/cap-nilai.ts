import { h, s } from '../dom.ts';
import type { Verdict } from '../model.ts';

const CAP: Readonly<Record<Verdict, readonly [kanji: string, teks: string]>> = { tepat: ['定刻', 'Tepat waktu'], mepet: ['間一髪', 'Mepet'], telat: ['遅刻', 'Telat'], kehabisan: ['終電', 'Kehabisan'] };
const GUNTINGAN = 22;

/** Kelopak di sekeliling cap tepat waktu. */
function bunga(jumlah: number, r: number): string {
  const titik = Array.from({ length: jumlah }, (_, i) => { const a = (i / jumlah) * Math.PI * 2; return `${(120 + Math.cos(a) * r).toFixed(1)} ${(120 + Math.sin(a) * r).toFixed(1)}`; });
  const k = (r * Math.sin(Math.PI / jumlah) * 1.12).toFixed(1);
  return `M${titik[0]}${[...titik.slice(1), titik[0]].map((t) => `A${k} ${k} 0 0 1 ${t}`).join('')}z`;
}
/** Bentuk cap beda di tiap keadaan, supaya tetap terbaca tanpa warna. */
const BINGKAI: Readonly<Record<Verdict, () => readonly SVGElement[]>> = {
  tepat: () => [s('path', { class: 'isi', d: bunga(14, 104) }), s('circle', { class: 'garis-balik', cx: 120, cy: 120, r: 92 })],
  mepet: () => [s('circle', { class: 'garis tebal', cx: 120, cy: 120, r: 108 }), s('circle', { class: 'garis', cx: 120, cy: 120, r: 95 })],
  telat: () => [s('rect', { class: 'garis tebal', x: 10, y: 42, width: 220, height: 156, rx: 10 }), s('rect', { class: 'garis', x: 22, y: 54, width: 196, height: 132, rx: 4 })],
  kehabisan: () => [s('path', { class: 'garis tebal', d: 'M76 14h88l62 62v88l-62 62H76l-62-62V76z' }), s('path', { class: 'isi', d: 'M4 82h232v76H4z' })],
};
/** Tinta tidak rata: tepinya bergerigi halus dan ada bintik yang tidak kena. */
const tinta = () => s('filter', { id: 'kt-hasil-tinta', x: '-5%', y: '-5%', width: '110%', height: '110%' },
  s('feTurbulence', { type: 'fractalNoise', baseFrequency: '.12', numOctaves: 3, seed: 4, result: 'bintik' }),
  s('feDisplacementMap', { in: 'SourceGraphic', in2: 'bintik', scale: 3, result: 'tepi' }),
  s('feColorMatrix', { in: 'bintik', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -9 0 0 6.9', result: 'lubang' }),
  s('feComposite', { in: 'tepi', in2: 'lubang', operator: 'in' }));

/** Gagang cap: jatuh, menekan karcis, lalu terangkat. */
const gagang = () => s('svg', { class: 'gagang', viewBox: '0 0 240 300', 'aria-hidden': 'true' },
  s('path', { class: 'kayu', d: 'M88 44c0-52 64-52 64 0 0 26-14 40-14 70v72h-36v-72c0-30-14-44-14-70z' }), s('path', { class: 'kayu-teduh', d: 'M128 7c32 8 30 50 16 74-6 12-6 22-6 33v72h-14v-72c0-34 18-60 4-107z' }),
  s('path', { class: 'badan', d: 'M34 196q0-14 14-14h144q14 0 14 14v52H34z' }), s('path', { class: 'badan-teduh', d: 'M168 182h24q14 0 14 14v52h-38z' }),
  s('path', { class: 'karet', d: 'M20 246h200v26q0 14-14 14H34q-14 0-14-14z' }));

/** Cap di potongan karcis beserta gerak jatuhnya. Geraknya murni CSS. */
export function capNilai(nilai: Verdict, tanggal: string): HTMLElement {
  const [kanji, teks] = CAP[nilai];
  const cap = s('svg', { class: 'cap', viewBox: '0 0 240 240', role: 'img', 'aria-label': `Dicap: ${teks}` }, tinta(),
    s('g', { filter: 'url(#kt-hasil-tinta)' }, ...BINGKAI[nilai](),
      s('text', { class: 'tanggal', x: 120, y: 74 }, tanggal.toUpperCase()),
      s('text', { class: 'kanji', lang: 'ja', x: 120, y: 143, '--ukuran': kanji.length > 2 ? '56px' : '72px' }, kanji),
      s('text', { class: 'teks', x: 120, y: 178 }, teks.toUpperCase())));
  const guntingan = nilai === 'tepat' ? Array.from({ length: GUNTINGAN }, (_, i) => h('i', { class: 'guntingan', '--i': i, '--jauh': `${170 + ((i * 53) % 130)}px`, '--besar': `${10 + ((i * 7) % 9)}px` })) : [];
  return h('div', { class: 'tempat-cap' }, h('i', { class: 'gelombang' }), cap, ...guntingan, gagang());
}
