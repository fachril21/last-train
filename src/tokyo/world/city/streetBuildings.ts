import { GROUND_Y, REACH, RIM, STREET, type Frame } from './streetFrame.ts';
import { SIGN_COUNT } from './signArt.ts';

const WALLS = [0xd8cbb8, 0xb9afa4, 0x9c8f86, 0xc4a58a, 0xe2ddd2, 0xa8b2ba, 0x8c6f60, 0xb5bfae, 0x7f8792, 0xd0b7a4] as const, GLASS = [0x7c97ae, 0x5d7488, 0x93a6b2] as const;
const FLOOR = 3.3, SHOP = 4.2, CROSS_HALF = 4.6;
interface Lot { readonly x: number; readonly z: number; readonly depth: number; readonly width: number; readonly floors: number; readonly face: 1 | -1; readonly shops: boolean }

const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length) % list.length]!;

/** Petak yang ditempati bangunan khas dan pandangan ke arahnya. */
function reserved(f: Frame, x: number, z: number, pad: number): boolean {
  const l = f.landmark;
  if (!l) return false;
  return Math.abs(x - l.x) < l.halfX + pad && Math.abs(z - l.z) < l.halfZ + pad;
}

export function layBuildings(f: Frame): void {
  for (const side of [-1, 1] as const) {
    layRow(f, side, STREET.walk1, 14, (r) => 3 + r * (3 + f.crowd * 8), true);
    layRow(f, side, STREET.walk1 + 16.5, 14, (r) => 4 + r * (4 + f.crowd * 13), false);
    layRow(f, side, STREET.walk1 + 39, 20, (r) => 5 + r * (6 + f.crowd * 22), false);
    layBank(f, side);
  }
  for (const end of [-1, 1] as const) layEnd(f, end);
  laySkyline(f);
}

function layRow(f: Frame, side: 1 | -1, u: number, depth: number, floors: (r: number) => number, shops: boolean): void {
  const stop = f.z1 + RIM - 7.5;
  for (let z = f.z0 - RIM; z < stop;) {
    const width = Math.min(7.5 + f.rng() * 9, f.z1 + RIM - z), mid = z + width / 2, cut = f.crossings.find((c) => Math.abs(c - mid) < width / 2 + CROSS_HALF);
    if (cut !== undefined) { z = cut + CROSS_HALF; if (z > mid - width / 2) { z += 0.01; if (Math.abs(cut - (z + width / 2)) < width / 2 + CROSS_HALF) z = cut + CROSS_HALF + 0.05; } if (z + width < f.z1 + RIM) layLotIfFree(f, side, u, depth, z, width, floors, shops); z += width + 0.7; continue; }
    layLotIfFree(f, side, u, depth, z, width, floors, shops);
    z += width + 0.5 + f.rng() * 0.9;
  }
}

function layLotIfFree(f: Frame, side: 1 | -1, u: number, depth: number, z: number, width: number, floors: (r: number) => number, shops: boolean): void {
  const x = f.at(side, u + depth / 2), mid = z + width / 2, r = f.rng();
  if (!reserved(f, x, mid, width / 2 + depth / 2 - 2)) lot(f, { x, z: mid, depth, width, floors: Math.round(floors(r * r)), face: side > 0 ? -1 : 1, shops });
}

/** Deretan rumah toko rendah di antara jalan dan rel, di luar batas stasiun. */
function layBank(f: Frame, side: 1 | -1): void {
  const inner = side > 0 ? f.rail.x1 : f.rail.x0, outer = side > 0 ? f.east : f.west, room = Math.abs(outer - inner) - 4;
  if (room < 5) return;
  const depth = Math.min(9, room);
  for (const end of [-1, 1] as const) for (let d = 5; d < REACH - 14;) {
    const width = 6 + f.rng() * 5, z = (end > 0 ? f.z1 : f.z0) + end * (d + width / 2);
    if (f.rng() < 0.82) lot(f, { x: outer - side * (1.6 + depth / 2), z, depth, width, floors: 2 + Math.floor(f.rng() * (2 + f.crowd * 2)), face: side > 0 ? -1 : 1, shops: false });
    d += width + 0.8 + (f.rng() < 0.2 ? 5 : 0);
  }
}

/** Penutup pandangan di belakang jembatan jalan, ruang bagi bangunan khas dijaga rendah. */
function layEnd(f: Frame, end: 1 | -1): void {
  const low = f.landmark?.model.street === 'jauh' && f.landmark.end === end, base = (end > 0 ? f.z1 : f.z0) + end * (REACH + 24);
  for (const row of low ? [0] : [0, 1, 2]) for (let x = f.west - 70; x < f.east + 70;) {
    const width = 9 + f.rng() * 9, r = f.rng();
    f.farBlocks.push({ x: x + width / 2, y: GROUND_Y, z: base + end * row * 20, w: width, h: low ? 9 + r * 8 : 14 + row * 12 + r * (16 + f.crowd * 50), d: 15, ry: 0, color: pick(WALLS, f.rng()), seed: f.rng() });
    x += width + 1;
  }
}

function laySkyline(f: Frame): void {
  const cx = (f.west + f.east) / 2, cz = (f.z0 + f.z1) / 2, hx = (f.east - f.west) / 2 + 95, hz = (f.z1 - f.z0) / 2 + REACH + 95, far = f.landmark?.model.street === 'jauh' ? f.landmark : null;
  for (let i = 0; i < 330; i++) {
    const a = (i / 330) * Math.PI * 2, k = 1 + (i % 4) * 0.28 + f.rng() * 0.18, sx = Math.sin(a), sz = Math.cos(a), q = 1 / Math.max(Math.abs(sx) / hx, Math.abs(sz) / hz);
    const x = cx + sx * q * k, z = cz + sz * q * k, r = f.rng(), w = 14 + f.rng() * 20;
    if (far && Math.abs(x - far.x) < 45 && Math.sign(z - cz) === far.end) continue;
    (Math.abs(z - cz) + w < (f.z1 - f.z0) / 2 + RIM ? f.blocks : f.farBlocks).push({ x, y: GROUND_Y, z, w, h: 20 + (i % 4) * 9 + r * r * r * (50 + f.crowd * 110), d: w * (0.7 + f.rng() * 0.5), ry: a, color: r > 0.6 ? pick(GLASS, f.rng()) : pick(WALLS, f.rng()), seed: f.rng() });
  }
}

function lot(f: Frame, l: Lot): void {
  const h = SHOP + l.floors * FLOOR, seed = f.rng(), glass = l.floors > 9 && f.rng() < 0.45, color = glass ? pick(GLASS, f.rng()) : pick(WALLS, f.rng()), y = GROUND_Y;
  const front = l.x + l.face * (l.depth / 2);
  const step = l.floors > 7 && f.rng() < 0.6 ? 0.55 + f.rng() * 0.25 : 1, w = l.width - 0.3;
  f.blocks.push({ x: l.x, y, z: l.z, w: l.depth, h: h * step, d: w, ry: 0, color, seed });
  if (step < 1) f.blocks.push({ x: l.x - l.face * l.depth * 0.09, y: y + h * step, z: l.z, w: l.depth * 0.8, h: h * (1 - step), d: w * 0.8, ry: 0, color, seed });
  dressRoof(f, l.x, y + h, l.z, l.depth * (step < 1 ? 0.8 : 1), w * (step < 1 ? 0.8 : 1), l.face, color);
  if (step < 1) f.kit.box(l.x + l.face * (l.depth / 2 - 0.1), y + h * step, l.z, 0.2, 1, w, 0x8d877f);
  if (Math.abs(l.z - (f.z0 + f.z1) / 2) < (f.z1 - f.z0) / 2 + 90) dressFront(f, l, front, y, h * step);
}

/** Siluet atap: tangki air, kotak lift, pendingin udara, antena, pagar tepi. */
function dressRoof(f: Frame, x: number, y: number, z: number, dx: number, dz: number, face: number, wall: number): void {
  const { kit, rng } = f, edge = x + face * (dx / 2);
  for (const s of [-1, 1]) kit.box(x, y, z + s * (dz / 2 - 0.1), dx, 0.8, 0.2, wall);
  kit.box(edge - face * 0.1, y, z, 0.2, 0.8, dz, wall);
  kit.box(x - face * dx * 0.12, y, z + (rng() - 0.5) * dz * 0.3, 3.4, 2.6, 3.2, wall);
  if (rng() < 0.62) {
    const tx = edge - face * (1.9 + rng()), tz = z + (rng() - 0.5) * dz * 0.5;
    for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) kit.box(tx + a, y, tz + b, 0.14, 1.7, 0.14, 0x59606b);
    kit.tube(tx, y + 1.7, tz, 1.15, 1.15, 1.9, 9, rng() < 0.5 ? 0xdfe4e6 : 0x8fb7c9); kit.tube(tx, y + 3.6, tz, 1.2, 0, 0.5, 9, 0xb7c0c6);
  }
  for (let i = 0; i < 3; i++) kit.box(x + (rng() - 0.5) * dx * 0.7, y, z + (rng() - 0.5) * dz * 0.7, 1.3, 0.95, 0.8, 0xcfd3d2);
  if (rng() < 0.4) { const ax = edge - face * 1.4, az = z + dz * 0.3; kit.box(ax, y, az, 0.09, 5, 0.09, 0x8d949e); for (const k of [3.4, 4, 4.6]) kit.box(ax, y + k, az, 0.06, 0.06, 1.5, 0x8d949e); }
  if (y > 45) f.lights.push({ x, y: y + 3, z, size: 2.4, color: 0xff3325, blink: 1.6 + rng() });
}

/** Muka toko, kanopi, papan neon, unit AC di dinding yang menghadap stasiun. */
function dressFront(f: Frame, l: Lot, front: number, y: number, h: number): void {
  const { kit, rng, signs, crowd } = f, ry = (l.face * Math.PI) / 2, n = Math.max(1, Math.round(l.width / 6)), w = (l.width - 0.6) / n, out = l.face;
  if (l.shops) for (let i = 0; i < n; i++) {
    const z = l.z - l.width / 2 + 0.3 + (i + 0.5) * w, awning = pick([0xc8402f, 0x2f7a55, 0x2f5f9a, 0xe0a83a, 0xf0e6d6], rng());
    signs.push({ kind: 'toko', art: Math.floor(rng() * SIGN_COUNT.toko), x: front + out * 0.14, y: y + 0.12, z, w: w - 0.25, h: 3.75, d: 0.3, ry });
    if (rng() < 0.55) kit.place({ x: front, y: y + 2.75, z, ry }, () => { const a = w / 2 - 0.3; kit.quad([-a, 0, 1.5], [a, 0, 1.5], [a, 0.42, 0.3], [-a, 0.42, 0.3], awning, 0.25); kit.quad([-a, -0.28, 1.5], [a, -0.28, 1.5], [a, 0, 1.5], [-a, 0, 1.5], 0xf6f0e2, 0.35); });
    if (rng() < 0.3) { const c = pick([0xe33d3d, 0x2f7fe0, 0xf4f4f4], rng()), vz = z + w / 2 - 0.8; kit.box(front + out * 0.75, y + 0.15, vz, 0.8, 1.85, 1, c, { glow: 0.3 }); kit.box(front + out * 1.17, y + 0.95, vz, 0.04, 0.9, 0.82, 0xf4fbff, { glow: 1.7 }); }
    if (Math.abs(z - 7) < 130) f.pools.push({ x: front + out * 2.1, y: GROUND_Y + 0.2, z, size: 3.6, color: 0xffc27a });
  }
  const neon = 0.2 + crowd * 0.75;
  for (const s of [-1, 1]) for (let base = SHOP + 0.5 + rng() * 2; h - base > 5.5 && base < 24 && rng() < (l.shops ? neon : neon * 0.4);) {
    const tall = Math.min(h - base - 0.6, 4.6 + rng() * 5.4);
    signs.push({ kind: 'tegak', art: Math.floor(rng() * SIGN_COUNT.tegak), x: front + out * 0.85, y: y + base, z: l.z + s * (l.width / 2 - 0.5 - rng() * 0.5), w: 1.45, h: tall, d: 0.34, ry: 0 });
    base += tall + 0.7;
  }
  if (l.width > 9 && h > 13 && rng() < neon * 0.6) signs.push({ kind: 'iklan', art: (signs.length * 5 + 3) % SIGN_COUNT.iklan, x: front + out * 0.2, y: y + h - 6.6, z: l.z, w: Math.min(7.6, l.width - 2), h: 5.6, d: 0.4, ry });
  else if (rng() < neon * 0.5) { const bz = l.z; signs.push({ kind: 'iklan', art: (signs.length * 5 + 3) % SIGN_COUNT.iklan, x: front - out * 0.8, y: y + h + 1.1, z: bz, w: 7, h: 5, d: 0.4, ry }); for (const s of [-2.6, 2.6]) kit.box(front - out * 0.8, y + h, bz + s, 0.2, 1.2, 0.2, 0x565c66); }
  for (let i = 0; i < 3; i++) if (h > 9) kit.box(front + out * 0.3, y + SHOP + 0.3 + Math.floor(rng() * ((h - SHOP) / FLOOR)) * FLOOR, l.z + (rng() - 0.5) * (l.width - 2.5), 0.45, 0.7, 0.95, 0xdadcd8);
}
