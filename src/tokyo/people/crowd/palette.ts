import * as THREE from 'three';
import { type Rng, mulberry32 } from '../../core/rng.ts';
import { KINDS, type Kind } from './looks.ts';

/** Data tetap per orang: indeks jenis + angka siap salin ke GPU. */
export interface Wardrobe { readonly kind: Uint8Array; readonly fixed: Float32Array; readonly phone: Uint8Array; readonly size: Float32Array }
export const FIXED = 20; // bentuk(4) kulit+masker(4) atasan(3) bawahan(3) rambut(3) bawaan(3)

const SHARE: readonly number[] = [0.32, 0.26, 0.16, 0.14, 0.12];
const SKIN = [0xf3c9a2, 0xecb88d, 0xe0a578, 0xf6d3b2, 0xb97a52, 0x8a5637];
const HAIR = [0x221c22, 0x2d2226, 0x3a2a26, 0x4d3427, 0x1b1b24, 0x7a5236], GREY = [0xb9b6b8, 0xd9d6d2, 0x8d8a90];
/** Merah menyala sengaja dihindari: itu milik Dimas. */
const CLOTHES: Record<Kind, { top: readonly number[]; bottom: readonly number[]; extra: readonly number[] }> = {
  kantoran: { top: [0x2c3654, 0x3b3e4a, 0x4b5568, 0x54483f, 0x2f4a55, 0x6b6a73], bottom: [0x2a324c, 0x373a45, 0x474f60, 0x4a4039], extra: [0x5b3a29, 0x2b2b33, 0x8a5a35, 0x3f5d7a, 0x8c2f45] },
  kota: { top: [0xd8b483, 0x8fa9b8, 0xc9788a, 0x5e7f78, 0xe3d6c3, 0x7a6a9a, 0xd19a45, 0x4e5a7a], bottom: [0x3b3440], extra: [0xf0e2cc, 0x8a4b52, 0x35586b, 0xd9a441, 0xa8b89a] },
  pelajar: { top: [0x27365c, 0x31503f, 0x5b6f9c, 0xe2ddd0, 0x3c3c4a], bottom: [0x5a6070, 0x39415a, 0x6d5f55, 0x2f3446], extra: [0x3d7a86, 0xe0a13a, 0x5d8a4e, 0x7b5ea0, 0x30303a] },
  turis: { top: [0x3fa39a, 0xf0b44c, 0x5c8fd6, 0xe88f6a, 0x9ac46a, 0xf2efe6], bottom: [0xb9a382, 0x5f7391, 0x8a8f86, 0x6a5b4c], extra: [0xf2c14e, 0x4fb3bf, 0xe68aa0, 0x8ea2c9, 0xdfe3e6] },
  lansia: { top: [0x7d8f74, 0xa08b74, 0x8d7f9c, 0x6f8796, 0xb5a78f], bottom: [0x5a5550, 0x6b6460, 0x4b5058], extra: [0xc9b28e, 0x9c6b5a, 0x738aa0] },
};

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;

export function dress(count: number, seed: number): Wardrobe {
  const rng = mulberry32(seed ^ 0x51ab), kind = new Uint8Array(count), fixed = new Float32Array(count * FIXED), phone = new Uint8Array(count), size = new Float32Array(count), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    let r = rng(), k = 0;
    while (k < SHARE.length - 1 && r > SHARE[k]!) r -= SHARE[k++]!;
    const name = KINDS[k]!, wear = CLOTHES[name], base = { kantoran: 1.0, kota: 0.94, pelajar: 0.95, turis: 1.01, lansia: 0.92 }[name];
    kind[i] = k; phone[i] = name !== 'lansia' && rng() < 0.42 ? 1 : 0;
    const height = (size[i] = base * (0.93 + rng() * 0.14)), swing = { kantoran: 0.35, kota: 1, pelajar: 1, turis: -1, lansia: 0.3 }[name];
    const o = i * FIXED, colour = (at: number, hex: number, vary: number) => { c.setHex(hex).multiplyScalar(1 - vary / 2 + rng() * vary); fixed.set([c.r, c.g, c.b], o + at); };
    fixed.set([height, 0.94 + rng() * 0.2, name === 'lansia' ? 0.16 + rng() * 0.14 : 0, swing], o);
    colour(4, pick(rng, SKIN), 0.1);
    fixed[o + 7] = rng() < 0.22 ? 1 : 0;
    colour(8, pick(rng, wear.top), 0.25);
    colour(11, pick(rng, wear.bottom), 0.25);
    colour(14, name === 'lansia' ? pick(rng, GREY) : pick(rng, HAIR), 0.2);
    colour(17, pick(rng, wear.extra), 0.2);
  }
  return { kind, fixed, phone, size };
}
