import type { Pandang } from './lihat.ts';

/** Satu gambar: tempat pemain yang terlihat dan yang dihitung aturan. */
export interface Contoh { readonly t: number; readonly dt: number; readonly laju: number; readonly aturan: number; readonly x: number; readonly z: number; readonly badan: number; readonly kamera: Kamera }
/** Letak kamera dan pemain, benda padat yang memuat kamera, dan bagian badan atas yang tampak (null = tidak diukur di gambar ini). */
export interface Kamera { readonly x: number; readonly y: number; readonly z: number; readonly lantai: number; readonly dalam: string | null; readonly tampak: Pandang | null }

const DETIK = 1000, TETAP = 0.02, MIN_LAJU = 0.5, KEDIP = 0.05;

/** Naik turunnya laju di layar, persen, selama detik terakhir yang laju aturannya tetap. null = sedang tidak melaju tetap. */
export function riak(contoh: readonly Contoh[]): number | null {
  const akhir = contoh.at(-1);
  if (!akhir || akhir.aturan < MIN_LAJU) return null;
  const mulai = contoh.findLastIndex((c) => Math.abs(c.aturan - akhir.aturan) > TETAP * akhir.aturan) + 1;
  // Laju di layar boleh terlambat sedikit, jadi awal lari yang tetap dibuang dulu.
  const tetap = contoh.slice(mulai).filter((c) => c.t > akhir.t - DETIK && c.t > contoh[mulai]!.t + DETIK * 0.2 && c.dt < KEDIP);
  if (tetap.length < 10) return null;
  const laju = tetap.map((c) => c.laju);
  return ((Math.max(...laju) - Math.min(...laju)) / akhir.aturan) * 100;
}
