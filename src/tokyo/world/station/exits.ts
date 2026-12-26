import { HALL_CEILING, HALL_DEPTH } from '../../types.ts';
import { type Batch, Frame, type RGB, blend, dim, rgb } from './batch.ts';
import { CONCRETE, DARK, type HallKit, type HallLayers, LAMP, STEEL, tactile } from './kit.ts';

const DECK = 11, STREET_Y = -6.2, // jalan di bawah aula yang berdiri di atas rel
   PAVE = rgb('#a9a39a'), PAVE_ALT = rgb('#968f86'), LEAF = rgb('#4c8a4f');

/** Dek pejalan kaki di luar gerbang: paving, pagar, pohon, lampu jalan. dir -1 = barat. */
function deck(L: HallLayers, edge: number, dir: 1 | -1, isGrounded: boolean): void {
  const b = L.deck, x0 = Math.min(edge, edge + dir * DECK), x1 = Math.max(edge, edge + dir * DECK);
  for (let i = 0; i < DECK; i++) for (let j = 0; j < 6; j++) b.floor(x0 + i, x0 + i + 1, -2 + j * 3, 1 + j * 3, -0.02, (i + j) % 2 ? PAVE : PAVE_ALT);
  tactile(L.tactile, 'x', x0, x1, 7.5, -0.02, 0);
  for (const z of [0.2, 13.8]) { tree(b, edge + dir * 4.5, z); tree(b, edge + dir * 8.5, z); streetLamp(L, edge + dir * 6.5, z); }
  if (isGrounded) return; // setinggi jalan: tanpa jembatan dan pagar
  b.box(x0, x1, -0.9, -0.03, -2, 16, dim(CONCRETE, 0.8), 0.6);
  for (const x of [x0 + 1, x1 - 1.4]) for (const z of [-1.4, 15]) b.box(x, x + 0.6, STREET_Y, -0.9, z, z + 0.6, CONCRETE, 0.5);
  for (const z of [-2, 15.9]) rail(b, x0, x1, z, z + 0.08);
  const end = edge + dir * DECK;
  b.box(Math.min(end, end - dir * 0.08), Math.max(end, end - dir * 0.08), 1.02, 1.1, -2, 16, STEEL);
  for (let z = -2; z <= 16; z += 1) b.box(end - 0.03, end + 0.03, 0, 1.05, z - 0.03, z + 0.03, STEEL);
}
function rail(b: Batch, x0: number, x1: number, z0: number, z1: number): void {
  b.box(x0, x1, 1.02, 1.1, z0, z1, STEEL);
  for (let x = x0; x <= x1; x += 1) b.box(x - 0.03, x + 0.03, 0, 1.05, z0, z1, STEEL);
}
function tree(b: Batch, x: number, z: number): void {
  b.box(x - 0.6, x + 0.6, 0, 0.45, z - 0.6, z + 0.6, rgb('#7b6a5a')); b.cyl(x, z, 0.09, 0.4, 2, rgb('#6b4a32'), 6);
  b.cyl(x, z, 0.75, 1.7, 2.7, LEAF, 7, 1); b.cyl(x, z, 1, 2.7, 3.5, blend(LEAF, [0.5, 0.75, 0.3], 0.3), 7, 0.25, 0.9);
}
function streetLamp(L: HallLayers, x: number, z: number): void {
  L.deck.cyl(x, z, 0.06, 0, 3.6, DARK, 6); L.deckLit.cyl(x, z, 0.2, 3.6, 3.95, LAMP, 8, 0.14, 1);
  L.deckFx.pool(x, z, 3.2, 3.2, -0.02, [1, 0.75, 0.42], 0.55);
}

/** Muka luar aula, dilihat dari peron permukaan. */
function facade(L: HallLayers, k: HallKit): void {
  const W = k.room.width, b = L.facade, wall: RGB = blend(rgb('#cfcac0'), k.accent, 0.12);
  for (const isSouth of [true, false]) {
    const f = isSouth ? new Frame(0, HALL_DEPTH + 0.3, 1, 0) : new Frame(W, -0.3, -1, 0), stairs = k.room.mouths.filter((m) => m.isSouth === isSouth).map((m) => (isSouth ? [m.rect.x0, m.rect.x1] : [W - m.rect.x1, W - m.rect.x0]) as [number, number]);
    const isStair = (u: number): boolean => stairs.some(([a, c]) => u > a && u < c); // mulut tangga tidak boleh tertutup jendela
    const pieces = (u0: number, u1: number, draw: (a: number, c: number) => void): void => { let from = u0; for (const [a, c] of [...stairs.filter((s) => s[1] > u0 && s[0] < u1).sort((p, q) => p[0] - q[0]), [u1, u1]] as const) { if (a > from) draw(from, a); from = Math.max(from, c); } };
    f.panel(b, 0, W, 4.3, 5.4, 0, undefined, wall, dim(wall, 1.05)); pieces(0, W, (a, c) => f.panel(b, a, c, -0.5, 0.8, 0, undefined, dim(wall, 0.6), wall));
    f.box(b, 0, W, -1.1, -0.5, -0.35, 0, dim(k.deep, 1.1), 0.7, true); f.box(b, 0, W, 5.3, 5.5, -0.4, 0, dim(k.accent, 0.9));
    for (let u = 0; u < W; u += 4) {
      if (!isStair(u + 0.15)) f.box(b, u, u + 0.3, -0.5, 4.3, -0.08, 0, wall);
      pieces(u + 0.3, Math.min(W, u + 4), (a, c) => L.facadeLit.quad(panelPoints(f, a, c, 0.8, 4.3), dim(rgb('#ffe2ac'), 0.75), rgb('#ffeec9')));
    }
    for (const [a, c] of stairs) L.facadeLit.quad(panelPoints(f, a, c, 3.2, 4.3), dim(rgb('#ffe2ac'), 0.7), dim(rgb('#ffeec9'), 0.8));
    for (let u = 0; u < W; u += 1.24) if (!isStair(u)) f.box(b, u, u + 0.06, 0.8, 4.3, -0.05, 0, dim(wall, 0.7));
    if (k.room.isGrounded) continue; // rel layang lewat di tempat papan nama atap
    f.panel(L.facadeLit, W / 2 - 4, W / 2 + 4, 5.6, 7.8, 0, k.atlas.uv('stasiun'));
    f.box(b, W / 2 - 4.2, W / 2 + 4.2, 5.5, 7.9, 0.02, 0.3, DARK);
  }
  b.floor(0, W, 0, HALL_DEPTH, HALL_CEILING + 0.9, dim(CONCRETE, 0.8)); b.ceil(0, W, 0, HALL_DEPTH, -1.1, dim(CONCRETE, 0.12)); // kolong aula, dilihat dari rel
}
function panelPoints(f: Frame, u0: number, u1: number, y0: number, y1: number): number[] {
  const [ax, az] = f.at(u0, 0), [bx, bz] = f.at(u1, 0);
  return [ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az];
}

export function buildFacade(L: HallLayers, k: HallKit): void { if (!k.room.isEnclosed) facade(L, k); }
export function buildExits(L: HallLayers, k: HallKit): void {
  const { room } = k;
  if (room.isEnclosed) return;
  if (room.hasWest) deck(L, 0, -1, room.isGrounded);
  if (room.hasEast) deck(L, room.width, 1, room.isGrounded);
}
