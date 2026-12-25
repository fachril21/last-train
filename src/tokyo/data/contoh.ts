import type { Line, Station } from '../types.ts';

/** Data kecil untuk halaman uji dan tes, bukan untuk game. */
const s = (id: string, name: string, kanji: string, lat: number, lon: number, crowd: number): Station => ({ id, name, kanji, lat, lon, crowd, district: 'Contoh' });
export const CONTOH_STATIONS: readonly Station[] = [
  s('shinjuku', 'Shinjuku', '新宿', 35.6896, 139.7006, 1), s('yoyogi', 'Yoyogi', '代々木', 35.683, 139.702, 0.4), s('harajuku', 'Harajuku', '原宿', 35.6702, 139.7027, 0.7),
  s('shibuya', 'Shibuya', '渋谷', 35.658, 139.7016, 1), s('ebisu', 'Ebisu', '恵比寿', 35.6467, 139.7101, 0.6), s('omotesando', 'Omotesando', '表参道', 35.6652, 139.7123, 0.7), s('aoyama', 'Aoyama', '青山', 35.6727, 139.7241, 0.3),
];
const line = (id: string, letter: string, color: string, stops: string[], underground: boolean, extra: Partial<Line> = {}): Line =>
  ({ id, letter, name: `Jalur ${letter}`, color, pattern: 'polos', stops, loop: false, underground, headway: 5, ...extra });
export const CONTOH_LINES: readonly Line[] = [
  line('hijau', 'L', '#58b947', ['shinjuku', 'yoyogi', 'harajuku', 'shibuya', 'ebisu'], false, { rapidStops: ['shinjuku', 'shibuya', 'ebisu'], rapidHeadway: 9 }),
  line('jingga', 'G', '#f39a2d', ['shibuya', 'omotesando', 'aoyama'], true),
  line('ungu', 'Z', '#8b6fc0', ['shinjuku', 'shibuya', 'omotesando'], true),
  line('biru', 'T', '#2f8fd0', ['shinjuku', 'shibuya'], false),
];
