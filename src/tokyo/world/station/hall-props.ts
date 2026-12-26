import { type Prop, HALL_DEPTH } from '../../types.ts';
import { type Batch, Frame, type Fx, type RGB, dim, frameOf, rgb } from './batch.ts';
import { DARK, type HallKit, type HallLayers, type Kit, LAMP, STEEL, barrier, staff } from './kit.ts';
import { shop, shutter } from './shops.ts';

const METAL = rgb('#d5dae0'), GO: RGB = [0.2, 1.1, 0.6], BLUE: RGB = [0.25, 0.65, 1.2];

export function vending(b: Batch, fx: Fx, k: Kit, f: Frame, u0: number, y: number, model: number): void {
  const body = rgb(['#c22d26', '#245fb0', '#dcdcd6'][model]!);
  f.box(b, u0 + 0.03, u0 + 0.97, y, y + 1.86, 0.05, 0.85, body);
  f.panel(b, u0 + 0.04, u0 + 0.96, y + 0.12, y + 1.84, 0.04, k.atlas.uv(`minuman:${model}`), [1.12, 1.12, 1.12]);
  const [x, z] = f.at(u0 + 0.5, -0.6);
  fx.pool(x, z, 1.1, 1.1, y, [0.8, 0.95, 1], 0.24);
  fx.halo(f, u0 + 0.5, y + 1.2, 0, 1, 1.2, [0.8, 0.95, 1], 0.12);
}

export function bin(b: Batch, f: Frame, u: number, y: number): void {
  for (const [i, c] of ['#2f7fc0', '#3f9b62', '#8a8f99'].entries()) { f.box(b, u + i * 0.36, u + i * 0.36 + 0.33, y, y + 0.85, 0.1, 0.45, STEEL); f.box(b, u + i * 0.36, u + i * 0.36 + 0.33, y + 0.85, y + 0.97, 0.1, 0.45, rgb(c)); f.panel(b, u + i * 0.36 + 0.1, u + i * 0.36 + 0.23, y + 0.62, y + 0.75, 0.09, undefined, DARK); }
}

/** Satu deret gerbang tiket: kabinet dengan lampu panah, pembaca kartu, sirip terbuka. */
function gateRow(L: HallLayers, k: Kit, x: number, isWest: boolean): void {
  const b = L.main, W0 = x - 0.35, W1 = x + 1.35;
  for (const z of [2, 4, 6, 8, 10, 12]) {
    const c = z + 0.5;
    b.box(W0, W1, 0, 0.92, c - 0.24, c + 0.24, METAL, 0.6); b.box(W0 + 0.02, W1 - 0.02, 0.92, 0.98, c - 0.26, c + 0.26, DARK);
    b.box(W0 + 0.1, W1 - 0.1, 0.5, 0.56, c - 0.25, c + 0.25, k.accent, 1);
    for (const [px, side] of [[W0, -1], [W1, 1]] as const) {
      const f = side < 0 ? new Frame(px, c - 0.2, 0, 1) : new Frame(px, c + 0.2, 0, -1), isGo = (z / 2 + (side > 0 ? 1 : 0)) % 3 !== 0;
      f.panel(b, 0.03, 0.37, 0.56, 0.9, -0.012, k.atlas.uv(isGo ? 'go' : 'stop'), [1.2, 1.2, 1.2]);
      b.floor(Math.min(px, px - side * 0.36), Math.max(px, px - side * 0.36), c - 0.17, c + 0.17, 0.99, BLUE);
      b.floor(Math.min(px - side * 0.05, px - side * 0.31), Math.max(px - side * 0.05, px - side * 0.31), c - 0.11, c + 0.11, 0.995, rgb('#0d1c33'));
    }
    for (const s of [-1, 1]) b.box(x + 0.46, x + 0.54, 0.35, 0.8, Math.min(c + s * 0.24, c + s * 0.34), Math.max(c + s * 0.24, c + s * 0.34), rgb('#e8613c'));
    L.fx.shadow(W0, W1, c - 0.24, c + 0.24, 0, 0.55, 0.4);
    L.fx.pool(isWest ? W1 + 0.6 : W0 - 0.6, c + 1, 0.9, 0.7, 0, GO, 0.13);
  }
  fences(L, x);
}
function fences(L: HallLayers, x: number): void {
  for (const [z0, z1] of [[0, 2.2], [12.8, HALL_DEPTH]] as const) {
    L.main.box(x + 0.44, x + 0.56, 0, 0.12, z0, z1, DARK); L.main.box(x + 0.44, x + 0.56, 1.25, 1.31, z0, z1, STEEL);
    new Frame(x + 0.5, z1, 0, -1).panel(L.glass, 0, z1 - z0, 0.12, 1.25, 0); new Frame(x + 0.5, z0, 0, 1).panel(L.glass, 0, z1 - z0, 0.12, 1.25, 0);
  }
}
function gateHeader(L: HallLayers, k: HallKit, x: number): void {
  const b = L.signs;
  b.box(x + 0.35, x + 0.65, 2.95, 3.62, 2.1, 12.9, k.deep, 0.9, true); b.box(x + 0.33, x + 0.67, 2.9, 2.96, 2.1, 12.9, LAMP, 1, true);
  for (const z of [2.3, 12.6]) L.main.box(x + 0.42, x + 0.58, 0, k.room.ceiling, z - 0.08, z + 0.08, STEEL);
  for (const f of [new Frame(x + 0.66, 7.5 + 3.9, 0, -1), new Frame(x + 0.34, 7.5 - 3.9, 0, 1)]) {
    f.panel(b, 0, 2.5, 3.02, 3.56, -0.01, k.atlas.uv('gerbang'), [1.1, 1.1, 1.1]);
    f.panel(b, 2.9, 4.9, 3.0, 3.58, -0.01, k.atlas.uv('stasiun'), [1.1, 1.1, 1.1]);
    f.panel(b, 5.3, 7.8, 3.02, 3.56, -0.01, k.atlas.uv('gerbang'), [1.1, 1.1, 1.1]);
  }
}

function booth(L: HallLayers, k: Kit, p: Prop): void {
  const b = L.main, f = frameOf(p);
  f.box(b, 0, 2, 0, 1.02, 0, 1.9, rgb('#e8e6de')); f.box(b, -0.04, 2.04, 1.02, 1.08, -0.18, 1.94, k.wood); f.box(b, 0, 2, 0.45, 0.56, -0.01, 1.91, k.accent, 1);
  f.panel(b, 0, 2, 1.08, 2.5, 1.85, undefined, rgb('#c9d6df'), rgb('#f7f2e4'));
  for (const u of [0, 1.92]) f.box(b, u, u + 0.08, 1.08, 2.5, 0, 0.08, DARK);
  f.box(b, 0.95, 1.35, 1.08, 1.4, 0.35, 0.4, DARK); f.box(b, 0.1, 0.5, 1.3, 2.1, 1.8, 1.84, rgb('#e9b84d'));
  staff(b, f, 0.65, 0.9, rgb('#2a3f78'));
  f.box(b, -0.06, 2.06, 2.5, 2.98, -0.1, 1.95, rgb('#24489c'), 0.9, true); f.panel(b, 0.1, 1.9, 2.53, 2.96, -0.11, k.atlas.uv('petugas'), [1.12, 1.12, 1.12]);
  L.fx.shadow(p.rect.x0, p.rect.x1, p.rect.z0, p.rect.z1, 0, 0.5);
  const [x, z] = f.at(1, -0.8); L.fx.pool(x, z, 1.8, 1.4, 0, [1, 0.92, 0.75], 0.2);
}

function ticketMachines(L: HallLayers, k: Kit, p: Prop): void {
  const f = frameOf(p), b = L.main;
  f.box(b, -0.05, 3.05, 0, 2.35, 0.35, 1, dim(k.deep, 1.1));
  for (let i = 0; i < 3; i++) { f.box(b, i + 0.06, i + 0.94, 0.02, 1.62, 0.12, 0.5, METAL); f.panel(b, i + 0.1, i + 0.9, 0.5, 1.6, 0.11, k.atlas.uv('tiket'), [1.12, 1.12, 1.12]); }
  f.box(b, 0, 3, 1.75, 2.3, 0.28, 0.36, rgb('#f3f1e8')); // papan tarif: kotak warna abstrak
  for (let i = 0; i < 24; i++) f.panel(b, 0.12 + (i % 12) * 0.235, 0.3 + (i % 12) * 0.235, i < 12 ? 2.06 : 1.84, i < 12 ? 2.2 : 1.98, 0.27, undefined, i % 5 === 2 ? k.accent : rgb(i % 3 ? '#6f86a8' : '#d9a441'));
  const [x, z] = f.at(1.5, -0.6); L.fx.pool(x, z, 2.2, 1.4, 0, [0.75, 0.9, 1], 0.22);
  L.fx.shadow(p.rect.x0, p.rect.x1, p.rect.z0, p.rect.z1, 0, 0.5);
}

function lockers(L: HallLayers, k: Kit, p: Prop): void {
  const f = frameOf(p);
  f.box(L.main, 0, 4, 0, 2.05, 0.1, 1, rgb('#4b5468'));
  for (const u of [0.02, 2]) f.panel(L.main, u, u + 1.98, 0.08, 2.02, 0.09, k.atlas.uv('loker'), [0.72, 0.72, 0.74], [1, 1, 1]);
  L.fx.shadow(p.rect.x0, p.rect.x1, p.rect.z0, p.rect.z1, 0, 0.5);
}

const QUIET = 70; // ribu penumpang per hari; di bawah ini sebagian toko tutup
export function buildHallProps(L: HallLayers, k: HallKit): void {
  const { room } = k;
  for (const [x, on, isWest] of [[k.plan.gates.barat, room.hasWest, true], [k.plan.gates.timur, room.hasEast, false]] as const) if (on) { gateRow(L, k, x, isWest); gateHeader(L, k, x); }
  for (const m of room.mouths) if (m.isClosed) barrier(L.main, m.isSouth ? new Frame(m.rect.x1, HALL_DEPTH, -1, 0) : new Frame(m.rect.x0, 0, 1, 0), 0);
  for (const p of room.props) {
    switch (p.kind) {
      case 'toko': if (k.plan.riders < QUIET && p.seed % 5 < 2) shutter(L.main, k, p); else shop(L.main, L.fx, k, p); L.fx.shadow(p.rect.x0, p.rect.x1, p.rect.z0, p.rect.z1, 0, 0.3, 0.5); break;
      case 'mesin-minuman': { const f = frameOf(p); for (let i = 0; i < 3; i++) vending(L.main, L.fx, k, f, i, 0, (p.seed + i) % 3); L.fx.shadow(p.rect.x0, p.rect.x1, p.rect.z0, p.rect.z1, 0, 0.5); bin(L.main, f, 3.05, 0); break; }
      case 'petugas': booth(L, k, p); break;
      case 'mesin-tiket': ticketMachines(L, k, p); break;
      case 'loker': lockers(L, k, p); break;
      default: break;
    }
  }
}
