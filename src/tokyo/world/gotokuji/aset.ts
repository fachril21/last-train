import type * as THREE from 'three';
import { muatModel } from '../../seni/model.ts';
import type { Aset, NamaModel } from './bagian.ts';

const NAMA: readonly NamaModel[] = ['SM_Bangku', 'SM_Gerbang', 'SM_GerbangPintu', 'SM_MesinMinum', 'SM_PapanLipat', 'SM_Peti', 'SM_PotTanaman', 'SM_TokoBuku'];

/** Satu model gagal berarti semuanya gagal: stasiun lama lebih baik daripada stasiun yang bolong. */
export async function muatAset(): Promise<Aset> {
  const model = new Map<string, THREE.Group>(await Promise.all([
    ...NAMA.map(async (n) => [n, await muatModel(n)] as const),
    ...(['Biru', 'Krem'] as const).map(async (v) => [`SM_MesinMinum/${v.toLowerCase()}`, await muatModel('SM_MesinMinum', { gambar: { M_MesinBadan: `T_MesinBadan${v}` } })] as const),
  ]));
  return { model: (nama, varian) => (model.get(varian ? `${nama}/${varian}` : nama) ?? model.get(nama)!).clone() };
}
