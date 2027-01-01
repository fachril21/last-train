import type { ResultView } from '../model.ts';

/** Kalimat di bawah jam tiba. Dibulatkan sama dengan `shareText`. */
export function selisih(v: Pick<ResultView, 'lost' | 'won' | 'arrive' | 'target' | 'summary'>): string {
  if (v.lost) return v.summary;
  const menit = Math.round(Math.abs(v.target - v.arrive) / 60);
  if (v.won) return menit ? `${menit} menit sebelum janji` : 'Pas di jam janji';
  return `${menit ? `${menit} menit` : 'Kurang dari semenit'} lewat dari janji`;
}

/** Letak satu jam di garis waktu, 0 sampai 1. Kedua rute memakai sumbu yang sama. */
export function sumbu(v: { readonly start: number; readonly arrive: number; readonly target: number; readonly best: number }): (time: number) => number {
  const lama = Math.max(v.arrive, v.target, v.best, v.start + 60) - v.start;
  return (time) => Math.min(1, Math.max(0, (time - v.start) / lama));
}

export const catatanKosong = (v: Pick<ResultView, 'lost' | 'arrive' | 'best'>): string => (!v.lost && v.arrive - v.best < 60 ? 'Nggak ada menit yang terbuang.' : 'Nggak ada catatan menit yang hilang.');
