import { EDGE, GROUND_Y, REACH, RIM, STREET, type Frame } from './streetFrame.ts';

const Y = GROUND_Y, FAR = 620, OVERPASS_AT = RIM - 5, OVERPASS_Y = 7.2;
const TONE = { asphalt: 0x474b55, walk: 0x9a968e, gravel: 0x6f6a62, bed: 0x8d8278, trough: 0xa7a49c, block: 0x7b776f, line: 0xe9e6dc, ballast: 0x7a6f66, sleeper: 0x4f463f, rail: 0xb8c0c8, steel: 0x6d7682, kerb: 0xb8b4aa } as const;

export function layStreets(f: Frame): void {
  layGround(f);
  for (const side of [-1, 1] as const) { layRoad(f, side); layPoles(f, side); }
  for (const end of [-1, 1] as const) { layRails(f, end); layOverpass(f, end); }
  layPeople(f);
  const l = f.landmark;
  if (!l) return;
  f.kit.place({ x: l.x, y: Y + 0.05, z: l.z, scale: l.scale, ry: l.ry }, l.model.build);
  const r = l.model.radius * l.scale, near = l.model.street === 'dekat';
  if (near) f.kit.flat(l.x - l.halfX, l.z - r, l.x + l.halfX, l.z + r, Y + 0.02, 0xa59c8d);
  for (let z = -r; near && z <= r; z += 9) f.pools.push({ x: l.x - l.side * l.halfX * 0.75, y: Y + 0.3, z: l.z + z, size: 8, color: 0xd98a48 });
  if (near && l.slug !== 'simpang-besar') for (let i = 0; i < 10; i++) { const a = i * 0.63, x = l.x + Math.sin(a) * (l.halfX + 3), z = l.z + Math.cos(a) * (r + 3); if (Math.abs(x - (l.side > 0 ? f.east : f.west)) > STREET.walk1 && Math.abs(z - l.z) > 4) f.trees.push({ x, z, s: 1.1, color: 0x4f8a48 }); }
}

/** Tanah di sekeliling batas stasiun; bagian dalam milik modul stasiun. */
function layGround({ kit, farKit, west, east, z0, z1 }: Frame): void {
  const y = Y - 0.03, inner = EDGE;
  kit.flat(west, z0 - 0.01, west + inner, z1, y, TONE.gravel); kit.flat(east - inner, z0 - 0.01, east, z1, y, TONE.gravel); // lantai celah, rata tanah
  kit.flat(west - FAR, z0 - RIM, west, z1 + RIM, y, TONE.block); kit.flat(east, z0 - RIM, east + FAR, z1 + RIM, y, TONE.block);
  kit.flat(west, z0 - RIM, east, z0, y, TONE.block); kit.flat(west, z1, east, z1 + RIM, y, TONE.block);
  farKit.flat(west - FAR, z0 - FAR, east + FAR, z0 - RIM, y, TONE.block); farKit.flat(west - FAR, z1 + RIM, east + FAR, z1 + FAR, y, TONE.block);
}

function layRoad(f: Frame, side: 1 | -1): void {
  const { kit, crossings, at } = f, a = f.z0 - RIM, b = f.z1 + RIM;
  const strip = (u0: number, u1: number, za: number, zb: number, y: number, hex: number, glow = 0) => { const p = at(side, u0), q = at(side, u1); kit.flat(Math.min(p, q), za, Math.max(p, q), zb, Y + y, hex, glow); };
  strip(STREET.road0, STREET.road1, a, b, 0.03, TONE.asphalt);
  strip(0, STREET.road0, a, b, 0.12, TONE.walk); strip(STREET.road0 - 0.2, STREET.road0, a, b, 0.15, TONE.kerb);
  const mid = (STREET.road0 + STREET.road1) / 2;
  let from = a;
  for (const z of [...crossings, b]) {
    strip(STREET.road1, STREET.walk1 + 0.2, from, Math.min(b, z - 4), 0.12, TONE.walk); strip(STREET.road1, STREET.road1 + 0.2, from, Math.min(b, z - 4), 0.15, TONE.kerb);
    for (let d = from + 4; d < z - 9; d += 6) strip(mid - 0.07, mid + 0.07, d, d + 3, 0.07, TONE.line, 0.1);
    if (z < b) {
      strip(STREET.road1, STREET.walk1 + 90, z - 3.6, z + 3.6, 0.03, TONE.asphalt);
      for (let u = STREET.road0 + 0.5; u < STREET.road1 - 0.3; u += 0.95) strip(u, u + 0.5, z - 7.4, z - 4.6, 0.07, TONE.line, 0.12);
      for (const dz of [-4.4, 4.4]) { const x = at(side, STREET.road1 + 0.5); kit.box(x, Y, z + dz, 0.14, 4.6, 0.14, TONE.steel); kit.box(x - side * 0.9, Y + 4.4, z + dz, 1.5, 0.42, 0.3, 0x30363f); kit.box(x - side * (dz > 0 ? 1.3 : 0.5), Y + 4.48, z + dz, 0.26, 0.26, 0.4, dz > 0 ? 0x2ff0b0 : 0xff4030, { glow: 1.8 }); }
    }
    from = z + 4;
  }
  fence(f, side, a, b);
}

/** Pagar beton + kawat di sisi stasiun, dengan semak. */
function fence(f: Frame, side: 1 | -1, a: number, b: number): void {
  const x = f.at(side, 0.25);
  f.kit.box(x, Y, (a + b) / 2, 0.24, 0.9, b - a, 0xa9a59b);
  for (const h of [1.25, 1.65, 2.05]) f.kit.box(x, Y + h, (a + b) / 2, 0.05, 0.05, b - a, 0x7f8c86);
  for (let z = a; z < b; z += 3.2) f.kit.box(x, Y + 0.9, z, 0.09, 1.25, 0.09, 0x7f8c86);
  for (let z = f.z0 - 40; z < f.z1 + 40; z += 1.1) if (f.rng() < 0.75) f.kit.blob(f.at(side, 1.1), Y + 0.5, z, 0.55, 0.45, f.rng() < 0.5 ? 0x4f7a44 : 0x3f6b46);
}

function layPoles(f: Frame, side: 1 | -1): void {
  const { kit, rng, wires, at } = f, px = at(side, STREET.poleAt), step = 23, first = f.z0 - 130, last = f.z1 + 130, top = Y + 10.4;
  for (let z = first, i = 0; z < last; z += step, i++) {
    kit.tube(px, Y, z, 0.2, 0.14, 10.8, 6, 0x9a958c); kit.box(px, top - 0.3, z, 2.2, 0.13, 0.13, TONE.steel); kit.box(px, top - 1.5, z, 1.7, 0.13, 0.13, TONE.steel);
    if (i % 2) kit.tube(px + 0.45, top - 3.2, z, 0.34, 0.34, 1.1, 8, 0xc3c7c8);
    for (const [dx, y] of [[-1, top], [0, top], [1, top], [-0.8, top - 1.2], [0.8, top - 1.2], [0.2, top - 3.4]] as const) wire(wires, px + dx, y, z, px + dx, y, z + step, 0.55);
    for (let k = 0; k < 2; k++) wire(wires, px, top - 1.6 - k, z, at(side, STREET.walk1), Y + 5 + rng() * 4, z + (rng() - 0.5) * 14, 0.3);
  }
  const lx = at(side, STREET.lampAt);
  for (let z = first, i = 0; z < last; z += 19, i++) {
    kit.tube(lx, Y, z, 0.1, 0.07, 6.4, 5, 0x3e4750); kit.box(lx + side * 0.75, Y + 6.35, z, 1.6, 0.1, 0.12, 0x3e4750); kit.box(lx + side * 1.4, Y + 6.2, z, 0.7, 0.14, 0.32, 0xfff0cf, { glow: 2 });
    f.lights.push({ x: lx + side * 1.4, y: Y + 6.1, z, size: 2.6, color: 0xffb25e });
    f.pools.push({ x: lx + side * 1.2, y: Y + 0.2, z, size: 7.5, color: 0xff9d4a });
    if (z > f.z0 - 75 && z < f.z1 + 75) f.trees.push({ x: lx, z: z + 9.5, s: 0.9 + rng() * 0.35, color: f.landmark?.slug === 'taman-sakura' ? 0xffb0c8 : [0x5b9450, 0x4a8547, 0x7aa352][i % 3]! });
  }
}

/** Kabel melengkung sebagai pasangan titik garis. */
export function wire(out: number[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number): void {
  const n = 5, p = (i: number) => { const t = i / n; return [ax + (bx - ax) * t, ay + (by - ay) * t - sag * 4 * t * (1 - t), az + (bz - az) * t] as const; };
  for (let i = 0; i < n; i++) out.push(...p(i), ...p(i + 1));
}

/** Rel jalur permukaan berlanjut keluar dari batas stasiun sampai jembatan jalan. */
function layRails(f: Frame, end: 1 | -1): void {
  const { kit, rail, wires } = f, za = end > 0 ? f.z1 : f.z0, zb = za + end * RIM, lo = Math.min(za, zb), hi = Math.max(za, zb);
  if (!rail.tracks.length) { kit.flat(rail.x0, lo, rail.x1, hi, Y + 0.01, 0x8b8577); return; }
  const x0 = Math.min(...rail.tracks) - 2.6, x1 = Math.max(...rail.tracks) + 2.6;
  kit.flat(x0, lo, x1, hi, Y, TONE.ballast);
  for (let i = 0; i < 46; i++) { const z = za + end * (1 + f.rng() * REACH), wx = x0 + f.rng() * (x1 - x0); if (rail.tracks.every((t) => Math.abs(t - wx) > 2)) kit.blob(wx, Y, z, 0.35 + f.rng() * 0.3, 0.3, i % 2 ? 0x6f8a4a : 0x587a44); }
  if (rail.laid.includes(end)) return;
  for (const x of rail.tracks) {
    kit.flat(x - 1.7, lo, x + 1.7, hi, Y + 0.012, TONE.bed); kit.box(x + 2.2, Y, (lo + hi) / 2, 0.34, 0.16, hi - lo, TONE.trough);
    for (let d = 0.4; d < RIM; d += 0.75) { const z = za + end * d; kit.flat(x - 1.15, z - 0.13, x + 1.15, z + 0.13, Y + 0.03, TONE.sleeper); }
    for (const s of [-0.55, 0.55]) kit.box(x + s, Y + 0.03, (lo + hi) / 2, 0.08, 0.14, hi - lo, TONE.rail);
    wires.push(x, Y + 5.27, lo, x, Y + 5.27, hi);
  }
  for (let d = 12; d < REACH; d += 34) {
    const z = za + end * d;
    for (const x of [x0 - 0.3, x1 + 0.3]) kit.box(x, Y, z, 0.28, 6.7, 0.28, TONE.steel);
    kit.box((x0 + x1) / 2, Y + 6.3, z, x1 - x0 + 0.9, 0.3, 0.24, TONE.steel); kit.box((x0 + x1) / 2, Y + 5.7, z, x1 - x0 + 0.6, 0.1, 0.1, TONE.steel);
    for (const x of rail.tracks) kit.box(x, Y + 5.3, z, 0.08, 1, 0.08, 0x8f5a4a);
    f.lights.push({ x: x0 - 0.3, y: Y + 3.4, z, size: 1.5, color: d % 68 < 34 ? 0x36ffa0 : 0xff5038 });
  }
}

/** Jembatan jalan yang menutup ujung rel, lengkap dengan lampu jalan. */
function layOverpass(f: Frame, end: 1 | -1): void {
  const { kit } = f, z = (end > 0 ? f.z1 : f.z0) + end * OVERPASS_AT, w = f.east - f.west + 70, x = (f.east + f.west) / 2, deck = Y + OVERPASS_Y;
  kit.box(x, deck, z, w, 1.1, 9, 0x99a0a6); kit.box(x, deck + 1.1, z - end * 4.3, w, 1, 0.3, 0x7fa08f); kit.box(x, deck + 0.25, z - end * 4.55, w, 0.24, 0.1, 0xffd79a, { glow: 1.1 });
  for (const px of [f.rail.x0 - 1, f.rail.x1 + 1, f.west - 24, f.east + 24]) kit.box(px, Y, z, 1.6, OVERPASS_Y, 5, 0x8a9096);
  for (let i = 0; i <= 6; i++) { const lx = x - w / 2 + (w * i) / 6; kit.box(lx, deck + 1.1, z, 0.14, 5, 0.14, TONE.steel); f.lights.push({ x: lx, y: deck + 6.2, z, size: 3, color: 0xffb25e }); }
}

/** Pejalan kaki kecil di trotoar, sekadar tanda kehidupan. */
function layPeople(f: Frame): void {
  const n = Math.round(16 + f.crowd * 74), coats = [0x2f3a56, 0x8a3b3b, 0xd8cfc0, 0x3f6656, 0x6b5a86, 0xd0a03f, 0x30343c];
  for (let i = 0; i < n; i++) {
    const side = f.rng() < 0.5 ? -1 : 1, z = f.z0 - 40 + f.rng() * (f.z1 - f.z0 + 80), x = f.at(side, f.rng() < 0.3 ? 2 : STREET.road1 + 0.5 + f.rng() * 1.6), h = 1.5 + f.rng() * 0.25;
    f.kit.tube(x, Y + 0.12, z, 0.16, 0.2, h * 0.46, 5, 0x2a2e3a); f.kit.tube(x, Y + 0.12 + h * 0.46, z, 0.27, 0.19, h * 0.38, 6, coats[i % 7]!); f.kit.blob(x, Y + 0.12 + h * 0.94, z, 0.14, 0.16, i % 3 ? 0x2a211d : 0x5a4030);
  }
}
