import { CARS, CAR_LENGTH, DOOR_OFFSETS, DOOR_WIDTH, type Kind } from '../../types.ts';
import { Mesher, wall, type Hole, type Paint } from './builder.ts';
import { buildFace, CAB, HALF, ROOF, roofEdge, roofY, SHOULDER, sideEdge } from './front.ts';

export const GAP = 0.18, DOOR_H = 2.02, WIN_Y0 = 0.95, WIN_Y1 = 1.95, AISLE = 0.72, GANGWAY_H = 2.2;
const isLast = (car: number) => car === CARS - 1;

export const doorHoles = (): Hole[] => DOOR_OFFSETS.map((o) => ({ z0: o - DOOR_WIDTH / 2, z1: o + DOOR_WIDTH / 2, y0: 0, y1: DOOR_H }));
/** Jendela di antara pintu; ujung kabin tidak punya jendela penumpang. */
export function windowHoles(car: number): Hole[] {
  const spans: [number, number][] = [[4.55, 6.45], [9.55, 11.45]];
  if (car > 0) spans.push([0.6, 1.5]);
  if (!isLast(car)) spans.push([14.5, 15.4]);
  return spans.map(([z0, z1]) => ({ z0, z1, y0: WIN_Y0, y1: WIN_Y1 }));
}
export const carSpan = (car: number): [number, number] => [car === 0 ? CAB : GAP, isLast(car) ? CAR_LENGTH - CAB : CAR_LENGTH - GAP];

const LINE: Paint = { color: 0xffffff, tint: 1 }, DARK: Paint = { color: 0x171b24 };
const SKIRT: Paint = { color: 0x343a45 };
export const ROWS = [-0.35, -0.1, 0, 0.16, 0.56, 0.62, 0.84, 0.88, 2.02, 2.1, 2.2, SHOULDER] as const;
/** Pola cat samping; pintu memakai fungsi yang sama supaya garisnya menyambung. */
export function livery(kind: Kind, y: number): Paint {
  if (y < -0.1) return SKIRT;
  if (kind === 'lokal') {
    if ((y > 0.62 && y < 0.84) || (y > 2.1 && y < 2.2)) return LINE;
    return { color: y < 0 ? 0x7d8792 : 0xc6ced5 };
  }
  if (y < 0.16) return LINE;
  if (y > 0.56 && y < 0.62) return LINE;
  return y > 0.88 && y < 2.02 ? DARK : { color: 0xeef1f0 };
}

/** Kulit luar: dinding, ujung gerbong, kolong, roda, muka kabin. Disembunyikan saat kamera di dalam. */
export function buildShell(kind: Kind): Mesher {
  const m = new Mesher();
  for (let car = 0; car < CARS; car++) {
    const span = carSpan(car), holes = [...doorHoles(), ...windowHoles(car)];
    m.at(car * CAR_LENGTH);
    for (const s of [-1, 1] as const) {
      wall(m, s * HALF, s, span, ROWS, holes, (y, z) => {
        const dark = holes.some((h) => h.y0 > 0 && z > h.z0 - 0.09 && z < h.z1 + 0.09) && y > WIN_Y0 && y < WIN_Y1;
        return dark ? DARK : livery(kind, y);
      });
      trimSide(m, s, car);
    }
    carEnds(m, car);
    underframe(m);
  }
  for (const back of [false, true]) { m.at(0).turn(back); buildFace(m, kind); cabSide(m, kind); }
  return m.turn(false).at(0);
}

function trimSide(m: Mesher, s: 1 | -1, car: number): void {
  const x = s * (HALF + 0.02), out = s > 0 ? 'XYyZz' : 'xYyZz';
  const slab = (z0: number, z1: number, y0: number, y1: number, paint: Paint) => m.box(Math.min(s * HALF, x), Math.max(s * HALF, x), y0, y1, z0, z1, paint, out);
  for (const h of windowHoles(car)) {
    slab(h.z0 - 0.05, h.z1 + 0.05, h.y0 - 0.06, h.y0, { color: 0x8d97a2 }); // bingkai bawah jendela
    slab(h.z0 - 0.05, h.z1 + 0.05, h.y1, h.y1 + 0.04, { color: 0x8d97a2 });
  }
  for (const h of doorHoles()) {
    slab(h.z0 - 0.1, h.z1 + 0.1, DOOR_H + 0.02, DOOR_H + 0.06, { color: 0x8d97a2 }); // talang air
    slab(h.z0, h.z1, -0.06, 0, { color: 0xe8b52c }); // ambang kuning
    slab(h.z0 - 0.07, h.z0 - 0.04, 0.02, DOOR_H, { color: 0x6c7682 });
    slab(h.z1 + 0.04, h.z1 + 0.07, 0.02, DOOR_H, { color: 0x6c7682 });
  }
}

/** Dinding ujung antar gerbong + selubung harmonika lorong. */
function carEnds(m: Mesher, car: number): void {
  const grey: Paint = { color: 0x8a939e }, rubber: Paint = { color: 0x1d2129 };
  if (car > 0) for (const s of [-1, 1]) m.box(Math.min(s * AISLE, s * HALF), Math.max(s * AISLE, s * HALF), -0.35, SHOULDER, GAP, GAP + 0.01, grey, 'z');
  if (isLast(car)) return;
  const z = CAR_LENGTH - GAP;
  for (const s of [-1, 1]) m.box(Math.min(s * AISLE, s * HALF), Math.max(s * AISLE, s * HALF), -0.35, SHOULDER, z - 0.01, z, grey, 'Z');
  for (let i = 0; i < 4; i++) { // lipatan karet
    const z0 = z + i * GAP / 2, x = i % 2 ? 1.02 : 0.92;
    m.box(-x, x, -0.2, GANGWAY_H + (i % 2 ? 0.16 : 0.08), z0, z0 + GAP / 2, rubber, 'xXYzZ');
  }
}

function underframe(m: Mesher): void {
  const steel: Paint = { color: 0x3b414c }, wheel: Paint = { color: 0x5a5f69 }, box: Paint = { color: 0x474e5a };
  m.box(-1.3, 1.3, -0.45, -0.3, 0.4, CAR_LENGTH - 0.4, { color: 0x262b34 });
  for (const [z0, z1, x] of [[5.1, 6.8, 1.2], [7.1, 8.3, 1.05], [8.6, 10.6, 1.2]] as const) m.box(-x, x, -0.88, -0.4, z0, z1, box, 'xXyzZ');
  for (const centre of [2.6, CAR_LENGTH - 2.6]) {
    for (const s of [-1, 1]) {
      m.box(s > 0 ? 0.88 : -1.02, s > 0 ? 1.02 : -0.88, -0.72, -0.48, centre - 1.35, centre + 1.35, steel);
      m.tube([s * 0.95, -0.6, centre - 0.25], [s * 0.95, -0.42, centre - 0.25], 0.14, 6, { color: 0x8b8f98 });
      m.tube([s * 0.95, -0.6, centre + 0.25], [s * 0.95, -0.42, centre + 0.25], 0.14, 6, { color: 0x8b8f98 });
      for (const dz of [-0.85, 0.85]) m.tube([s * 0.7, -0.63, centre + dz], [s * 0.83, -0.63, centre + dz], 0.41, 10, wheel, 0.41, true);
    }
  }
}

/** Sisi kabin masinis: dari muka lengkung ke dinding penumpang, dengan jendela kecil. */
function cabSide(m: Mesher, kind: Kind): void {
  const rows = [-0.95, ...ROWS.slice(0, 8), WIN_Y1 - 0.35, ...ROWS.slice(8)];
  for (const s of [-1, 1]) for (let j = 0; j + 1 < rows.length; j++) {
    const y0 = rows[j]!, y1 = rows[j + 1]!, yc = (y0 + y1) / 2, a = sideEdge(kind, y0), b = sideEdge(kind, y1), x = s * HALF;
    const cut = (f: number, e: number) => e + (CAB - e) * f;
    for (const [f0, f1] of [[0, 0.3], [0.3, 0.85], [0.85, 1]] as const) {
      const paint = yc > 0.88 && yc < 2 && f0 === 0.3 ? { color: 0x10182a } : yc < -0.35 ? SKIRT : livery(kind, yc);
      const z0a = cut(f0, a), z0b = cut(f0, b), z1a = cut(f1, a), z1b = cut(f1, b);
      if (s > 0) m.quad([x, y0, z1a], [x, y0, z0a], [x, y1, z0b], [x, y1, z1b], paint);
      else m.quad([x, y0, z0a], [x, y0, z1a], [x, y1, z1b], [x, y1, z0b], paint);
    }
  }
}

const ARC = [-1, -0.97, -0.9, -0.78, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6, 0.78, 0.9, 0.97, 1] as const;
/** Atap luar, AC, kabel, pantograf (hanya jalur permukaan). */
export function buildRoof(kind: Kind, underground: boolean): Mesher {
  const m = new Mesher();
  for (let car = 0; car < CARS; car++) {
    m.at(car * CAR_LENGTH);
    for (let i = 0; i + 1 < ARC.length; i++) {
      const x0 = ARC[i]! * HALF, x1 = ARC[i + 1]! * HALF;
      const start = (x: number) => (car === 0 ? roofEdge(kind, x) : GAP), end = (x: number) => CAR_LENGTH - (isLast(car) ? roofEdge(kind, x) : GAP);
      m.quad([x0, roofY(x0), end(x0)], [x1, roofY(x1), end(x1)], [x1, roofY(x1), start(x1)], [x0, roofY(x0), start(x0)], { color: Math.abs(x0 + x1) > 2.3 ? 0xb4bdc5 : 0x8f98a2 });
    }
    roofGear(m, kind);
    if (!underground && car % 2 === 1) pantograph(m, 12.6);
  }
  return m.at(0);
}

function roofGear(m: Mesher, kind: Kind): void {
  const body: Paint = { color: kind === 'cepat' ? 0xd5dadb : 0xa4adb6 }, dark: Paint = { color: 0x3a404a };
  for (const z of kind === 'cepat' ? [6.2] : [4.2, 8.4]) {
    m.box(-0.8, 0.8, ROOF - 0.08, ROOF + 0.2, z, z + 2.3, body, 'xXYzZ');
    for (const dz of [0.6, 1.7]) for (const x of [-0.38, 0.38]) m.tube([x, ROOF + 0.2, z + dz], [x, ROOF + 0.215, z + dz], 0.26, 8, dark, 0.26, true);
  }
  for (const x of [-1, 1]) m.box(x - 0.03, x + 0.03, roofY(1), roofY(1) + 0.05, 1.8, CAR_LENGTH - 0.5, dark, 'xXY');
}

function pantograph(m: Mesher, z: number): void {
  const steel: Paint = { color: 0x525a66 }, wire: Paint = { color: 0x9aa2ac };
  for (const x of [-0.55, 0.55]) for (const dz of [-0.5, 0.5]) m.tube([x, ROOF - 0.1, z + dz], [x, ROOF + 0.18, z + dz], 0.06, 6, { color: 0xb86f3c });
  m.box(-0.62, 0.62, ROOF + 0.18, ROOF + 0.24, z - 0.55, z + 0.55, steel);
  m.tube([0, ROOF + 0.24, z - 0.45], [0, ROOF + 0.68, z + 0.55], 0.045, 5, wire); // satu lengan patah
  m.tube([-0.2, ROOF + 0.68, z + 0.55], [-0.45, ROOF + 1.1, z - 0.25], 0.025, 4, wire);
  m.tube([0.2, ROOF + 0.68, z + 0.55], [0.45, ROOF + 1.1, z - 0.25], 0.025, 4, wire);
  for (const dz of [-0.42, -0.1]) m.box(-0.8, 0.8, ROOF + 1.09, ROOF + 1.13, z + dz, z + dz + 0.05, steel);
}
