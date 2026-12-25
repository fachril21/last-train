import { CARS, PLATFORM_Y, type Platform, type Prop, type Track } from '../../types.ts';
import { type Batch, Frame, Fx, type RGB, WHITE, dim, frameOf, rgb } from './batch.ts';
import { DARK, type DetailLayers, type Kit, LAMP, STEEL, doubleSign } from './kit.ts';
import { bin, vending } from './hall-props.ts';
import { staff } from './shops.ts';
import { span } from './tracks.ts';

const Y = PLATFORM_Y, SNACK = ['#e2553f', '#f2b134', '#3f9b62', '#3b7fc4', '#f0ede2', '#c95d9a'].map(rgb);

function doorMarks(b: Batch, k: Kit, t: Track): void {
  const s = t.side, color = rgb(t.service.line.color), y = Y + 0.014;
  t.doors.forEach((d, i) => {
    const car = Math.floor(i / (t.doors.length / CARS)) + 1, edge = d.x + s * 0.5;
    const at = (a: number): number => edge - s * a; // a = jarak dari tepi peron
    b.quad([at(2.35), y, d.z - s * 0.5, at(2.35), y, d.z + s * 0.5, at(1.65), y, d.z + s * 0.5, at(1.65), y, d.z - s * 0.5], WHITE, WHITE, k.atlas.uv(`gerbong:${t.service.line.color}:${car}`));
    for (const o of [-0.72, 0.72]) b.floor(Math.min(at(0.45), at(0.8)), Math.max(at(0.45), at(0.8)), d.z + o - 0.05, d.z + o + 0.05, y, color);
    for (const o of [-0.72, 0.72]) b.floor(Math.min(at(1.3), at(2.9)), Math.max(at(1.3), at(2.9)), d.z + o - 0.05, d.z + o + 0.05, y, color);
  });
}

function hangingSigns(b: Batch, k: Kit, p: Platform): void {
  const cx = (p.area.x0 + p.area.x1) / 2, west = `rel:${p.tracks[0].number}`, east = `rel:${p.tracks[1].number}`;
  for (const s of [5, 21, 45]) {
    const [z] = span(p, s, s);
    // Muka +z dibaca saat berjalan ke -z: barat ada di kiri.
    doubleSign(b, k.atlas, cx - 1.82, z, [0, 1], Y + 2.62, 0.6, ['panah:kiri', west], [west, 'panah:kanan'], Y + 3.5);
    doubleSign(b, k.atlas, cx + 1.82, z, [0, 1], Y + 2.62, 0.6, [east, 'panah:kanan'], ['panah:kiri', east], Y + 3.5);
  }
}

function bench(b: Batch, fx: Fx, k: Kit, p: Platform, prop: Prop): void {
  const { x0, x1, z0, z1 } = prop.rect, cx = (x0 + x1) / 2, seat = rgb(p.service.line.color);
  for (const f of [new Frame(cx + 0.7, z1, 0, -1), new Frame(cx - 0.7, z0, 0, 1)]) {
    const n = 3, w = (z1 - z0) / n;
    for (let i = 0; i < n; i++) { f.box(b, i * w + 0.05, (i + 1) * w - 0.05, Y + 0.4, Y + 0.47, 0, 0.5, seat, 0.8, true); f.box(b, i * w + 0.05, (i + 1) * w - 0.05, Y + 0.5, Y + 0.95, 0.5, 0.57, dim(seat, 0.85)); }
    f.box(b, 0.05, z1 - z0 - 0.05, Y + 0.32, Y + 0.4, 0.18, 0.3, STEEL, 0.8, true); for (const u of [0.25, z1 - z0 - 0.35]) f.box(b, u, u + 0.1, Y, Y + 0.34, 0.18, 0.3, DARK);
    f.panel(b, 0.02, 1.98, Y + 1.2, Y + 1.78, 0.64, k.atlas.uv(`nama:${p.service.id}`), [1.06, 1.06, 1.06]);
  }
  b.box(cx - 0.05, cx + 0.05, Y + 1.14, Y + 1.84, z0 - 0.04, z0 + 2.04, DARK, 1, true); for (const z of [z0 + 0.1, z1 - 0.18]) b.box(cx - 0.04, cx + 0.04, Y, Y + 1.2, z, z + 0.08, STEEL);
  fx.shadow(x0 + 0.3, x1 - 0.3, z0, z1, Y, 0.5);
}

function kiosk(b: Batch, fx: Fx, k: Kit, prop: Prop): void {
  const { x0, x1, z0, z1 } = prop.rect, len = z1 - z0, green = k.deep, warm = rgb('#fff0cf');
  b.box(x0, x1, Y, Y + 0.95, z0, z1, green, 0.5); b.box(x0 - 0.12, x1 + 0.12, Y + 0.95, Y + 1.02, z0 - 0.05, z1 + 0.05, k.wood);
  b.box(x0 + 0.75, x1 - 0.75, Y + 1.02, Y + 2.2, z0 + 0.1, z1 - 0.1, dim(warm, 0.95), 0.9);
  b.box(x0 - 0.3, x1 + 0.3, Y + 2.2, Y + 2.62, z0 - 0.2, z1 + 0.2, green, 0.85, true); b.box(x0 - 0.2, x1 + 0.2, Y + 2.17, Y + 2.2, z0 - 0.1, z1 + 0.1, LAMP, 1, true);
  for (const [f, u] of [[new Frame(x1, z1, 0, -1), 0.6], [new Frame(x0, z0, 0, 1), 0.6]] as const) {
    f.panel(b, 0.1, len - 0.1, Y + 1.04, Y + 2.15, 0.74, k.atlas.uv('isi:0'), [1, 1, 1], [1.15, 1.15, 1.15]);
    f.panel(b, 0.35, 2.65, Y + 2.24, Y + 2.58, -0.31, k.atlas.uv('toko:0'), [1.15, 1.15, 1.15]);
    for (let i = 0; i < 22; i++) { const a = 0.1 + (i % 11) * 0.255, d = 0.05 + Math.floor(i / 11) * 0.24; f.box(b, a, a + 0.2, Y + 1.02, Y + 1.12 + ((i * 7) % 5) * 0.025, d, d + 0.18, SNACK[(i * 5 + prop.seed) % SNACK.length]!); }
    staff(b, f, u + 0.9, 0.62, rgb('#2f7a66'));
    const [px, pz] = f.at(1.5, -0.8); fx.pool(px, pz, 1.5, 2.2, Y, [1, 0.85, 0.6], 0.3);
  }
  for (const z of [z0, z1 - 0.08]) for (const x of [x0, x1 - 0.08]) b.box(x, x + 0.08, Y + 1, Y + 2.2, z, z + 0.08, STEEL);
  fx.shadow(x0, x1, z0, z1, Y, 0.55);
}

function drinks(b: Batch, fx: Fx, k: Kit, prop: Prop): void {
  const { x0, x1, z0, z1 } = prop.rect, mid = (x0 + x1) / 2;
  const halves = [{ x0: mid, x1, z0, z1 }, { x0, x1: mid, z0, z1 }];
  for (const [i, rect] of halves.entries()) { const f = frameOf({ rect, facing: i ? 'barat' : 'timur' }); vending(b, fx, k, f, 0, Y, (prop.seed + i) % 3); vending(b, fx, k, f, 1, Y, (prop.seed + i + 1) % 3); if (!i) bin(b, f, 2.1, Y); }
  fx.shadow(x0, x1, z0, z1, Y, 0.5);
}

export function buildDetail(D: DetailLayers, fx: Fx, k: Kit, p: Platform): void {
  for (const t of p.tracks) doorMarks(D.lit, k, t);
  hangingSigns(D.signs, k, p);
  const inside = (r: Prop['rect']): boolean => r.x0 >= p.area.x0 && r.x1 <= p.area.x1 && r.z0 >= p.area.z0 && r.z1 <= p.area.z1;
  for (const prop of k.plan.props) {
    if (prop.y !== Y || !inside(prop.rect)) continue;
    if (prop.kind === 'bangku') bench(D.solid, fx, k, p, prop);
    else if (prop.kind === 'kios') kiosk(D.lit, fx, k, prop);
    else if (prop.kind === 'mesin-minuman') drinks(D.lit, fx, k, prop);
    else if (prop.kind === 'pilar') pillarAds(D.lit, k, prop);
  }
  const clockAt = span(p, 33.5, 33.5)[0], cx = (p.area.x0 + p.area.x1) / 2, black: RGB = [0.05, 0.05, 0.07];
  D.lit.box(cx - 0.02, cx + 0.02, Y + 3.0, Y + 3.5, clockAt - 0.02, clockAt + 0.02, STEEL); D.lit.box(cx - 0.62, cx + 0.62, Y + 2.64, Y + 3.06, clockAt - 0.08, clockAt + 0.08, black, 1, true);
}
function pillarAds(b: Batch, k: Kit, prop: Prop): void {
  const cx = (prop.rect.x0 + prop.rect.x1) / 2, cz = (prop.rect.z0 + prop.rect.z1) / 2;
  for (const [i, f] of [new Frame(cx - 0.42, cz + 0.32, 1, 0), new Frame(cx + 0.42, cz - 0.32, -1, 0)].entries()) { f.box(b, 0, 0.84, Y + 0.95, Y + 2.15, -0.05, 0, DARK); f.panel(b, 0.04, 0.8, Y + 1, Y + 2.1, -0.055, k.atlas.uv(`iklan:${(prop.seed + i * 3) % 8}`), [1.08, 1.08, 1.08]); }
}
/** Jam peron: letak muka yang digambar papan dinamis. */
export function clockSpots(p: Platform): readonly { readonly x: number; readonly z: number }[] { return [{ x: (p.area.x0 + p.area.x1) / 2, z: span(p, 33.5, 33.5)[0] }]; }
