import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Ring, egg, loft, paint, place } from './loft.ts';

/** Urutan tulang = indeks kulit. Posisi dunia pada pose berdiri; kiri = +x karena menghadap +z. */
export const BONES = {
  hips: [0, 0.9, 0], chest: [0, 1.08, -0.005], head: [0, 1.43, 0.0],
  armL: [0.185, 1.355, -0.01], foreL: [0.215, 1.1, -0.01], armR: [-0.185, 1.355, -0.01], foreR: [-0.215, 1.1, -0.01],
  thighL: [0.088, 0.87, 0], shinL: [0.092, 0.47, 0], footL: [0.094, 0.08, 0], thighR: [-0.088, 0.87, 0], shinR: [-0.092, 0.47, 0], footR: [-0.094, 0.08, 0],
} as const;
export type BoneName = keyof typeof BONES;
export const BONE_NAMES = Object.keys(BONES) as BoneName[];
export const PARENT: Partial<Record<BoneName, BoneName>> = {
  chest: 'hips', head: 'chest', armL: 'chest', foreL: 'armL', armR: 'chest', foreR: 'armR',
  thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR',
};

const RED = 0xd8402f, RED_DARK = 0xa92b22, SKIN = 0xf8c9a0, HAIR = 0x2a2026, TROUSER = 0x34405f, CREAM = 0xf5ead6, PACK = 0x2f6f73, PACK_LIGHT = 0xe7b04a, WHITE = 0xf7f4ee, INK = 0x241c22;
type Parts = THREE.BufferGeometry[];

/** Titik di atas pita [y-w, y+w] ikut tulang atas, di bawahnya tulang bawah, di tengah campuran. */
function skin(g: THREE.BufferGeometry, upper: BoneName, lower: BoneName = upper, y = 0, w = 0.05): THREE.BufferGeometry {
  const p = g.getAttribute('position'), idx = new Uint16Array(p.count * 4), wgt = new Float32Array(p.count * 4);
  const a = BONE_NAMES.indexOf(upper), b = BONE_NAMES.indexOf(lower);
  for (let i = 0; i < p.count; i++) {
    const t = upper === lower ? 1 : THREE.MathUtils.smoothstep(p.getY(i), y - w, y + w);
    idx.set([a, b, 0, 0], i * 4);
    wgt.set([t, 1 - t, 0, 0], i * 4);
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
  return g;
}

const R = (y: number, rx: number, rz = rx, x = 0, z = 0): Ring => ({ y, rx, rz, x, z });

function torso(): Parts {
  const jacket = loft([R(0.83, 0.15, 0.118), R(0.845, 0.166, 0.13), R(0.88, 0.17, 0.132), R(0.89, 0.163, 0.126), R(0.98, 0.168, 0.128), R(1.1, 0.182, 0.134), R(1.22, 0.197, 0.137), R(1.31, 0.196, 0.128), R(1.36, 0.172, 0.112), R(1.392, 0.118, 0.092), R(1.415, 0.072, 0.07)], 18, 0.18);
  const hem = loft([R(0.822, 0.164, 0.129), R(0.832, 0.173, 0.137), R(0.872, 0.174, 0.138), R(0.882, 0.166, 0.131)], 18, 0.18);
  const zip = loft([R(0.85, 0.007, 0.006, 0, 0.133), R(1.1, 0.007, 0.007, 0, 0.133), R(1.24, 0.007, 0.006, 0, 0.133)], 5);
  const shirt = loft([R(1.2, 0.012, 0.01, 0, 0.135), R(1.29, 0.05, 0.014, 0, 0.126), R(1.36, 0.066, 0.03, 0, 0.092), R(1.405, 0.056, 0.05, 0, 0.03)], 9);
  const parts = [paint(jacket, RED, [0.74, 1.08]), paint(hem, RED_DARK, [0.8, 1]), paint(zip, CREAM), paint(shirt, WHITE)];
  for (const s of [1, -1]) {
    parts.push(paint(place(loft([R(-0.055, 0.02, 0.016), R(0, 0.034, 0.02), R(0.06, 0.022, 0.016)], 8), s * 0.078, 1.385, 0.07, -0.75, 0, s * 0.6), RED, [0.9, 1.15]));
    parts.push(paint(place(loft([R(-0.05, 0.007, 0.006), R(0.05, 0.007, 0.006)], 5), s * 0.105, 0.965, 0.122, 0, 0, -s * 0.35), RED_DARK));
    parts.push(paint(strap(s), PACK, [0.8, 1.1]));
  }
  return parts.map((g) => skin(g, 'chest', 'hips', 1.0, 0.1));
}

/** Tali ransel: melengkung dari dada ke atas bahu. */
function strap(s: number): THREE.BufferGeometry {
  return loft([R(1.04, 0.017, 0.011, s * 0.128, 0.122), R(1.14, 0.019, 0.011, s * 0.122, 0.135), R(1.25, 0.021, 0.012, s * 0.118, 0.133), R(1.33, 0.022, 0.018, s * 0.112, 0.105), R(1.39, 0.022, 0.042, s * 0.105, 0.03), R(1.402, 0.021, 0.04, s * 0.1, -0.05)], 7, 0.4);
}

function backpack(): Parts {
  const body = loft([R(0.93, 0.115, 0.05, 0, -0.205), R(0.945, 0.142, 0.078, 0, -0.21), R(1.05, 0.15, 0.092, 0, -0.215), R(1.2, 0.146, 0.086, 0, -0.208), R(1.3, 0.128, 0.07, 0, -0.198), R(1.35, 0.09, 0.045, 0, -0.188)], 14, 0.45);
  const pocket = loft([R(0.96, 0.088, 0.02, 0, -0.29), R(0.975, 0.102, 0.032, 0, -0.295), R(1.07, 0.103, 0.034, 0, -0.297), R(1.1, 0.088, 0.018, 0, -0.29)], 12, 0.5);
  const flap = loft([R(1.155, 0.13, 0.02, 0, -0.287), R(1.165, 0.137, 0.03, 0, -0.282), R(1.185, 0.13, 0.026, 0, -0.272)], 10, 0.4);
  const handle = place(new THREE.TorusGeometry(0.03, 0.008, 5, 8, Math.PI), 0, 1.345, -0.185);
  handle.deleteAttribute('uv');
  const tag = place(egg(0.021, 0.021, 0.008, 10, 4), 0.055, 1.035, -0.333), tagDot = place(egg(0.01, 0.01, 0.006, 8, 3), 0.055, 1.035, -0.341);
  const bottle = loft([R(0.96, 0.024, 0.024, -0.168, -0.2), R(0.97, 0.029, 0.029, -0.168, -0.2), R(1.1, 0.029, 0.029, -0.168, -0.2), R(1.125, 0.014, 0.014, -0.168, -0.2), R(1.145, 0.014, 0.014, -0.168, -0.2)], 8);
  return [paint(body, PACK, [0.68, 1.12]), paint(pocket, PACK, [0.85, 1.25]), paint(flap, PACK_LIGHT, [0.85, 1.05]), paint(handle, PACK), paint(tag, WHITE), paint(tagDot, RED), paint(bottle, 0xbfe3ea)].map((g) => skin(g, 'chest'));
}

function head(): Parts {
  const Y = 1.565;
  const neck = loft([R(1.385, 0.056, 0.056), R(1.43, 0.05, 0.052), R(1.48, 0.052, 0.056)], 10);
  const skull = loft([R(Y - 0.137, 0.036, 0.034, 0, 0.03), R(Y - 0.127, 0.062, 0.062, 0, 0.022), R(Y - 0.1, 0.088, 0.092, 0, 0.012), R(Y - 0.055, 0.108, 0.113, 0, 0.004), R(Y, 0.117, 0.122), R(Y + 0.055, 0.112, 0.118, 0, -0.002), R(Y + 0.1, 0.085, 0.092, 0, -0.004), R(Y + 0.127, 0.045, 0.05, 0, -0.004)], 18);
  const parts: Parts = [paint(neck, SKIN, [0.7, 0.8]), paint(skull, SKIN, [0.96, 1.06]), paint(place(egg(0.014, 0.017, 0.016, 8, 4), 0, Y - 0.033, 0.122), SKIN, [0.9, 1.02])];
  parts.push(paint(smile(Y), 0xb5604c));
  for (const s of [1, -1]) {
    parts.push(paint(place(egg(0.013, 0.019, 0.007, 9, 5), s * 0.045, Y - 0.006, 0.1115, 0, s * 0.35), INK, [1, 1]));
    parts.push(paint(place(egg(0.0045, 0.0045, 0.003, 6, 3), s * 0.045 + 0.005, Y + 0.002, 0.119), WHITE, [1, 1]));
    parts.push(paint(place(egg(0.022, 0.0055, 0.006, 8, 3), s * 0.047, Y + 0.037, 0.109, 0, s * 0.35, s * 0.1), HAIR));
    parts.push(paint(place(egg(0.02, 0.012, 0.004, 8, 3), s * 0.07, Y - 0.048, 0.0955, 0, s * 0.6), 0xec9a7c));
    parts.push(paint(place(egg(0.013, 0.027, 0.019, 8, 5), s * 0.118, Y - 0.012, -0.004), SKIN, [0.8, 1]));
  }
  // Kepala sedikit diperbesar: wajah dan rambut tetap terbaca dari kamera 7 meter.
  return [...parts, ...hair(Y)].map((g) => skin(place(g.translate(0, -1.43, 0).scale(1.13, 1.13, 1.13), 0, 1.425, 0.004), 'head'));
}

/** Senyum tipis: pita kecil yang ujungnya naik. */
function smile(Y: number): THREE.BufferGeometry {
  const g = place(egg(0.034, 0.0055, 0.006, 11, 3), 0, Y - 0.082, 0.1045), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.034; p.setY(i, p.getY(i) + x * x * 0.013); p.setZ(i, p.getZ(i) - x * x * 0.006); }
  return g;
}

function hair(Y: number): Parts {
  const cap = loft([R(Y - 0.085, 0.082, 0.045, 0, -0.06), R(Y - 0.06, 0.1, 0.07, 0, -0.057), R(Y - 0.01, 0.122, 0.096, 0, -0.042), R(Y + 0.045, 0.128, 0.115, 0, -0.02), R(Y + 0.09, 0.119, 0.127, 0, -0.002), R(Y + 0.13, 0.09, 0.1, 0, -0.004), R(Y + 0.152, 0.045, 0.052, 0, -0.01)], 18);
  const lock = (x: number, y: number, z: number, len: number, w: number, rx: number, rz: number) =>
    place(loft([R(-len, 0.005, 0.004), R(-len * 0.55, w * 0.75, w * 0.4), R(0, w, w * 0.6), R(len * 0.35, w * 0.6, w * 0.5)], 7), x, y, z, rx, 0, rz);
  const fringe = [lock(-0.062, Y + 0.088, 0.09, 0.056, 0.032, -0.3, -0.35), lock(-0.018, Y + 0.1, 0.106, 0.062, 0.034, -0.3, -0.22), lock(0.03, Y + 0.102, 0.103, 0.06, 0.034, -0.3, 0.28), lock(0.072, Y + 0.085, 0.082, 0.054, 0.03, -0.25, 0.5)];
  const sides = [1, -1].map((s) => lock(s * 0.115, Y + 0.03, 0.035, 0.06, 0.025, 0, s * -0.08));
  const crown = [lock(0.015, Y + 0.155, -0.02, 0.035, 0.026, 2.5, 0.2), lock(-0.035, Y + 0.145, -0.05, 0.035, 0.026, 2.1, -0.3), lock(0.05, Y + 0.135, -0.055, 0.032, 0.026, 2.0, 0.5)];
  const nape = [-0.05, 0, 0.05].map((x) => lock(x, Y - 0.06, -0.088, 0.045, 0.028, 0.12, x * 2));
  return [paint(cap, HAIR, [0.8, 1.7]), ...[...fringe, ...sides, ...crown].map((g) => paint(g, HAIR, [1, 1.7])), ...nape.map((g) => paint(g, HAIR, [0.75, 0.95]))];
}

function limbs(): Parts {
  const parts: Parts = [];
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const arm = `arm${side}` as const, fore = `fore${side}` as const, thigh = `thigh${side}` as const, shin = `shin${side}` as const, foot = `foot${side}` as const;
    const sleeve = loft([R(0.87, 0.034, 0.036, s * 0.225), R(0.885, 0.042, 0.044, s * 0.224), R(0.98, 0.046, 0.048, s * 0.22), R(1.06, 0.049, 0.051, s * 0.216), R(1.12, 0.05, 0.052, s * 0.212), R(1.22, 0.056, 0.06, s * 0.203), R(1.31, 0.061, 0.068, s * 0.188), R(1.355, 0.053, 0.062, s * 0.172), R(1.385, 0.032, 0.042, s * 0.152)], 12);
    const cuff = loft([R(0.858, 0.034, 0.036, s * 0.226), R(0.866, 0.041, 0.043, s * 0.226), R(0.892, 0.042, 0.044, s * 0.225), R(0.9, 0.038, 0.04, s * 0.225)], 10);
    const hand = loft([R(0.762, 0.012, 0.02, s * 0.228, 0.008), R(0.78, 0.02, 0.034, s * 0.229, 0.006), R(0.82, 0.024, 0.039, s * 0.23, 0.003), R(0.868, 0.022, 0.027, s * 0.227)], 9);
    const thumb = place(egg(0.011, 0.026, 0.012, 6, 4), s * 0.215, 0.822, 0.04, -0.35);
    parts.push(...[paint(sleeve, RED, [0.72, 1.06]), paint(cuff, RED_DARK), paint(hand, SKIN), paint(thumb, SKIN)].map((g) => skin(g, arm, fore, 1.1, 0.045)));
    const leg = loft([R(0.095, 0.05, 0.056, s * 0.094, -0.004), R(0.11, 0.057, 0.063, s * 0.094, -0.004), R(0.25, 0.058, 0.064, s * 0.093, -0.006), R(0.42, 0.063, 0.067, s * 0.092), R(0.5, 0.067, 0.071, s * 0.091, 0.002), R(0.65, 0.076, 0.082, s * 0.088), R(0.8, 0.084, 0.098, s * 0.082), R(0.9, 0.078, 0.1, s * 0.075), R(0.94, 0.05, 0.07, s * 0.06)], 12);
    const cuffLeg = loft([R(0.082, 0.052, 0.058, s * 0.094, -0.004), R(0.09, 0.06, 0.066, s * 0.094, -0.004), R(0.122, 0.061, 0.067, s * 0.094, -0.004), R(0.128, 0.055, 0.061, s * 0.094, -0.004)], 12);
    parts.push(...[paint(leg, TROUSER, [0.95, 0.85]), paint(cuffLeg, 0x4a587c)].map((g) => skin(g, thigh, shin, 0.47, 0.055)));
    parts.push(...shoe(s).map((g) => skin(g, foot)));
  }
  return parts;
}

function shoe(s: number): Parts {
  const x = s * 0.097;
  const sole = loft([R(0, 0.046, 0.128, x, 0.042), R(0.006, 0.052, 0.136, x, 0.042), R(0.026, 0.053, 0.136, x, 0.042), R(0.033, 0.048, 0.13, x, 0.042)], 14, 0.25);
  const upper = loft([R(0.028, 0.047, 0.126, x, 0.041), R(0.05, 0.046, 0.115, x, 0.034), R(0.075, 0.041, 0.085, x, 0.012), R(0.1, 0.037, 0.058, x, -0.012), R(0.125, 0.034, 0.046, x, -0.018)], 14, 0.15);
  const toe = place(egg(0.04, 0.022, 0.036, 9, 4), x, 0.036, 0.135), lace = place(egg(0.021, 0.01, 0.04, 7, 3), x, 0.079, 0.068, 0.5);
  return [paint(sole, WHITE, [0.75, 1]), paint(upper, 0xf0b23c, [0.85, 1.05]), paint(toe, WHITE), paint(lace, WHITE)];
}

export function dimasGeometry(): THREE.BufferGeometry {
  const parts = [...torso(), ...backpack(), ...head(), ...limbs()], merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}
