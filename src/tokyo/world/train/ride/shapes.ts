import { Mesher, type Paint } from '../builder.ts';
import { TUNNEL_TOP } from './clear.ts';

const p = (color: number, part = 0, extra = 0): Paint => ({ color, tint: part, glow: extra });
const raw = () => new Mesher(false);

/** Kotak satuan: alas di tengah, tinggi 1. */
export const unitBox = () => raw().box(-0.5, 0.5, 0, 1, -0.5, 0.5, p(0xffffff), 'xXYzZ');

/** Gedung depan: badan satuan + bagian meter yang ditempel shader menurut nomornya. Sisi depan = +x. */
export function shopBuilding(): Mesher {
  const m = unitBox();
  const blade = p(0xffffff, 1), band = p(0xffffff, 2), board = p(0xffffff, 3), gear = p(0x9a9c9a, 4), slab = p(0xffffff, 5);
  const flat = [0, 0, 0, 0, 0, 0, 0, 0];
  m.quad([0.15, 0, 0.12], [1.15, 0, 0.12], [1.15, 6.4, 0.12], [0.15, 6.4, 0.12], blade).quad([1.15, 0, -0.12], [0.15, 0, -0.12], [0.15, 6.4, -0.12], [1.15, 6.4, -0.12], blade);
  m.quad([1.15, 0, 0.12], [1.15, 0, -0.12], [1.15, 6.4, -0.12], [1.15, 6.4, 0.12], blade, flat);
  m.quad([0.3, 0, 0.5], [0.3, 0, -0.5], [0.3, 1.25, -0.5], [0.3, 1.25, 0.5], band).quad([0, 1.25, 0.5], [0.3, 1.25, 0.5], [0.3, 1.25, -0.5], [0, 1.25, -0.5], band, flat);
  m.quad([0, 1, 3.4], [0, 1, -3.4], [0, 4.2, -3.4], [0, 4.2, 3.4], board).quad([-0.04, 1, -3.4], [-0.04, 1, 3.4], [-0.04, 4.2, 3.4], [-0.04, 4.2, -3.4], { ...board, color: 0x555555 });
  for (const z of [-2.6, 0, 2.6]) m.box(-0.9, -0.05, 0, 3.8, z - 0.08, z + 0.08, { ...board, color: 0x555555 }, 'xzZ');
  m.box(-2.4, 0.2, 0, 2.5, -1.6, 0.9, gear, 'xXYzZ').box(-1.2, 0, 0, 1.1, 1.6, 2.7, p(0xc8ccce, 4), 'xXYzZ').box(1.2, 2.1, 0, 0.9, -0.2, 1.1, p(0xb4b8ba, 4), 'xXYzZ');
  m.tube([-1.8, 2.5, 0.2], [-1.8, 3.9, 0.2], 0.62, 7, p(0xd8cdb4, 4), 0.62, true).tube([-0.4, 2.5, -1], [-0.4, 6.5, -1], 0.05, 3, gear);
  for (let k = 1; k <= 9; k++) m.box(0, 0.95, k * 3.1, k * 3.1 + 1.0, -0.5, 0.5, slab, 'XyzZ');
  return m;
}

export function house(): Mesher {
  const wallPaint = p(0xffffff), roof = p(0xffffff, 1), m = raw().box(-0.5, 0.5, 0, 0.72, -0.5, 0.5, wallPaint, 'xXzZ');
  const e = 0.58, z = 0.57;
  m.quad([-e, 0.68, z], [0, 1.02, z], [0, 1.02, -z], [-e, 0.68, -z], roof).quad([0, 1.02, z], [e, 0.68, z], [e, 0.68, -z], [0, 1.02, -z], roof);
  for (const s of [-1, 1]) m.quad([-0.5 * s, 0.72, 0.5 * s], [0.5 * s, 0.72, 0.5 * s], [0, 1.0, 0.5 * s], [0, 1.0, 0.5 * s], wallPaint);
  return m.box(0.1, 0.24, 0.2, 0.24, 0.5, 0.62, roof, 'xXYzZ');
}

export const DECK_X = 7.4, DECK_Y = -1.2, GROUND_Y = -7, FAR = 640;
export function ground(): Mesher {
  const m = raw(), z0 = 32 - FAR, z1 = 32 + FAR;
  for (const [a, b] of [[-900, -7.4], [7.4, 900]] as const) for (let z = z0; z < z1; z += 16) m.quad([a, GROUND_Y, z + 16], [b, GROUND_Y, z + 16], [b, GROUND_Y, z], [a, GROUND_Y, z], p(0xffffff, 0)); // dipotong-potong karena tanah naik ke stasiun
  m.quad([-DECK_X, DECK_Y, z1], [DECK_X, DECK_Y, z1], [DECK_X, DECK_Y, z0], [-DECK_X, DECK_Y, z0], p(0xffffff, 1));
  for (const s of [-1, 1]) m.box(s > 0 ? DECK_X : -DECK_X - 0.25, s > 0 ? DECK_X + 0.25 : -DECK_X, GROUND_Y, 0.05, z0, z1, p(0xffffff, 2), 'xXY');
  for (const t of [-4.2, 0, 4.2]) for (const s of [-0.55, 0.55]) m.box(t + s - 0.035, t + s + 0.035, DECK_Y, -1.05, z0, z1, p(0xffffff, 3), 'xXY');
  return m;
}

export const POLE_STEP = 40;
/** Gerbang kawat listrik + kawat sepanjang satu bentang. */
export function portal(): Mesher {
  const m = raw(), steel = p(0x8a9290), wire = p(0x2a2d31), clay = p(0x8a4a2c);
  for (const s of [-1, 1]) {
    m.box(s * 6.7 - 0.13, s * 6.7 + 0.13, DECK_Y, 6.1, -0.13, 0.13, steel, 'xXzZ').box(s * 6.7 - 0.3, s * 6.7 + 0.3, DECK_Y, -0.7, -0.3, 0.3, p(0x9a988f), 'xXYzZ');
    m.box(s * 6.7 - 0.02, s * 6.7 + 0.02, 5.9, 5.94, 0, POLE_STEP, wire, 'xy').box(s * 6.4 - 0.05, s * 6.4 + 0.05, 1.2, 1.7, -0.02, 0.02, p(0xe8d23a), 'zZ');
  }
  m.box(-6.7, 6.7, 5.3, 5.42, -0.06, 0.06, steel).box(-6.7, 6.7, 5.92, 6.02, -0.06, 0.06, steel);
  for (let i = 0; i < 11; i++) { const x = -6.7 + i * 1.22; m.tube([x, i % 2 ? 5.95 : 5.36, 0], [x + 1.22, i % 2 ? 5.36 : 5.95, 0], 0.035, 3, steel); }
  for (const t of [-4.2, 0, 4.2]) {
    m.tube([t, 5.3, 0], [t, 4.95, 0], 0.07, 5, clay).tube([t + 1.1, 5.3, 0], [t, 4.12, 0], 0.03, 3, steel);
    m.box(t - 0.012, t + 0.012, 4.05, 4.075, 0, POLE_STEP, wire, 'xXy');
    const sag = (f: number) => 4.95 - 0.62 * 4 * f * (1 - f);
    for (let i = 0; i < 8; i++) {
      const a = i / 8, b = (i + 1) / 8;
      m.quad([t, sag(a), a * POLE_STEP], [t, sag(b), b * POLE_STEP], [t, sag(b) + 0.03, b * POLE_STEP], [t, sag(a) + 0.03, a * POLE_STEP], wire);
      m.quad([t, sag(b), b * POLE_STEP], [t, sag(a), a * POLE_STEP], [t, sag(a) + 0.03, a * POLE_STEP], [t, sag(b) + 0.03, b * POLE_STEP], wire);
      m.box(t - 0.008, t + 0.008, 4.07, sag(b), b * POLE_STEP - 0.008, b * POLE_STEP + 0.008, wire, 'xX');
    }
  }
  return m;
}

/** Pinggir jalan sejajar rel. x positif = ke arah rel, asal di x 12.6. Bagian: 1 pohon, 2 lampu, 3 mobil, 4 lemari sinyal, 5 lampu mobil. */
export function street(): Mesher {
  const m = raw(), y = GROUND_Y, tree = p(0x5c8a45, 1), trunk = p(0x4a382a, 1), pole = p(0x59626a, 2);
  m.tube([0, y, 2], [0, y + 3, 2], 0.16, 5, trunk);
  m.tube([0, y + 2, 2], [0, y + 4.6, 2], 0.7, 7, p(0x456f38, 1), 1.8).tube([0, y + 4.6, 2], [0, y + 6.8, 2], 1.8, 7, tree, 1.5).tube([0, y + 6.8, 2], [0, y + 8, 2], 1.5, 7, p(0x6d9b50, 1), 0.7).tube([0, y + 8, 2], [0, y + 8.3, 2], 0.7, 7, p(0x7fae5c, 1), 0.05);
  m.tube([-0.6, y, -3], [-0.6, y + 8.6, -3], 0.07, 4, pole).box(-0.65, 1, y + 8.56, y + 8.64, -3.04, -2.96, pole);
  m.box(0.4, 1.1, y + 8.44, y + 8.55, -3.16, -2.84, p(0xffdca0, 2, 1), 'yxXzZ');
  m.box(1.2, 2.9, y + 0.3, y + 0.85, -2, 2, p(0xffffff, 3), 'xXYzZ').box(1.32, 2.78, y + 0.85, y + 1.4, -1.2, 1, p(0x777777, 3), 'xXYzZ');
  for (const x of [1.35, 2.45]) m.box(x, x + 0.3, y + 0.5, y + 0.68, 1.99, 2.03, p(0xfff0cc, 5, 1), 'Z').box(x, x + 0.3, y + 0.5, y + 0.68, -2.03, -1.99, p(0xff2a18, 5, 1), 'z');
  m.box(5.5, 5.9, -1.2, 0.3, 4, 4.7, p(0xb9beb8, 4), 'xXYzZ').box(5.6, 5.7, 0.3, 2.4, 4.3, 4.4, p(0x59626a, 4), 'xXzZ');
  return m.box(5.5, 5.8, 2.2, 2.9, 4.2, 4.5, p(0x15181c, 4), 'xXYzZ').box(5.58, 5.72, 2.3, 2.45, 4.19, 4.51, p(0x38ff9a, 4, 1), 'zZ');
}

/** Benda langka yang ditempatkan CPU: rangka jembatan, jalan layang, kereta lawan arah. */
export function anchors(): Mesher {
  const m = raw(), truss = p(0x3f7f78), beam = p(0x9c9a92, 1);
  for (const s of [-1, 1]) {
    const x = s * 7.95, box = (y0: number, y1: number, z0: number, z1: number) => m.box(x - 0.17, x + 0.17, y0, y1, z0, z1, truss);
    box(-0.9, -0.5, -65, 65); box(5.9, 6.3, -55, 55);
    for (let z = -55; z <= 55; z += 11) box(-0.5, 5.9, z - 0.13, z + 0.13);
    for (let z = -66; z < 66; z += 11) { const up = Math.round((z + 66) / 11) % 2 === 0; if (z === 55 && up) continue; m.tube([x, up ? -0.6 : 6.1, z], [x, up ? 6.1 : -0.6, z + 11], 0.17, 4, truss); }
  }
  for (let z = -55; z <= 55; z += 11) m.box(-7.9, 7.9, 6.32, 6.55, z - 0.12, z + 0.12, truss);
  m.box(-90, 90, 6.9, 8, -6, 6, beam).box(-90, 90, 8, 9.1, -6.1, -5.9, p(0xb9bdb9, 1)).box(-90, 90, 8, 9.1, 5.9, 6.1, p(0xb9bdb9, 1));
  for (const x of [-52, -26, -9.2, 9.2, 26, 52]) m.box(x - 0.9, x + 0.9, -7, 6.9, -3, 3, p(0x8b897f, 1), 'xXzZ');
  for (const x of [-60, -30, 30, 60]) m.box(x - 0.6, x + 0.6, 14, 14.2, -0.3, 0.3, p(0xffd9a0, 1, 1)).box(x - 0.07, x + 0.07, 8, 14, -0.07, 0.07, p(0x59626a, 1), 'xXzZ');
  const car = p(0xb5bcc2, 2);
  m.box(-1.45, 1.45, -0.35, 2.5, -40, 40, car, 'xXzZ').box(-1.2, 1.2, 2.5, 2.85, -40, 40, p(0x7d858d, 2), 'xXYzZ').box(-1.2, 1.2, -1, -0.35, -39, 39, p(0x23272e, 2), 'xXzZ');
  for (const z of [-40.03, 40.03]) {
    m.box(-1.2, 1.2, 1, 2.1, Math.min(z, z * 0.999), Math.max(z, z * 0.999), p(0x0c1220, 2), 'zZ');
    for (const x of [-1, 1]) m.box(x - 0.16, x + 0.16, 0.55, 0.75, Math.min(z, z * 1.001), Math.max(z, z * 1.001), p(z < 0 ? 0xfff2d0 : 0xff2a18, 2, 1), 'zZ');
  }
  return m;
}

export function tunnel(): Mesher {
  const m = raw(), z0 = 32 - 260, z1 = 32 + 260, wallPaint = p(0x77746c), W = 6.6, TOP = TUNNEL_TOP;
  m.quad([-W, DECK_Y, z1], [W, DECK_Y, z1], [W, DECK_Y, z0], [-W, DECK_Y, z0], p(0xffffff, 1));
  m.quad([-W, TOP, z0], [W, TOP, z0], [W, TOP, z1], [-W, TOP, z1], p(0x4d4b47));
  m.quad([-W, DECK_Y, z1], [-W, DECK_Y, z0], [-W, TOP, z0], [-W, TOP, z1], wallPaint).quad([W, DECK_Y, z0], [W, DECK_Y, z1], [W, TOP, z1], [W, TOP, z0], wallPaint);
  for (const s of [-1, 1]) for (const [y, c] of [[0.4, 0x2b2b2e], [0.62, 0x7a3a24], [0.84, 0x2b2b2e], [2.9, 0x34506a]] as const) m.tube([s * 6.45, y, z0], [s * 6.45, y, z1], 0.06, 4, p(c, 2));
  for (const t of [-4.2, 0, 4.2]) for (const s of [-0.55, 0.55]) m.box(t + s - 0.035, t + s + 0.035, DECK_Y, -1.05, z0, z1, p(0xb0aca4, 3), 'xXY');
  return m;
}
export const RIB_STEP = 6;
/** Asal di x 2.2, x positif = ke arah kereta. Bagian: 0 tiang, 1 dinding rapat, 2 lampu. */
export function rib(): Mesher {
  const m = raw(), steel = p(0x5f6f6c, 0), panel = p(0x8d897f, 1), lamp = p(0xffe2b0, 2, 1);
  m.box(-0.17, -0.13, -1.2, TUNNEL_TOP, -0.17, 0.17, steel, 'xXzZ').box(0.03, 0.07, -1.2, TUNNEL_TOP, -0.17, 0.17, steel, 'xXzZ').box(-0.13, 0.03, -1.2, TUNNEL_TOP, -0.02, 0.02, steel, 'zZ');
  m.box(-0.2, 0.1, 3.1, 3.5, -3, 3, steel, 'xXy').box(-0.1, 0.0, -1.2, -0.55, -3, 3, p(0x5a5852, 0), 'xXY');
  m.quad([-0.3, -1.2, 3], [-0.3, -1.2, -3], [-0.3, 3.45, -3], [-0.3, 3.45, 3], panel).quad([-0.3, 3.45, 3], [-0.3, 3.45, -3], [2.2, 3.75, -3], [2.2, 3.75, 3], panel);
  m.box(-0.3, 0.02, -1.2, 3.5, -0.28, 0.28, p(0xa29d91, 1), 'XzZ');
  for (const [y, c] of [[0.35, 0x232326], [0.55, 0x8a3f22], [0.75, 0x232326], [2.75, 0x3b5a78]] as const) m.box(-0.29, -0.17, y - 0.05, y + 0.05, -3, 3, p(c, 1), 'XYy');
  return m.box(-0.12, 0.06, 2.28, 2.46, -1.1, 1.1, lamp, 'XYyzZ');
}
