import type * as THREE from 'three';
import type { StationPlan } from '../../types.ts';

/** Model yang sudah dimuat. Tiap panggilan memberi salinan yang berbagi geometri dan bahan. */
export interface Aset { model(nama: NamaModel, varian?: 'biru' | 'krem'): THREE.Group }
export type NamaModel = 'SM_Bangku' | 'SM_Gerbang' | 'SM_GerbangPintu' | 'SM_MesinMinum' | 'SM_PapanLipat' | 'SM_Peti' | 'SM_PotTanaman' | 'SM_TokoBuku';

/** Keadaan yang dibutuhkan bagian stasiun tiap gambar. */
export interface Pandangan { readonly kamera: THREE.Vector3; readonly dariAtas: boolean; readonly dt: number }
/** Satu bagian stasiun Gotokuji. Pembuatnya: `(plan: StationPlan, aset: Aset) => Bagian`, sinkron, di bawah 60 ms. */
export interface Bagian {
  readonly group: THREE.Group;
  /** Sembunyikan yang tidak perlu digambar atau yang menutupi pemain. */
  lihat?(p: Pandangan): void;
  /** Lampu dan warna menurut jam (detik sejak 00:00). */
  waktu?(time: number): void;
  /** Hanya melepas yang dibuat sendiri: bahan `polos`/`pijar`, tekstur `lukis.ts`, dan isi `Aset` dipakai bersama. */
  dispose(): void;
}
export type BuatBagian = (plan: StationPlan, aset: Aset) => Bagian;
