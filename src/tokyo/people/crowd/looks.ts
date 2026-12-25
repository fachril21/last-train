import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Ring, egg, loft, paint, place } from '../loft.ts';

export const KINDS = ['kantoran', 'kota', 'pelajar', 'turis', 'lansia'] as const;
export type Kind = (typeof KINDS)[number];
/** Bagian tubuh, dibaca shader untuk menggerakkan titik. */
export const Limb = { Torso: 0, LegL: 1, LegR: 2, ArmL: 3, ArmR: 4, Trail: 5, Head: 6, Phone: 7, Mask: 8 } as const;
/** Sumber warna: Baked = warna tetap di geometri, sisanya dikali warna per orang. */
export const Slot = { Baked: 0, Skin: 1, Top: 2, Bottom: 3, Hair: 4, Extra: 5 } as const;

type Parts = THREE.BufferGeometry[];
type Shade = readonly [number, number];
const DARK = 0x26232b, PAPER = 0xf1ece2;
const R = (y: number, rx: number, rz = rx, x = 0, z = 0): Ring => ({ y, rx, rz, x, z });

function part(g: THREE.BufferGeometry, limb: number, slot: number, shade: Shade = [0.8, 1.05], baked = 0xffffff): THREE.BufferGeometry {
  paint(g, baked, shade);
  const n = g.getAttribute('position').count, info = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { info[i * 2] = limb; info[i * 2 + 1] = slot; }
  return g.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));
}

function head(kind: Kind, hi: boolean): Parts {
  const Y = 1.56, seg = hi ? 10 : 5, out = [part(place(egg(0.118, 0.142, 0.123, seg, hi ? 5 : 3), 0, Y, 0), Limb.Head, Slot.Skin, [0.82, 1.05])];
  const cap = (low: number, back: number): THREE.BufferGeometry => loft([R(Y - low, 0.104, 0.062, 0, -back), R(Y + 0.03, 0.129, 0.113, 0, -0.026), ...(hi ? [R(Y + 0.1, 0.113, 0.12, 0, -0.008)] : []), R(Y + (hi ? 0.152 : 0.13), hi ? 0.052 : 0.08, hi ? 0.058 : 0.09, 0, -0.012)], seg);
  if (kind === 'kota') {
    out.push(part(loft([R(Y - 0.175, 0.118, 0.073, 0, -0.058), R(Y + 0.03, 0.136, 0.113, 0, -0.03), ...(hi ? [R(Y + 0.11, 0.114, 0.12, 0, -0.008)] : []), R(Y + (hi ? 0.156 : 0.135), hi ? 0.052 : 0.08, hi ? 0.058 : 0.09, 0, -0.012)], seg), Limb.Head, Slot.Hair, [0.75, 1.35]));
  } else out.push(part(cap(0.075, 0.056), Limb.Head, Slot.Hair, [0.75, 1.4]));
  if (kind === 'turis') out.push(part(loft([R(Y + 0.066, 0.18, 0.19), R(Y + 0.082, 0.135, 0.142), R(Y + 0.178, 0.085, 0.09)], seg), Limb.Head, Slot.Extra, [0.85, 1.05]));
  if (!hi) return out;
  out.push(part(loft([R(1.38, 0.052), R(1.46, 0.048)], 6, 0, false), Limb.Head, Slot.Skin, [0.68, 0.75]), part(place(egg(0.013, 0.016, 0.015, 5, 2), 0, Y - 0.028, 0.121), Limb.Head, Slot.Skin));
  for (const s of [1, -1]) {
    out.push(part(place(egg(0.013, 0.019, 0.007, 6, 2), s * 0.044, Y - 0.002, 0.1125, 0, s * 0.35), Limb.Head, Slot.Baked, [1, 1], DARK));
    if (kind !== 'kota') out.push(part(place(egg(0.012, 0.026, 0.018, 5, 2), s * 0.118, Y - 0.01, -0.004), Limb.Head, Slot.Skin));
  }
  if (kind === 'pelajar' || kind === 'kota') out.push(part(place(loft([R(-0.05, 0.075, 0.018), R(0, 0.1, 0.03), R(0.03, 0.08, 0.024)], 7), 0, Y + 0.095, 0.088, -0.5), Limb.Head, Slot.Hair, [1, 1.35]));
  out.push(part(place(loft([R(-0.045, 0.045, 0.02), R(0, 0.075, 0.034), R(0.035, 0.062, 0.022)], 7), 0, Y - 0.058, 0.098), Limb.Mask, Slot.Baked, [0.88, 1], 0xf4f7f8));
  return out;
}

const HEM: Record<Kind, number> = { kantoran: 0.8, kota: 0.56, pelajar: 0.82, turis: 0.78, lansia: 0.84 };

function torso(kind: Kind, hi: boolean): Parts {
  const seg = hi ? 12 : 5, hem = HEM[kind], coat = kind === 'kota', out: Parts = [];
  const rings = [R(hem, coat ? 0.19 : 0.162, coat ? 0.17 : 0.128), R(0.98, 0.15, 0.115), ...(hi ? [R(1.2, 0.182, 0.13)] : []), R(1.32, 0.184, 0.12), R(1.4, 0.075, 0.068)];
  if (hi) rings.splice(3, 0, R(1.27, 0.19, 0.13));
  out.push(part(loft(rings, seg, 0.15), Limb.Torso, Slot.Top, [0.8, 1.2]));
  if (!hi) return out;
  // Bukaan depan: kemeja putih plus dasi/syal, terbaca dari jauh sebagai "orang kantoran".
  out.push(part(loft([R(1.16, 0.01, 0.008, 0, 0.131), R(1.29, 0.04, 0.014, 0, 0.12), R(1.395, 0.052, 0.03, 0, 0.055)], 6), Limb.Torso, Slot.Baked, [0.9, 1], PAPER));
  if (kind === 'kantoran' || kind === 'pelajar') out.push(part(loft([R(1.13, 0.006, 0.006, 0, 0.142), R(1.17, 0.018, 0.008, 0, 0.142), R(1.35, 0.011, 0.01, 0, 0.106)], 5), Limb.Torso, Slot.Extra));
  if (kind === 'kota' || kind === 'lansia') out.push(part(loft([R(1.345, 0.085, 0.08, 0, 0.01), R(1.375, 0.105, 0.098, 0, 0.012), R(1.42, 0.085, 0.08, 0, 0.008)], 10), Limb.Torso, Slot.Extra, [0.8, 1]));
  return out;
}

function legs(kind: Kind, hi: boolean): Parts {
  const out: Parts = [], seg = hi ? 8 : 4, bare = kind === 'kota', slot = bare ? Slot.Baked : Slot.Bottom, k = bare ? 0.8 : 1;
  for (const [limb, s] of [[Limb.LegL, 1], [Limb.LegR, -1]] as const) {
    const x = s * 0.09;
    const rings = hi ? [R(0.085, 0.05 * k, 0.056 * k, x), R(0.44, 0.06 * k, 0.064 * k, x), R(0.52, 0.064 * k, 0.068 * k, x), R(0.74, 0.082 * k, 0.09 * k, s * 0.084), R(0.92, 0.07, 0.085, s * 0.07)]
      : [R(0.06, 0.05 * k, 0.056 * k, x), R(0.47, 0.062 * k, 0.066 * k, x), R(0.9, 0.082, 0.09, s * 0.08)];
    out.push(part(loft(rings, seg, 0, false), limb, slot, [0.95, 1.1], bare ? 0x3b3440 : 0xffffff));
    const shoe = hi ? [R(0, 0.046, 0.125, x, 0.036), R(0.045, 0.047, 0.118, x, 0.034), R(0.1, 0.036, 0.05, x, -0.01)] : [R(0, 0.047, 0.125, x, 0.036), R(0.09, 0.036, 0.055, x, -0.005)];
    out.push(part(loft(shoe, hi ? 8 : 4, 0.2), limb, Slot.Baked, [0.8, 1.15], kind === 'turis' || kind === 'pelajar' ? 0xe9e4da : 0x39303a));
  }
  return out;
}

function arms(hi: boolean): Parts {
  const out: Parts = [], seg = hi ? 7 : 3;
  for (const [limb, s] of [[Limb.ArmL, 1], [Limb.ArmR, -1]] as const) {
    const rings = hi ? [R(0.865, 0.038, 0.04, s * 0.215), R(1.04, 0.046, 0.048, s * 0.21), R(1.14, 0.048, 0.05, s * 0.205), R(1.3, 0.056, 0.062, s * 0.184), R(1.375, 0.036, 0.044, s * 0.158)] : [R(0.865, 0.042, 0.044, s * 0.215), R(1.12, 0.048, 0.05, s * 0.207), R(1.35, 0.055, 0.06, s * 0.172)];
    out.push(part(loft(rings, seg, 0, hi), limb, Slot.Top, [0.85, 1.18]));
    if (hi) out.push(part(loft([R(0.765, 0.014, 0.022, s * 0.219, 0.006), R(0.815, 0.024, 0.037, s * 0.22, 0.004), R(0.87, 0.022, 0.026, s * 0.217)], 6), limb, Slot.Skin));
  }
  if (hi) out.push(part(place(loft([R(-0.065, 0.034, 0.005), R(0.065, 0.034, 0.005)], 4, 1), 0.2, 0.79, 0.04, 0.35), Limb.Phone, Slot.Baked, [1.5, 2], 0xbfe4ff));
  return out;
}

const box = (x: number, y0: number, y1: number, z: number, rx: number, rz: number, seg: number): THREE.BufferGeometry =>
  loft(seg > 6 ? [R(y0, rx * 0.86, rz * 0.8, x, z), R(y0 + 0.02, rx, rz, x, z), R(y1 - 0.025, rx, rz, x, z), R(y1, rx * 0.84, rz * 0.75, x, z)] : [R(y0, rx, rz, x, z), R(y1, rx * 0.95, rz * 0.92, x, z)], seg, 0.62);

/** Bawaan khas tiap jenis: tas kerja, tas bahu, ransel, koper beroda, tongkat. */
function luggage(kind: Kind, hi: boolean): Parts {
  const seg = hi ? 10 : 4, out: Parts = [];
  if (kind === 'kantoran') out.push(part(box(-0.222, 0.5, 0.76, 0.01, 0.036, 0.17, seg), Limb.ArmR, Slot.Extra, [0.7, 1]));
  if (kind === 'kota') {
    out.push(part(box(0.235, 0.86, 1.08, 0, 0.05, 0.13, seg), Limb.Torso, Slot.Extra, [0.8, 1.05]));
    if (hi) out.push(part(loft([R(1.05, 0.008, 0.012, 0.225, 0.06), R(1.36, 0.01, 0.016, 0.135, 0.03), R(1.385, 0.01, 0.016, 0.12, 0)], 5), Limb.Torso, Slot.Extra));
  }
  if (kind === 'pelajar') {
    out.push(part(box(0, 0.95, 1.33, -0.2, 0.14, 0.085, seg), Limb.Torso, Slot.Extra, [0.7, 1.08]));
    if (hi) for (const s of [1, -1]) out.push(part(loft([R(1.06, 0.015, 0.01, s * 0.12, 0.12), R(1.26, 0.018, 0.011, s * 0.118, 0.13), R(1.375, 0.018, 0.04, s * 0.108, 0.02)], 5), Limb.Torso, Slot.Extra));
  }
  if (kind === 'turis') {
    out.push(part(box(-0.25, 0.07, 0.66, -0.34, 0.2, 0.12, seg), Limb.Trail, Slot.Extra, [0.72, 1.1]));
    if (hi) {
      for (const y of [0.2, 0.34, 0.48]) out.push(part(box(-0.25, y, y + 0.022, -0.34, 0.206, 0.126, 8), Limb.Trail, Slot.Extra, [0.6, 0.62]));
      for (const s of [1, -1]) out.push(part(loft([R(0.64, 0.008, 0.008, -0.25 + s * 0.08, -0.34), R(0.92, 0.008, 0.008, -0.25 + s * 0.08, -0.34)], 4), Limb.Trail, Slot.Baked, [0.9, 1], 0x9a9aa6), part(place(egg(0.035, 0.035, 0.02, 7, 3), -0.25 + s * 0.13, 0.035, -0.26), Limb.Trail, Slot.Baked, [1, 1], DARK));
      out.push(part(box(-0.25, 0.9, 0.935, -0.34, 0.095, 0.014, 6), Limb.Trail, Slot.Baked, [1, 1], DARK));
    }
  }
  if (kind === 'lansia') out.push(part(loft([R(0.02, 0.013, 0.013, -0.235, 0.07), R(0.8, 0.014, 0.014, -0.235, 0.02)], hi ? 6 : 3), Limb.ArmR, Slot.Baked, [0.8, 1.1], 0x7a4f33));
  return out;
}

export function personGeometry(kind: Kind, hi: boolean): THREE.BufferGeometry {
  const parts = [...torso(kind, hi), ...head(kind, hi), ...legs(kind, hi), ...arms(hi), ...luggage(kind, hi)], merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}
