import type { PlayView } from './model.ts';
import { s } from './dom.ts';

/** Gambar dua warna di HUD: [kelas warna, bentuk]. Warnanya dari play.css. */
type Goresan = readonly (readonly [string, string])[];
const bulat = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

export const ALAT = {
  hp: [['badan', 'M7 5q0-3 3-3h12q3 0 3 3v22q0 3-3 3H10q-3 0-3-3z'], ['layar', 'M10.5 5.5h11v18h-11z'], ['garis', 'M13.5 20v-5h5V9M14.5 26.8h3'], ['isian', bulat(18.5, 9, 2)]],
  atas: [['badan', 'm16 16 13 6-13 7.5L3 22z'], ['garis', 'm9 25.5 13-6.5'], ['layar', 'M3 9q13-12 26 0-13 11-26 0z'], ['isian', bulat(16, 9, 3.5)]],
  suara: [['badan', 'M4 12q0-1.5 1.5-1.5H10l7-6v23l-7-6H5.5Q4 21.5 4 20z'], ['garis', 'M21.5 11.5q3 4.5 0 9M25.5 8q5 8 0 16']],
  bisu: [['badan', 'M4 12q0-1.5 1.5-1.5H10l7-6v23l-7-6H5.5Q4 21.5 4 20z'], ['garis awas', 'm21.5 12 7.5 8M29 12l-7.5 8']],
  jeda: [['badan', 'M8 5.5q0-1.5 1.5-1.5h3q1.5 0 1.5 1.5v21q0 1.5-1.5 1.5h-3Q8 28 8 26.5zM18 5.5Q18 4 19.5 4h3Q24 4 24 5.5v21q0 1.5-1.5 1.5h-3q-1.5 0-1.5-1.5z']],
} as const satisfies Record<string, Goresan>;

const TANDA = {
  gerbang: [['tiang', 'M1 30q0-4 4-4h6q4 0 4 4v22H1zM41 30q0-4 4-4h6q4 0 4 4v22H41z'], ['teduh', 'M10 26h1q4 0 4 4v22h-5zM50 26h1q4 0 4 4v22h-5z'], ['sorot', 'M3.5 31h4v5h-4zM43.5 31h4v5h-4z'], ['arah', 'M26 5q2-2 4 0l12 13q2 4-2.5 4H33l3.5 28q0 3-3 3h-11q-3 0-3-3L23 22h-6.5q-4.5 0-2.5-4z']],
  peron: [['teduh', 'M12 0h3v4h-3zM41 0h3v4h-3zM38 21h4l14 33h-5z'], ['tiang', 'M6 3h44q2 0 2 2v11H4V5q0-2 2-2zM18 21h20l13 33H5z'], ['sorot', 'M4 12h48v4H4z'], ['arah', 'M26 24q2-2 4 0l8 9q2 4-2.5 4H33l2 12q0 3-3 3h-8q-3 0-3-3l2-12h-2.5q-4.5 0-2.5-4z']],
  tunggu: [['teduh', 'M25 0h6v8h-6z'], ['tiang', bulat(28, 31, 22)], ['teduh', 'M43.6 15.4a22 22 0 0 1-31.2 31.2 24 24 0 0 0 31.2-31.2z'], ['jarum', 'M28 17v14l9 6'], ['sorot', bulat(28, 31, 3.5)]],
  naik: [['tiang', 'M20 13q0-9 9-9h17q9 0 9 9v29q0 5-5 5H25q-5 0-5-5z'], ['teduh', 'M50 5q5 2 5 8v29q0 5-5 5zM24 49h7l-3 5h-7zM44 49h7l3 5h-7z'], ['kaca', 'M24 14q0-5 5-5h17q5 0 5 5v10H24z'], ['sorot', 'M20 31h35v5H20z'], ['arah', 'M27 27q2 2 0 4L16 41q-3.5 2-3.5-2v-5H4q-2 0-2-2v-6q0-2 2-2h8.5v-5q0-4 3.5-2z']],
} as const satisfies Record<string, Goresan>;
export type Tanda = keyof typeof TANDA;

const gambar = (ukuran: number, isi: Goresan): SVGSVGElement => s('svg', { viewBox: `0 0 ${ukuran} ${ukuran}`, 'aria-hidden': 'true' }, ...isi.map(([kelas, d]) => s('path', { class: kelas, d })));
export const gambarAlat = (nama: keyof typeof ALAT): SVGSVGElement => gambar(32, ALAT[nama]);
export const gambarTanda = (nama: Tanda): SVGSVGElement => gambar(56, TANDA[nama]);

/** Gambar di jendela petunjuk mengikuti tempat pemain, bukan isi jawabannya. */
export function tandaUntuk(v: PlayView): Tanda {
  if (v.where === 'kereta') return 'naik';
  if (v.place === v.trip.to.name) return 'gerbang';
  if (v.where === 'aula') return 'peron';
  return v.primary === null ? 'tunggu' : 'naik';
}

/** Menit penuh, dibulatkan ke bawah supaya sisa waktu tidak pernah terdengar lebih banyak dari sebenarnya. */
export function sisaWaktu(detik: number): string {
  const menit = Math.floor(Math.abs(detik) / 60), kata = detik >= 0 ? 'sisa' : 'lewat';
  if (menit === 0) return `${kata} < 1 menit`;
  return menit < 60 ? `${kata} ${menit} menit` : `${kata} ${Math.floor(menit / 60)}j ${menit % 60}m`;
}
