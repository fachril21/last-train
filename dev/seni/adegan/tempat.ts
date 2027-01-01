import * as THREE from 'three';
import { muatModel } from '../model.ts';

/** Model Blender yang sudah ada di folder saat halaman dibuka. Yang belum ada diganti versi lama dari kode. */
const ADA = new Set(Object.keys(import.meta.glob('/public/model/*.glb', { query: '?url' })).map((x) => x.replace(/^.*\/|\.glb$/g, '')));
export const adaModel = (nama: string): boolean => ADA.has(nama);
export const PROPERTI = ['SM_TokoBuku', 'SM_Gerbang', 'SM_GerbangPintu', 'SM_MesinMinum', 'SM_Bangku', 'SM_PapanLipat', 'SM_PotTanaman', 'SM_Peti'] as const;
export type Properti = (typeof PROPERTI)[number];
export type Tempat = (nama: Properti, x: number, z: number, ry: number, lama: () => void, y?: number, varian?: string) => boolean;

export async function muatProperti(): Promise<ReadonlyMap<string, THREE.Group>> {
  const hasil = new Map<string, THREE.Group>();
  await Promise.all(PROPERTI.filter(adaModel).map(async (n) => { try { hasil.set(n, await muatModel(n)); if (n === 'SM_MesinMinum') for (const v of ['T_MesinBadanBiru', 'T_MesinBadanKrem']) hasil.set(v, await muatModel(n, { gambar: { M_MesinBadan: v } })); } catch (e) { console.warn(`${n} belum bisa dibuka, memakai versi lama`, e); } }));
  return hasil;
}
/** Menaruh salinan model di tempatnya, atau menjalankan versi lama. Hasilnya true bila model dipakai. */
export function buatTempat(model: ReadonlyMap<string, THREE.Group>, ke: THREE.Group): Tempat {
  return (nama, x, z, ry, lama, y = 0, varian) => {
    const m = model.get(varian ?? nama) ?? model.get(nama); if (!m) { lama(); return false; }
    const g = m.clone(); g.position.set(x, y, z); g.rotation.y = ry; ke.add(g);
    return true;
  };
}
