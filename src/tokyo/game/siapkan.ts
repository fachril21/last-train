import type * as THREE from 'three';
import type { City } from '../core/city.ts';
import { TOON_STATION } from './place.ts';
import type { Stage } from './stage.ts';

const NOON = 43_200;
/** Pekerjaan berat di belakang layar judul: shader stasiun biasa dulu, baru Gotokuji. */
export async function siapkan(renderer: THREE.WebGLRenderer, stage: Stage, city: City, isPaused: () => boolean): Promise<void> {
  /** Satu gambar layar di antara dua potong pekerjaan. Selama game dijeda ikut berhenti: gambar terakhir harus tetap di layar. */
  const jeda = async (): Promise<void> => { do await new Promise<void>((done) => { requestAnimationFrame(() => setTimeout(done)); }); while (isPaused()); };
  await stage.prewarm(renderer, jeda);
  await siapkanGotokuji(renderer, stage, city, jeda);
}

/** Gotokuji bergaya baru dan tokoh utamanya, di belakang layar. Selama belum siap, atau kalau gagal, stasiun lama yang dipakai. */
async function siapkanGotokuji(renderer: THREE.WebGLRenderer, stage: Stage, city: City, jeda: () => Promise<void>): Promise<void> {
  try {
    const { muatGotokuji } = await import('../world/gotokuji/index.ts'), toon = await muatGotokuji(city.plan(TOON_STATION), NOON, jeda);
    await stage.upload(renderer, toon, jeda);
    stage.adopt(toon);
  } catch (e) { console.warn('Gotokuji bergaya baru gagal disiapkan, stasiun lama yang dipakai.', e); }
}
