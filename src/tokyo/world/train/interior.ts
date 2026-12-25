import { CARS, CAR_LENGTH, DOOR_OFFSETS, DOOR_WIDTH } from '../../types.ts';
import { Mesher, wall, type Paint } from './builder.ts';
import { CAB } from './front.ts';
import { AISLE, carSpan, doorHoles, GANGWAY_H, GAP, windowHoles } from './shell.ts';

export const IN = 1.35, CEIL = 2.42, COVE_X = 1.02, COVE_Y = 2.2;
const g = (color: number, gain = 1): Paint => ({ color, glow: 1, gain });
const WALL = g(0xf0ead8), PANEL = g(0xd9d3c2), METAL = g(0xb9c0c6), SEAT_BASE = g(0x77716a), WARM = g(0xfff4d6, 1.9);
const SEAT_PITCH = 0.5;

export interface Bench { readonly z0: number; readonly z1: number; readonly priority: boolean }
/** Bangku memanjang dinding di antara pintu; ujung kabin tanpa bangku. */
export function benches(car: number): Bench[] {
  const list: Bench[] = [{ z0: 4.5, z1: 6.5, priority: false }, { z0: 9.5, z1: 11.5, priority: false }];
  if (car > 0) list.push({ z0: 0.55, z1: 1.55, priority: true });
  if (car < CARS - 1) list.push({ z0: 14.45, z1: 15.45, priority: true });
  return list;
}
export const seatCount = (b: Bench) => Math.round((b.z1 - b.z0) / SEAT_PITCH);
export const seatZ = (b: Bench, i: number) => b.z0 + (i + 0.5) * SEAT_PITCH;

/** Ruang dalam dasar: selalu ada, terlihat dari peron lewat jendela dan pintu. */
export function buildInterior(): Mesher {
  const m = new Mesher();
  for (let car = 0; car < CARS; car++) {
    m.at(car * CAR_LENGTH);
    floor(m, car); ceiling(m, car); walls(m, car);
    for (const b of benches(car)) for (const s of [-1, 1] as const) bench(m, b, s);
    endWalls(m, car);
  }
  return m.at(0);
}

function floor(m: Mesher, car: number): void {
  const z0 = car === 0 ? CAB : 0, z1 = car === CARS - 1 ? CAR_LENGTH - CAB : CAR_LENGTH;
  const strip = (x0: number, x1: number, a: number, b: number, y: number, paint: Paint) => m.quad([x0, y, b], [x1, y, b], [x1, y, a], [x0, y, a], paint);
  for (const [a, b] of [[z0, 4], [4, 8], [8, 12], [12, z1]] as const) {
    strip(-1.4, -0.62, a, b, 0, g(0x86817a)); strip(0.62, 1.4, a, b, 0, g(0x86817a));
    strip(-0.62, 0.62, a, b, 0, g(0xb7b0a2));
  }
  for (const x of [-0.6, 0.6]) strip(x - 0.025, x + 0.025, z0, z1, 0.004, { ...g(0xffffff, 0.8), tint: 1 }); // garis lorong warna jalur
  for (const o of DOOR_OFFSETS) for (const s of [-1, 1]) {
    const x0 = s > 0 ? 1.16 : -1.42, x1 = s > 0 ? 1.42 : -1.16;
    strip(x0, x1, o - DOOR_WIDTH / 2, o + DOOR_WIDTH / 2, 0.006, g(0xf0b92e)); // ambang pintu kuning
    for (let i = 0; i < 9; i++) strip(x0 + 0.06, x1 - 0.06, o - 0.62 + i * 0.145, o - 0.56 + i * 0.145, 0.009, g(0xc98f16));
  }
}

function ceiling(m: Mesher, car: number): void {
  const [z0, z1] = [car === 0 ? CAB : 0, car === CARS - 1 ? CAR_LENGTH - CAB : CAR_LENGTH];
  const down = (x0: number, x1: number, a: number, b: number, y: number, paint: Paint) => m.quad([x0, y, a], [x1, y, a], [x1, y, b], [x0, y, b], paint);
  const cream = g(0xf6f1e2, 1.45);
  down(-COVE_X, -0.62, z0, z1, CEIL, cream); down(0.62, COVE_X, z0, z1, CEIL, cream); down(-0.42, 0.42, z0, z1, CEIL, cream);
  for (const s of [-1, 1]) down(Math.min(s * 0.42, s * 0.62), Math.max(s * 0.42, s * 0.62), z0, z1, CEIL, WARM); // pita lampu menerus
  for (const s of [-1, 1]) {
    const a: [number, number] = [s * COVE_X, CEIL], b: [number, number] = [s * IN, COVE_Y];
    const cove = g(0xf0ead8, 1.25);
    if (s > 0) m.quad([b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], [a[0], a[1], z0], cove);
    else m.quad([b[0], b[1], z1], [b[0], b[1], z0], [a[0], a[1], z0], [a[0], a[1], z1], cove);
  }
  for (let z = 2; z < CAR_LENGTH - 1.5; z += 2) { // kisi AC
    for (let i = 0; i < 4; i++) down(-0.26, 0.26, z + i * 0.09, z + 0.045 + i * 0.09, CEIL - 0.004, g(0x8d8a82));
  }
}

function walls(m: Mesher, car: number): void {
  const holes = [...doorHoles(), ...windowHoles(car)], span = carSpan(car);
  for (const s of [-1, 1] as const) {
    wall(m, s * IN, s > 0 ? -1 : 1, span, [0, 0.42, 0.9, 2.0, COVE_Y], holes, (y) => (y < 0.42 ? PANEL : y > 2 ? g(0xe6dfcb) : WALL));
    for (const h of holes) {
      const x0 = s > 0 ? IN : -IN - 0.07, x1 = s > 0 ? IN + 0.07 : -IN, isDoor = h.y0 === 0, paint = isDoor ? METAL : g(0xcfc8b6);
      // kusen: sisi dalam lubang
      m.quad([x0, h.y0, h.z0], [x1, h.y0, h.z0], [x1, h.y1, h.z0], [x0, h.y1, h.z0], paint);
      m.quad([x1, h.y0, h.z1], [x0, h.y0, h.z1], [x0, h.y1, h.z1], [x1, h.y1, h.z1], paint);
      m.quad([x0, h.y1, h.z0], [x1, h.y1, h.z0], [x1, h.y1, h.z1], [x0, h.y1, h.z1], paint);
      if (!isDoor) m.quad([x0, h.y0, h.z1], [x1, h.y0, h.z1], [x1, h.y0, h.z0], [x0, h.y0, h.z0], g(0xe8e1cf));
    }
  }
}

function bench(m: Mesher, b: Bench, s: 1 | -1): void {
  const span = (a: number, c: number): [number, number] => (s > 0 ? [a, c] : [-c, -a]);
  const front = s > 0 ? 'x' : 'X';
  m.box(...span(0.95, 1.35), 0, 0.3, b.z0 + 0.04, b.z1 - 0.04, SEAT_BASE, front + 'zZ');
  m.box(...span(0.945, 0.95), 0.08, 0.24, b.z0 + 0.2, b.z1 - 0.2, g(0x4e4a46), front); // kisi pemanas
  const cloth: Paint = b.priority ? g(0xd98a9a, 0.95) : { color: 0xb9b6b0, tint: 0.72, glow: 1, gain: 1.05 };
  const dark: Paint = { ...cloth, gain: 0.72 };
  for (let i = 0; i < seatCount(b); i++) {
    const z0 = seatZ(b, i) - 0.235, z1 = z0 + 0.47;
    const x = (v: number) => s * v;
    m.box(...span(0.84, 1.3), 0.3, 0.44, z0, z1, cloth, front + 'YzZ');
    // sandaran miring
    const q = (y0: number, y1: number, xa: number, xb: number, paint: Paint) => (s > 0
      ? m.quad([x(xa), y0, z0], [x(xa), y0, z1], [x(xb), y1, z1], [x(xb), y1, z0], paint)
      : m.quad([x(xa), y0, z1], [x(xa), y0, z0], [x(xb), y1, z0], [x(xb), y1, z1], paint));
    q(0.44, 0.56, 1.2, 1.22, dark); q(0.56, 0.86, 1.22, 1.28, cloth); q(0.86, 0.9, 1.28, 1.34, dark);
  }
  for (const z of [b.z0 - 0.03, b.z1]) m.box(...span(0.86, 1.35), 0.12, 1.12, z, z + 0.03, g(0xe3ddcd), front + 'YzZ'); // sekat ujung bangku
}

function endWalls(m: Mesher, car: number): void {
  const cab = g(0xd8d2c0);
  const plate = (x0: number, x1: number, y0: number, y1: number, z: number, dir: 1 | -1, paint: Paint) => (dir > 0
    ? m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], paint) : m.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], paint));
  for (const [z, dir, isCab] of [[car === 0 ? CAB : GAP, 1, car === 0], [CAR_LENGTH - (car === CARS - 1 ? CAB : GAP), -1, car === CARS - 1]] as const) {
    const inner = isCab ? 0.36 : AISLE;
    plate(-IN, -inner, 0, isCab ? 0.95 : CEIL, z, dir, cab); plate(inner, IN, 0, isCab ? 0.95 : CEIL, z, dir, cab);
    if (!isCab) { plate(-inner, inner, GANGWAY_H, CEIL, z, dir, cab); gangway(m, z, dir); continue; }
    plate(-inner, inner, 0, 0.95, z, dir, METAL); plate(-IN, IN, 1.85, CEIL, z, dir, cab);
    for (const x of [-IN, -0.44, 0.36, IN - 0.08]) plate(x, x + 0.08, 0.95, 1.85, z, dir, cab); // jendela kabin
  }
}

/** Setengah lorong antar gerbong: dinding gelap dan ambang logam. */
function gangway(m: Mesher, z: number, dir: 1 | -1): void {
  const z0 = dir > 0 ? 0 : z, z1 = dir > 0 ? z : CAR_LENGTH, dark = g(0x5b5e62);
  m.quad([-AISLE, 0, z1], [-AISLE, 0, z0], [-AISLE, GANGWAY_H, z0], [-AISLE, GANGWAY_H, z1], dark);
  m.quad([AISLE, 0, z0], [AISLE, 0, z1], [AISLE, GANGWAY_H, z1], [AISLE, GANGWAY_H, z0], dark);
  m.quad([-AISLE, GANGWAY_H, z0], [AISLE, GANGWAY_H, z0], [AISLE, GANGWAY_H, z1], [-AISLE, GANGWAY_H, z1], dark);
  m.box(-AISLE, AISLE, 0, 0.012, z0, z1, g(0x9aa0a6), 'Y');
}
