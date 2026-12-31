import * as THREE from 'three';

/** Nilai bawaan toon(): bayangan netral agak dingin untuk lingkungan. Tokoh memakai bayangan '#4A1F3D', tepi 0.3. */
export const BAWAAN = { warna: '#ffffff', bayangan: '#3f4a66', tingkat: 2, ambang: 0.1, lembut: 0.002, kilau: 0, tepi: 0, tepiLebar: 0.24, tepiWarna: '#fff4e6' } as const;
export const GARIS = { tebal: 2.2, warna: '#0d0d0d', jauh: 40 } as const;

/** Bayangan tergelap yang mungkin (sRGB): tint pekat dari palet tetap terbaca sebagai warna, bukan hitam. */
const LANTAI = 0.52;
export function pengaliBayangan(warna: THREE.ColorRepresentation): THREE.Color {
  const c = new THREE.Color(warna).convertLinearToSRGB(), angkat = (x: number) => LANTAI + (1 - LANTAI) * x;
  return c.setRGB(angkat(c.r), angkat(c.g), angkat(c.b)).convertSRGBToLinear();
}

export const TEBAL_MAKS = 0.014; // meter: garis tidak pernah lebih gemuk dari ini di benda jauh
export const MULAI_TIPIS = 0.4; // bagian dari `jauh` tempat garis mulai menipis
/** Tebal garis dalam piksel layar 1080p pada kedalaman `jarak` meter. Rumusnya sama dengan GLSL di garis.ts. */
export function tebalGaris(jarak: number, tebal: number, jauh: number, fov: number): number {
  const meterPerPiksel = (2 * jarak * Math.tan(THREE.MathUtils.degToRad(fov / 2))) / 1080;
  return Math.min(tebal * (1 - THREE.MathUtils.smoothstep(jarak, jauh * MULAI_TIPIS, jauh)), TEBAL_MAKS / meterPerPiksel);
}
