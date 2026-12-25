import type { Station } from '../types.ts';

/** Pembuat stasiun ringkas untuk berkas tokyo-stations-*.ts. */
export const st = (id: string, name: string, kanji: string, lat: number, lon: number, crowd: number, district: string, landmark?: string): Station =>
  ({ id, name, kanji, lat, lon, crowd, district, ...(landmark ? { landmark } : {}) });
