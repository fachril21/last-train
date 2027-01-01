import type { Rng } from '../core/rng.ts';

/** T isi tinta, K isi kertas, G garis tinta, L garis kertas. Bidang gambar 120 x 90, tanah di y = 90. */
export type Goresan = readonly [jenis: 'T' | 'K' | 'G' | 'L', d: string];
type Gambar = (acak: Rng) => readonly Goresan[];

const B = (x: number, y: number, r: number, ry = r): string => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0z`;
const R = (x: number, y: number, w: number, t: number): string => `M${x} ${y}h${w}v${t}h${-w}z`;
const P = (titik: string): string => `M${titik}z`;
const kisi = (x: number, y: number, kolom: number, baris: number, dx: number, dy: number, w: number, t: number): string =>
  Array.from({ length: kolom * baris }, (_, i) => R(x + (i % kolom) * dx, y + Math.floor(i / kolom) * dy, w, t)).join('');
const atap = (x: number, y: number, w: number): string => `M${x - w} ${y}Q${x - w * 0.4} ${y - 4} ${x} ${y - 15}Q${x + w * 0.4} ${y - 4} ${x + w} ${y}l-7 5H${x - w + 7}z`;
const putar = (x: number, y: number, r: number, derajat: number): string => { const a = derajat * Math.PI / 180; return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`; };
/** Bunga lima kelopak. `belah` memberi takik di ujung kelopak seperti sakura; tanpa itu kelopaknya bulat. */
const bunga = (x: number, y: number, r: number, belah: boolean): string => [0, 72, 144, 216, 288].map((k) => {
  const a = k - 90, dasar = `M${x} ${y}Q${putar(x, y, r * 0.75, a - 48)} ${putar(x, y, r, a - 15)}`;
  return `${dasar}${belah ? `L${putar(x, y, r * 0.8, a)}L${putar(x, y, r, a + 15)}` : `Q${putar(x, y, r * 1.12, a)} ${putar(x, y, r, a + 15)}`}Q${putar(x, y, r * 0.75, a + 48)} ${x} ${y}z`;
}).join('');
const sari = (x: number, y: number, r: number): string => [0, 72, 144, 216, 288].map((k) => `M${x} ${y}L${putar(x, y, r, k - 90)}`).join('');
const OMBAK = 'M0 84q10-8 20 0t20 0t20 0t20 0t20 0t20 0', UAP = 'M44 26q-7-7 0-13t0-13M60 26q-7-7 0-13t0-13';

const kota: Gambar = (acak) => {
  const t = [0, 1, 2, 3, 4].map(() => 26 + Math.floor(acak() * 58));
  return [['T', t.map((x, i) => R(2 + i * 24, 90 - x, 21, x)).join('')], ['K', t.map((x, i) => kisi(7 + i * 24, 96 - x, 2, Math.max(1, Math.floor((x - 10) / 12)), 7, 12, 4, 6)).join('')]];
};
const rumah: Gambar = (acak) => {
  const t = [0, 1, 2].map(() => 22 + Math.floor(acak() * 22)), x = [4, 42, 80];
  return [['T', t.map((v, i) => R(x[i]! + 4, 86 - v, 30, v + 4) + P(`${x[i]! - 3} ${90 - v} ${x[i]! + 19} ${68 - v} ${x[i]! + 41} ${90 - v}`)).join('')],
    ['K', t.map((v, i) => R(x[i]! + 9, 95 - v, 8, 8) + R(x[i]! + 21, 95 - v, 8, 8)).join('') + R(56, 78, 9, 12)], ['G', 'M0 90H120']];
};

export const MOTIF = {
  kota, rumah,
  gunung: () => [['T', 'M0 90Q34 80 50 28H70Q86 80 120 90z' + B(100, 20, 13)], ['K', 'M50 28H70L77 46L67 41L60 52L53 41L43 46z'], ['G', 'M4 34h22M12 42h26']],
  torii: () => [['T', 'M2 8Q60 20 118 8L114 23Q60 32 6 23z' + R(14, 38, 92, 8) + P('26 24 39 24 36 90 20 90') + P('81 24 94 24 100 90 84 90') + R(55, 26, 10, 14)]],
  pagoda: () => [['T', R(58, 0, 4, 14) + atap(60, 26, 32) + atap(60, 50, 42) + atap(60, 74, 54) + R(40, 28, 40, 12) + R(32, 52, 56, 12) + R(24, 76, 72, 14)], ['K', kisi(47, 32, 2, 1, 18, 0, 8, 8) + kisi(39, 57, 3, 1, 17, 0, 8, 8) + R(53, 80, 14, 10)]],
  kucing: () => [['T', B(54, 36, 28, 22) + P('28 30 30 4 50 17') + P('58 17 78 4 80 30') + B(54, 68, 30, 23) + 'M78 66Q96 50 90 24a9 9 0 0 1 18 0Q112 64 80 84z'], ['K', 'M34 52q20 11 40 0v6q-20 11-40 0z' + B(54, 76, 8, 11)], ['L', 'M38 36q6-7 12 0M58 36q6-7 12 0M49 44q5 5 10 0'], ['T', R(52.5, 70, 3, 12)]],
  sakura: () => [['T', bunga(44, 44, 42, true) + bunga(98, 24, 20, true) + bunga(96, 72, 24, true)], ['L', sari(44, 44, 18) + sari(98, 24, 8) + sari(96, 72, 10)]],
  bunga: () => [['T', bunga(60, 36, 36, false) + 'M58 62h5v28h-5z' + 'M60 86Q26 84 18 60Q52 60 60 86z' + 'M62 86Q94 84 102 62Q68 60 62 86z'], ['L', sari(60, 36, 26)], ['K', B(60, 36, 6)]],
  pohon: () => [['T', B(34, 40, 24) + B(60, 24, 24) + B(88, 40, 24) + B(60, 46, 26) + P('53 60 67 60 73 90 47 90') + R(0, 86, 120, 4)], ['L', 'M22 44q8-14 20-8M50 24q10-12 22-2M78 46q12-10 22 2M44 56q12-8 22 0']],
  kapal: () => [['T', P('4 56 116 56 100 80 22 80') + R(30, 38, 58, 14) + R(40, 24, 34, 11) + R(58, 6, 12, 16)], ['K', kisi(36, 42, 5, 1, 10, 0, 5, 6) + R(14, 62, 90, 3)], ['G', OMBAK + 'M72 6q12-8 24-2']],
  jembatan: () => [['T', R(27, 8, 8, 72) + R(85, 8, 8, 72) + R(0, 54, 120, 8)], ['G', 'M0 46Q22 40 31 10Q60 74 89 10Q98 40 120 46M44 30v24M52 40v14M68 40v14M76 30v24M14 38v16M106 38v16' + OMBAK]],
  sungai: () => [['T', 'M0 58Q60 10 120 58V72Q60 28 0 72z'], ['G', 'M10 50V34M32 36V20M60 30V12M88 36V20M110 50V34M4 38Q60-4 116 38M0 80q10-8 20 0t20 0t20 0t20 0t20 0t20 0M20 90q10-8 20 0t20 0t20 0t20 0']],
  buku: () => [['T', 'M60 22Q36 4 4 14V76Q36 68 60 86Q84 68 116 76V14Q84 4 60 22z'], ['L', 'M60 24V82M16 28q20-4 32 6M16 42q20-4 32 6M16 56q20-4 32 6M104 28q-20-4-32 6M104 42q-20-4-32 6M104 56q-20-4-32 6']],
  ramen: () => [['T', 'M6 46H114Q110 78 78 82V90H42V82Q10 78 6 46z' + 'M16 42Q24 26 40 36Q52 20 66 34Q86 22 102 42z'], ['K', B(38, 38, 7, 5)], ['L', 'M18 58l10 10 10-10 10 10 10-10 10 10 10-10 10 10 10-10'], ['G', 'M70 32L104 0M80 34L114 8']],
  lampion: () => [['T', B(60, 45, 36, 36) + R(42, 0, 36, 9) + R(42, 81, 36, 9)], ['L', 'M27 30Q60 40 93 30M24 45Q60 56 96 45M27 60Q60 70 93 60M40 16Q60 22 80 16M40 74Q60 80 80 74']],
  cangkir: () => [['T', 'M20 36H86V56Q86 80 53 80Q20 80 20 56z' + R(8, 83, 90, 7)], ['G', 'M86 44q22-3 19 12q-3 14-22 12' + UAP], ['L', 'M30 46v12q2 10 10 14']],
  gitar: () => [['T', B(36, 62, 27) + B(60, 42, 18) + P('62 32 102 0 110 9 74 46') + P('98 -4 116 14 120 4 108 -8')], ['K', B(48, 52, 9)], ['L', 'M24 76L36 88M20 66l24 20M58 44L106 4']],
  kimono: () => [['T', 'M40 4L60 20L80 4L118 18V54H94V90H26V54H2V18z'], ['L', 'M40 4L68 44M80 4L60 32M26 22V54M94 22V54'], ['K', R(26, 46, 68, 12)], ['T', R(52, 43, 16, 18)]],
  permata: () => [['T', P('30 10 90 10 116 38 60 90 4 38')], ['L', 'M4 38H116M30 10L42 38L60 88L78 38L90 10M42 38L60 10L78 38']],
  ikan: () => [['T', 'M4 42Q38 2 84 36L116 10Q106 40 116 72L84 46Q38 80 4 42z' + 'M40 18Q56 0 70 12L62 26z'], ['K', B(24, 38, 4.5)], ['L', 'M38 24Q48 42 38 58M54 32q6 8 0 16M66 32q6 8 0 16'], ['G', 'M10 86q10-8 20 0t20 0t20 0t20 0t20 0']],
  menaraMerah: () => [['T', 'M59-6h2l3 18 5 26h8v7h-6Q78 72 98 90H79Q66 68 60 68Q54 68 41 90H22Q42 72 49 45h-6v-7h8l5-26z'], ['L', 'M53 32h14M50 52L68 60M70 52L52 60M44 66L54 72M76 66L66 72'], ['G', 'M0 90H120']],
  menaraLangit: () => [['T', 'M59-6h2l3 30h8v8h-6l1 14h6v8h-5l8 36H44l8-36h-5v-8h6l1-14h-6v-8h8z' + R(4, 72, 16, 18) + R(22, 62, 14, 28) + R(84, 66, 16, 24) + R(102, 76, 14, 14)], ['L', 'M54 66L68 78M66 66L50 82M56 10h8']],
  roda: () => [['G', B(60, 42, 36) + B(60, 42, 26) + [0, 45, 90, 135].map((a) => `M${putar(60, 42, 36, a)}L${putar(60, 42, 36, a + 180)}`).join('') + 'M60 42L36 90M60 42L84 90M24 90H96'], ['T', [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const [x, y] = putar(60, 42, 38, a).split(' ').map(Number); return B(x!, y!, 7); }).join('') + B(60, 42, 7)]],
  stadion: () => [['T', B(60, 54, 59, 32)], ['K', B(60, 44, 42, 15)], ['T', B(60, 47, 31, 9)], ['L', 'M10 62v12M22 68v12M35 72v12M48 74v11M60 75v11M72 74v11M85 72v12M98 68v12M110 62v12'], ['G', 'M30 22V2h12M90 22V2h12']],
  istana: () => [['T', atap(60, 20, 26) + R(44, 20, 32, 14) + atap(60, 42, 40) + R(32, 42, 56, 16) + atap(60, 64, 52) + P('14 68 106 68 118 90 2 90')], ['K', kisi(50, 25, 2, 1, 12, 0, 7, 8) + kisi(40, 48, 3, 1, 16, 0, 8, 9)], ['L', 'M16 76H104M30 68v8M58 68v8M86 68v8M44 76v14M74 76v14']],
  stasiunBata: () => [['T', R(2, 42, 116, 48) + 'M6 42q16-34 32 0z' + 'M82 42q16-34 32 0z' + P('44 42 60 20 76 42') + R(20, 8, 3, 12) + R(97, 8, 3, 12)], ['K', kisi(9, 52, 7, 1, 16, 0, 7, 11) + 'M50 90V76a10 10 0 0 1 20 0V90z' + B(60, 35, 4)], ['L', 'M2 47H118M2 70H48M72 70H118']],
  panda: () => [['T', B(28, 16, 15) + B(92, 16, 15) + B(60, 46, 44, 40)], ['K', B(60, 46, 39, 35)], ['T', B(43, 44, 11, 13) + B(77, 44, 11, 13) + B(60, 60, 7, 5)], ['K', B(45, 42, 3.5) + B(75, 42, 3.5)], ['G', 'M50 70q10 8 20 0']],
  anjing: () => [['T', 'M30 90V58Q22 46 28 32L20 8L42 18Q58 12 66 22L72 34L88 38Q90 50 74 52L68 56Q92 66 92 90z' + 'M88 84Q118 78 106 52Q100 70 84 72z'], ['K', B(54, 32, 3.5)], ['L', 'M38 60Q50 68 68 58M50 90V78']],
  simpang: () => [['T', 'M36-6H84q6 0 6 6V50q0 6-6 6H36q-6 0-6-6V0q0-6 6-6z' + [0, 1, 2, 3, 4].map((k) => P(`${18 + k * 18} 64 ${29 + k * 18} 64 ${24 + k * 24} 90 ${8 + k * 24 - 4} 90`)).join('')],
    ['K', B(62, 4, 5.5) + P('57 12 67 12 70 32 56 32')], ['L', 'M58 14L48 24M66 14L76 24M59 31L50 48M66 31L74 48']],
  listrik: () => [['T', 'M30 36H90Q114 36 118 68Q118 92 100 86L84 70H36L20 86Q2 92 2 68Q6 36 30 36z' + P('66 -4 46 18 57 18 50 34 74 12 62 12')], ['K', R(24, 50, 20, 6) + R(31, 43, 6, 20) + B(82, 56, 5) + B(96, 48, 5)]],
  kembar: () => [['T', R(20, 0, 28, 90) + R(72, 0, 28, 90) + R(44, 48, 32, 42) + R(4, 72, 112, 18)], ['K', kisi(25, 8, 2, 6, 11, 13, 7, 7) + kisi(77, 8, 2, 6, 11, 13, 7, 7) + kisi(52, 56, 2, 2, 10, 14, 6, 7)]],
  tv: () => [['T', 'M12 22H108q6 0 6 6V74q0 6-6 6H12q-6 0-6-6V28q0-6 6-6z' + R(26, 80, 12, 10) + R(82, 80, 12, 10)], ['K', R(16, 32, 66, 38) + B(98, 40, 6) + B(98, 60, 6)], ['T', B(48, 51, 14)], ['G', 'M60 22L36 0M60 22L86 0']],
  kampus: () => [['T', P('60 4 120 32 60 60 0 32') + 'M24 50L60 67L96 50V72Q60 92 24 72z' + R(106, 36, 5, 34) + B(108, 74, 7)], ['L', 'M60 32L108 40']],
  kue: () => [['T', 'M4 44L84 14Q114 22 116 44z' + R(4, 48, 112, 15) + R(4, 67, 112, 19) + B(74, 10, 12)], ['L', 'M16 75h88M30 44Q50 32 70 44'], ['G', 'M76-2q6-6 12-4']],
  rubah: () => [['T', 'M8 0L44 20H76L112 0L104 48L60 92L16 48z'], ['L', 'M28 40q12 0 20 10M92 40q-12 0-20 10M22 14l12 12M98 14l-12 12M60 20v14'], ['K', B(60, 78, 6, 5) + P('26 56 44 62 40 68') + P('94 56 76 62 80 68')]],
  kipas: () => [['T', `M${putar(60, 88, 88, 205)}A88 88 0 0 1 ${putar(60, 88, 88, 335)}L64 88H56z`], ['K', `M${putar(60, 88, 36, 212)}A36 36 0 0 1 ${putar(60, 88, 36, 328)}L${putar(60, 88, 30, 328)}A30 30 0 0 0 ${putar(60, 88, 30, 212)}z` + B(60, 28, 14)], ['L', [222, 239, 301, 318].map((a) => `M${putar(60, 88, 40, a)}L${putar(60, 88, 86, a)}`).join('')]],
  kereta: () => [['T', 'M20 20Q20 8 34 8H86Q100 8 100 20V72H20z' + R(28, 74, 14, 8) + R(78, 74, 14, 8)], ['K', R(29, 22, 26, 22) + R(65, 22, 26, 22) + B(34, 60, 5) + B(86, 60, 5)], ['G', 'M46 8L60-6L74 8M2 90L20 80M118 90L100 80M0 88H120']],
  kabuto: () => [['T', 'M20 58Q20 16 60 16Q100 16 100 58L118 78Q60 60 2 78z' + 'M50 30Q18 22 24-6Q36 12 60 18Q84 12 96-6Q102 22 70 30L60 40z'], ['K', B(60, 26, 6)], ['L', 'M42 38Q38 48 38 60M60 42V58M78 38Q82 48 82 60M12 72Q60 54 108 72'], ['G', 'M14 90Q60 70 106 90']],
  bisbol: () => [['T', B(38, 54, 34) + 'M62 80L100 4q10-8 16 4L76 88q-10 4-14-8z'], ['L', 'M16 32Q36 54 16 78M58 30Q42 54 60 78M12 44l9 0M12 64l9 0M62 42l-10 2M62 66l-10-2']],
  belanja: () => [['T', P('20 32 100 32 108 90 12 90')], ['G', 'M42 32V20a18 18 0 0 1 36 0V32'], ['K', bunga(60, 60, 18, true)]],
  parlemen: () => [['T', P('42 28 60 0 78 28') + R(42, 28, 36, 18) + R(4, 46, 112, 40) + R(0, 84, 120, 6)], ['K', kisi(10, 54, 4, 1, 9, 0, 4, 26) + kisi(79, 54, 4, 1, 9, 0, 4, 26) + 'M52 84V66a8 8 0 0 1 16 0V84z'], ['L', 'M46 36h28']],
  medis: () => [['T', B(60, 44, 44)], ['K', R(50, 16, 20, 56) + R(32, 34, 56, 20)], ['L', B(60, 44, 38)]],
  gelas: () => [['T', R(24, 26, 56, 64) + B(34, 22, 13) + B(54, 16, 15) + B(72, 22, 13)], ['L', 'M38 44V78M52 44V78M66 44V78M26 34q8 8 14 0q8 8 14 0q8 8 14 0q6 6 10 0'], ['G', 'M80 40H98Q106 40 106 48V64Q106 72 98 72H80']],
  kayu: () => [['T', B(30, 64, 26) + B(90, 64, 26) + B(60, 20, 26)], ['L', B(30, 64, 18) + B(30, 64, 9) + B(90, 64, 18) + B(90, 64, 9) + B(60, 20, 18) + B(60, 20, 9)]],
  pena: () => [['T', P('60 90 32 42 44 0 76 0 88 42')], ['K', B(60, 40, 7)], ['L', 'M60 46V88M42 10H78'], ['G', 'M4 16l16 10M0 48h18M8 80l16-10M116 16l-16 10M120 48h-18M112 80L96 70']],
  ema: () => [['T', P('2 32 60 4 118 32 118 86 2 86')], ['K', P('12 38 60 15 108 38 108 77 12 77')], ['T', bunga(60, 52, 22, false)], ['G', 'M46 10Q60-14 74 10']],
  gunbai: () => [['T', 'M60 0Q108-2 108 32Q108 60 66 60V90H54V60Q12 60 12 32Q12-2 60 0z'], ['K', B(38, 30, 13)], ['L', 'M60 2V60M82 18a13 13 0 1 0 6 20a10 10 0 0 1-6-20'], ['G', 'M66 82q20-6 26 8']],
  pesawat: () => [['T', 'M54 4q6-12 12 0V32L118 58V70L66 55V74L82 84V90L60 86L38 90V84L54 74V55L2 70V58L54 32z']],
  dango: () => [['T', B(36, 16, 14) + B(36, 42, 14) + B(36, 68, 14) + B(82, 22, 14) + B(82, 48, 14) + B(82, 74, 14)], ['G', 'M36-4V94M82 2V94'], ['L', 'M28 14q4-7 10-6M28 40q4-7 10-6M28 66q4-7 10-6M74 20q4-7 10-6M74 46q4-7 10-6M74 72q4-7 10-6']],
  kokeshi: () => [['T', B(60, 24, 28, 26) + 'M42 52H78Q88 72 82 90H38Q32 72 42 52z'], ['K', B(60, 31, 20, 16)], ['T', 'M40 26Q60 36 80 26L78 12H42z'], ['G', 'M50 34h5M65 34h5M57 41h6'], ['K', bunga(60, 71, 13, false)]],
  piramida: () => [['T', P('0 6 58 6 29 56') + P('62 6 120 6 91 56') + P('34 56 60 12 86 56') + R(22, 56, 14, 34) + R(84, 56, 14, 34) + R(0, 86, 120, 4)], ['L', 'M10 16H48M18 28H42M72 16H110M78 28H102M50 40H70']],
  mobil: () => [['T', 'M4 74V50Q6 42 18 40L32 18Q35 14 42 14H80Q86 14 90 18L104 40Q116 42 116 52V74z' + B(28, 74, 14) + B(92, 74, 14)], ['K', P('32 38 42 22 57 22 57 38') + P('64 38 64 22 80 22 91 38') + B(28, 74, 6) + B(92, 74, 6)], ['G', 'M0 90H120']],
  bukit: () => [['T', 'M0 90V72Q26 36 54 62Q82 26 120 66V90z' + B(26, 22, 13) + P('84 46 94 22 104 48') + P('98 54 108 32 118 58')], ['L', 'M10 82Q34 58 58 80M56 84Q84 52 114 78'], ['G', 'M56 18q8-8 16 0t16 0']],
} as const satisfies Record<string, Gambar>;
export type NamaMotif = keyof typeof MOTIF;

const KHAS: Readonly<Record<string, NamaMotif>> = {
  'stasiun-bata': 'stasiunBata', 'simpang-besar': 'simpang', 'kebun-binatang': 'panda', 'kota-listrik': 'listrik', 'taman-sakura': 'sakura', 'jembatan-pelangi': 'jembatan', 'pasar-ikan': 'ikan',
  'gerbang-kuil': 'lampion', 'menara-langit': 'menaraLangit', istana: 'istana', 'menara-merah': 'menaraMerah', stadion: 'stadion', 'gedung-kembar': 'kembar', 'roda-raksasa': 'roda', 'patung-anjing': 'anjing',
};
/** Kata di kalimat daerah, dari yang paling khas ke yang paling umum. Dicocokkan dari awal kata; yang pertama cocok dipakai. */
const KATA: readonly (readonly [string, NamaMotif])[] = [
  ['kucing', 'kucing'], ['rubah', 'rubah'], ['sumo', 'gunbai'], ['samurai|ronin|petugas keamanan|penjara', 'kabuto'], ['ujian SIM|jalan tol', 'mobil'], ['ujian|persalinan', 'ema'], ['bandara', 'pesawat'], ['(?<!sate di )bawah rel|Kengo', 'kereta'], ['jalan pos|Nakasendo', 'gunung'], ['hiburan yang', 'roda'],
  ['Big Sight|terbalik', 'piramida'], ['bisbol', 'bisbol'], ['boneka', 'kokeshi'], ['sate\\b|yakitori|jajanan', 'dango'], ['ramen|soba|gyoza|chanko|rebusan|monjayaki', 'ramen'], ['gitar|musik|live house|konser|idola', 'gitar'],
  ['kebun|lelang|ikan|kerang|akuarium|kolam pancing|sushi|nori', 'ikan'], ['manga|pahlawan|animasi|anime|museum asrama', 'pena'], ['kayu(?! dan)|gergaji', 'kayu'], ['permata|perhiasan|manik', 'permata'], ['bir\\b|bar\\b|minum|izakaya|malam|Kabukicho', 'gelas'],
  ['roti|kue|manisan|bistro', 'kue'], ['kopi|kafe|kedai teh|kedai mungil', 'cangkir'], ['kain|tekstil|pakaian|baju|mode\\b|vintage', 'kimono'], ['buku|koran|penyair|sastrawan', 'buku'], ['koleksi|Akihabara', 'listrik'], ['kari\\b', 'ramen'], ['teater|geisha|tari|Kagurazaka', 'kipas'], ['sakura', 'sakura'],
  ['bunga|plum|hydrangea|mawar|ginkgo', 'bunga'], ['kapal|feri|dermaga|perahu|pelabuhan', 'kapal'], ['TV|antena', 'tv'], ['parlemen|kementerian|kedutaan|tamu negara|balai distrik', 'parlemen'], ['istana', 'istana'], ['rumah sakit', 'medis'],
  ['gerbang (merah|besar|berukir)|Hachiman', 'torii'], ['kuil|altar|balairung', 'pagoda'], ['kampus|universitas|mahasiswa|sekolah', 'kampus'], ['jembatan|sungai|kanal|tanggul|saluran air', 'sungai'], ['trem|kereta|jalur|transit|shinkansen|peron|stasiun (kecil|sederhana|mungil)', 'kereta'],
  ['belanja|butik|toserba|toko|mal\\b|grosir|arkade|pasar', 'belanja'], ['makan|warung|masakan|kuliner|dapur', 'ramen'], ['Fuji|makam kuno', 'gunung'], ['taman|rindang|hutan|zelkova', 'pohon'], ['bukit|tebing|lereng|lembah|galeri|museum', 'bukit'], ['menara|kantor|gedung|apartemen|bank|bursa|hotel|bisnis|tersibuk|rumah susun|pabrik', 'kota'],
];
export const motifUntuk = (s: { readonly district: string; readonly landmark?: string }): NamaMotif =>
  (s.landmark && KHAS[s.landmark]) || KATA.find(([kata]) => new RegExp(`\\b(?:${kata})`, 'i').test(s.district))?.[1] || 'rumah';
