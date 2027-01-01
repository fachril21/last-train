/** Kapan permainan boleh berhenti sejenak. Tanpa DOM, supaya bisa diuji. */
export type Screen = 'judul' | 'rencana' | 'main' | 'hasil';
export interface Situation { readonly screen: Screen; readonly phoneOpen: boolean; readonly paused: boolean; readonly hopping: boolean } // hopping: pintu transisi lompat stasiun sedang jalan

/** Escape mundur satu tingkat: HP, lalu jeda, lalu kembali main. */
export function onEscape(s: Situation): 'tutup-hp' | 'jeda' | 'lanjut' | null {
  if (s.screen !== 'main' || s.hopping) return null;
  return s.paused ? 'lanjut' : s.phoneOpen ? 'tutup-hp' : 'jeda';
}

/** Tab disembunyikan atau jendela kehilangan fokus. 'nanti': tunggu pintu transisi terbuka dulu. */
export function onLeave(s: Situation): 'jeda' | 'nanti' | null {
  if (s.screen !== 'main' || s.paused) return null;
  return s.hopping ? 'nanti' : 'jeda';
}

const MAX_FRAME = 0.1;
/** Detik yang boleh dijalani satu gambar. Jam browser terus jalan selama jeda, jadi selisihnya tidak boleh ikut. */
export const frameTime = (raw: number, paused: boolean): number => (paused ? 0 : Math.min(Math.max(0, raw), MAX_FRAME));
