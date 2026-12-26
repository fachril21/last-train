import { PLATFORM_LENGTH, type Platform, type Prop } from '../../types.ts';
import { Frame, WHITE, blend, dim, rgb } from './batch.ts';
import { CONCRETE, CREAM, DARK, type Kit, LAMP, STEEL, type WingLayers, floorUv, tactile, tileWall } from './kit.ts';
import { TUNNEL, type WingInfo, span } from './tracks.ts';

const COPING = 0.42, CANOPY_TO = 62;

function slab(L: WingLayers, p: Platform): void {
  const { x0, x1, z0, z1 } = p.area, Y = p.y, stone = rgb('#d6d2c8');
  L.floor.floor(x0 + COPING, x1 - COPING, z0, z1, Y, WHITE, floorUv(x0 + COPING, x1 - COPING, z0, z1));
  for (const [e, s] of [[x0, 1], [x1, -1]] as const) {
    const part = (a: number, b: number, c: typeof stone) => L.base.floor(Math.min(e + s * a, e + s * b), Math.max(e + s * a, e + s * b), z0, z1, Y, c);
    part(0, 0.1, rgb('#e0483a')); part(0.1, 0.32, stone); part(0.32, COPING, [1, 1, 1]);
    tactile(L.tactile, 'z', z0, z1, e + s * 1.05, Y, 1);
    const f = s > 0 ? new Frame(e, z0, 0, 1) : new Frame(e, z1, 0, -1);
    f.panel(L.base, 0, PLATFORM_LENGTH, Y - 0.22, Y, 0, undefined, dim(stone, 0.6), dim(stone, 0.8));
    f.panel(L.base, 0, PLATFORM_LENGTH, Y + TUNNEL.bed - 0.1, Y - 0.22, 0.12, undefined, dim(CONCRETE, 0.22), dim(CONCRETE, 0.5));
  }
}

function pillar(L: WingLayers, p: Platform, prop: Prop, top: number): void {
  const cx = (prop.rect.x0 + prop.rect.x1) / 2, cz = (prop.rect.z0 + prop.rect.z1) / 2, Y = p.y, color = rgb(p.service.line.color), hx = 0.55, hz = 0.32;
  const faces = [[new Frame(cx - hx, cz + hz, 1, 0), hx * 2, 0.82], [new Frame(cx + hx, cz - hz, -1, 0), hx * 2, 0.82], [new Frame(cx + hx, cz + hz, 0, -1), hz * 2, 0.95], [new Frame(cx - hx, cz - hz, 0, 1), hz * 2, 0.95]] as const;
  for (const [f, w, s] of faces) {
    tileWall(L.tile, f, 0, w, Y, Y + 1.2, 0, dim(WHITE, 0.5 * s), dim(WHITE, s)); tileWall(L.tile, f, 0, w, Y + 1.2, top, 0, dim(WHITE, s), dim(WHITE, 0.72 * s));
    f.panel(L.lit, 0, w, Y + 2.42, Y + 2.66, -0.012, undefined, color);
  }
  L.base.box(cx - hx - 0.04, cx + hx + 0.04, Y, Y + 0.22, cz - hz - 0.04, cz + hz + 0.04, DARK, 0.6);
  L.fx.shadow(cx - hx, cx + hx, cz - hz, cz + hz, Y, 0.55, 0.5);
}

function tunnelRoof(L: WingLayers, k: Kit, p: Platform): void {
  const x0 = p.area.x0 - TUNNEL.wall, x1 = p.area.x1 + TUNNEL.wall, cx = (x0 + x1) / 2, [z0, z1] = span(p, 0, PLATFORM_LENGTH), c = blend(CREAM, k.accent, 0.08), y = p.y + TUNNEL.head;
  // Pita terang mengikuti dua deret lampu, gelap di atas rel.
  const stops = [[x0, 0.2], [cx - 4, 0.42], [cx - 2, 0.9], [cx, 0.6], [cx + 2, 0.9], [cx + 4, 0.42], [x1, 0.2]] as const;
  for (let i = 1; i < stops.length; i++) { const [xa, ka] = stops[i - 1]!, [xb, kb] = stops[i]!; L.roof.quad([xa, y, z1, xa, y, z0, xb, y, z0, xb, y, z1], dim(c, ka), dim(c, kb)); }
  for (const s of [-4, 4]) L.roof.box(cx + s - 0.12, cx + s + 0.12, y - 0.35, y, z0, z1, dim(c, 0.6), 0.7, true);
  for (let z = p.area.z0 + 2.5; z < p.area.z1; z += 5) {
    for (const s of [-2, 2]) L.roofLit.box(cx + s - 0.13, cx + s + 0.13, y - 0.1, y, z - 1.8, z + 1.8, LAMP, 1, true);
    L.roof.box(cx - 4, cx + 4, y - 0.16, y, z + 2.35, z + 2.65, dim(c, 0.55), 0.7, true);
  }
}
function tunnelBack(L: WingLayers, k: Kit, p: Platform): void {
  const isSouth = p.wing === 'selatan', Y = p.y, z = span(p, PLATFORM_LENGTH, PLATFORM_LENGTH)[0], f = isSouth ? new Frame(p.area.x1, z, -1, 0) : new Frame(p.area.x0, z, 1, 0);
  tileWall(L.tile, f, 0, 8, Y, Y + 1.2, 0, dim(WHITE, 0.55), dim(WHITE, 0.9)); tileWall(L.tile, f, 0, 8, Y + 1.2, Y + TUNNEL.head, 0, dim(WHITE, 0.9), dim(WHITE, 0.65));
  f.box(L.base, 3.3, 4.7, Y, Y + 2.2, -0.04, 0, dim(k.deep, 1.2)); f.box(L.base, 4.45, 4.55, Y + 1, Y + 1.15, -0.1, -0.04, STEEL);
  f.panel(L.lit, 0.6, 2.6, Y + 1.3, Y + 1.9, -0.02, k.atlas.uv(`nama:${p.service.id}`)); f.panel(L.lit, 5.4, 6.7, Y + 0.7, Y + 2.5, -0.02, k.atlas.uv(`iklan:${p.tracks[1].number % 8}`));
}

/** Atap peron terbuka: dua bidang miring ke tengah, balok, deret lampu. */
function canopy(L: WingLayers, k: Kit, p: Platform): void {
  const cx = (p.area.x0 + p.area.x1) / 2, end = p.far ? PLATFORM_LENGTH : CANOPY_TO, Y = p.y, [z0, z1] = span(p, 0, end), mid = Y + 3.45, edge = Y + 3.75, w = 4.35, c = rgb('#e2ddd0'), roof = blend(rgb('#5d7f86'), k.accent, 0.25);
  L.roofLit.quad([cx - w, edge, z1, cx - w, edge, z0, cx, mid, z0, cx, mid, z1], dim(c, 0.72), dim(c, 0.5)); L.roofLit.quad([cx, mid, z1, cx, mid, z0, cx + w, edge, z0, cx + w, edge, z1], dim(c, 0.5), dim(c, 0.72));
  L.top.quad([cx - w, edge + 0.14, z1, cx, mid + 0.14, z1, cx, mid + 0.14, z0, cx - w, edge + 0.14, z0], dim(roof, 0.9), roof); L.top.quad([cx, mid + 0.14, z1, cx + w, edge + 0.14, z1, cx + w, edge + 0.14, z0, cx, mid + 0.14, z0], dim(roof, 0.8), dim(roof, 0.9));
  for (const x of [cx - w, cx + w]) L.roof.box(x - 0.05, x + 0.05, edge - 0.12, edge + 0.16, z0, z1, dim(k.accent, 0.85), 0.8, true);
  for (const [z, i] of [[z0, 0], [z1, 1]] as const) L.roof.box(cx - w, cx + w, mid - 0.1, edge + 0.14, z - (i ? 0.08 : 0), z + (i ? 0 : 0.08), dim(k.accent, 0.8), 0.8, true);
  for (let z = p.area.z0 + 2.5; z < p.area.z1; z += 5) {
    const s = p.wing === 'selatan' ? z - p.area.z0 : p.area.z1 - z;
    if (s > end) continue;
    L.roofLit.box(cx - w, cx + w, mid - 0.08, mid + 0.02, z + 2.4, z + 2.56, dim(STEEL, 0.8), 0.7, true);
    for (const x of [cx - 2, cx + 2]) { L.roofLit.box(x - 0.11, x + 0.11, Y + 3.32, Y + 3.42, z - 1.8, z + 1.8, LAMP, 1, true); L.fx.pool(x, z, 2.5, 3.4, Y, [1, 0.86, 0.62], 0.3); }
  }
}
function openEnd(L: WingLayers, p: Platform): void {
  const [z] = span(p, PLATFORM_LENGTH - 0.15, PLATFORM_LENGTH - 0.15), { x0, x1 } = p.area, Y = p.y;
  for (const h of [0.5, 1.1]) L.base.box(x0 + 0.3, x1 - 0.3, Y + h, Y + h + 0.06, z - 0.03, z + 0.03, STEEL);
  for (let x = x0 + 0.3; x <= x1 - 0.2; x += 1.05) L.base.box(x - 0.03, x + 0.03, Y, Y + 1.1, z - 0.03, z + 0.03, STEEL);
  for (const t of p.tracks) { const x = t.x + t.side * 1.9, sz = z + (p.wing === 'selatan' ? 4 : -4); L.base.box(x - 0.06, x + 0.06, Y + TUNNEL.bed, Y + 2.2, sz - 0.06, sz + 0.06, DARK); L.base.box(x - 0.2, x + 0.2, Y + 1.4, Y + 2.5, sz - 0.1, sz + 0.1, DARK); for (const f of [new Frame(x - 0.1, sz + 0.11, 1, 0), new Frame(x + 0.1, sz - 0.11, -1, 0)]) f.panel(L.lit, 0, 0.2, Y + 1.55, Y + 1.75, 0, undefined, t.dir > 0 ? [0.2, 1.2, 0.6] : [1.3, 0.25, 0.2]); }
}

export function buildPlatforms(L: WingLayers, k: Kit, w: WingInfo): void {
  for (const p of w.platforms) {
    slab(L, p);
    if (w.isUnder) { tunnelRoof(L, k, p); if (!p.far) tunnelBack(L, k, p); } else { canopy(L, k, p); if (!p.far) openEnd(L, p); }
    for (const prop of k.plan.props) if (prop.kind === 'pilar' && prop.y === p.y && prop.rect.x0 >= p.area.x0 && prop.rect.x1 <= p.area.x1 && prop.rect.z0 >= p.area.z0 && prop.rect.z1 <= p.area.z1) pillar(L, p, prop, w.y + (w.isUnder ? TUNNEL.head : 3.46));
  }
  if (w.isUnder && !k.plan.enclosed && !k.plan.platforms.some((p) => p.y > 0)) lid(L, k, w);
}
/** Tutup tanah di atas peron bawah tanah, supaya dari jendela aula tampak plaza, bukan terowongan. */
function lid(L: WingLayers, k: Kit, w: WingInfo): void {
  const y = -0.45, c = rgb('#9a958b'), W = k.plan.hall.x1, first = w.platforms[0]!, [z0, z1] = span(first, 0, PLATFORM_LENGTH);
  L.top.floor(0, W, z0, z1, y, c);
  for (const r of [first.stair, ...(first.far ? [first.far] : [])]) { let x = 0; for (const p of w.platforms) { L.top.floor(x, p.stair.x0, r.z0, r.z1, y, c); x = p.stair.x1; } L.top.floor(x, W, r.z0, r.z1, y, c); }
  for (let i = 0; i < W / 7; i++) { const tx = 3 + i * 7, [tz] = span(first, 6 + (i * 5) % 9, 0); L.top.cyl(tx, tz, 0.12, y, 1.3, rgb('#6b4a32'), 5); L.top.cyl(tx, tz, 1.1, 0.9, 2.2, rgb('#4c8a4f'), 7, 1.4); L.top.cyl(tx, tz, 1.4, 2.2, 3.4, rgb('#5f9c55'), 7, 0.3, 0.9); }
}
