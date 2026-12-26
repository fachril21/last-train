import { HALL_CEILING, HALL_DEPTH, PLATFORM_LENGTH, type ExitSide, type Platform, type Rect, type StationPlan } from '../../types.ts';
import { type Goal, type Mouth, type Net, endTo, endsOf, netOf, stepTo } from './lorong.ts';

/** Isi dan letak semua papan petunjuk, tanpa gambar: dipakai penggambar dan uji. Arah panah selalu dari sudut pandang pembaca. */
export type Normal = readonly [number, number];
export type Arrow = 'kiri' | 'kanan' | 'atas' | 'bawah' | 'balik' | 'tutup';
/** items = kunci atlas: 'rel:<nomor>', 'layanan:<id>', 'keluar:<sisi>', 'aula' (keluar dan pindah jalur), 'pindah', atau 'tutup' (tangga ditutup). */
export interface Group { readonly arrow: Arrow; readonly items: readonly string[] }
export type Row = readonly Group[];
export interface Face { readonly n: Normal; readonly rows: readonly Row[] }
/** mouth: tangga yang diterangkan papan ini. hall: aula tempatnya, null di peron. */
export interface Sign { readonly at: 'aula' | 'tangga' | 'peron' | 'pagar'; readonly hall: Rect | null; readonly platform: Platform | null; readonly mouth: Mouth | null; readonly x: number; readonly z: number; readonly y: number; readonly h: number; readonly w: number; readonly top: number; readonly faces: readonly Face[] }

const MID = HALL_DEPTH / 2, LOW = 2.5, ROWS_HIGH = 1.7, ROW_MAX = 0.6;
const EAST: Normal = [-1, 0], WEST: Normal = [1, 0]; // dibaca saat menghadap timur / barat
const GATE_GANTRY = 13.5, INNER_FROM = 34, INNER_STEP = 16, INNER_END = 26, PILLAR_FROM = 14, PILLAR_STEP = 8, SHIFT = 0.5, STAIR_GAP = 2.4;
export const GANTRY_HALF = 4.2, GANTRY_OFF = 0.45; // lebar tiap paruh: papan jadwal di utara, papan arah di selatan, papan seberang tangga lewat di antaranya
/** Aula bawah tanah berplafon lebih rendah. */
export const ceilingOf = (plan: StationPlan): number => (plan.enclosed ? 4.25 : HALL_CEILING);

const ASPECT: Readonly<Record<string, number>> = { panah: 1, panahk: 1, layanan: 2.6, rel: 5 };
export const aspectOf = (key: string): number => ASPECT[key.split(':')[0]!] ?? 4;
export const widthOf = (keys: readonly string[], h: number): number => keys.reduce((w, k) => w + aspectOf(k) * h, 0);

const isYellow = (item: string): boolean => item === 'aula' || item.startsWith('keluar');
/** Panah kanan di ujung kanan, panah turun di antara dua rel, selain itu di kiri. */
export function groupKeys(g: Group): string[] {
  const arrow = `${isYellow(g.items[0]!) ? 'panahk' : 'panah'}:${g.arrow}`, at = g.arrow === 'kanan' ? g.items.length : g.arrow === 'bawah' ? Math.floor(g.items.length / 2) : 0;
  return [...g.items.slice(0, at), arrow, ...g.items.slice(at)];
}
export const faceWidth = (f: Face, h: number): number => Math.max(...f.rows.map((r) => widthOf(r.flatMap(groupKeys), h)));
const fit = (faces: readonly Face[], width: number, high = ROWS_HIGH): number => Math.min(ROW_MAX, ...faces.flatMap((f) => [high / f.rows.length, width / faceWidth(f, 1)]));

const CROSS = 6.4, PILLAR_GAP = 1.4, PILLAR_SHIFT = 0.6, SIDE_WIDE = 4.7;
const widest = (faces: readonly Face[], h: number): number => Math.max(...faces.map((f) => faceWidth(f, h)));
const chunk = <T>(list: readonly T[], n: number): T[][] => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));
const rel = (p: Platform, i: 0 | 1): string => `rel:${p.tracks[i].number}`;
const service = (p: Platform): string => `layanan:${p.service.id}`;
const EXITS: readonly ExitSide[] = ['barat', 'timur'];

interface Aim { readonly item: string; readonly x: number; readonly z: number; readonly mouth: Mouth | null }
/** Ke mana harus berjalan di aula ini untuk tiap tujuan, dilihat dari x. */
function aims(net: Net, hall: Rect, x: number, list: readonly { readonly item: string; readonly goal: Goal }[]): Aim[] {
  return list.flatMap(({ item, goal }) => { const s = stepTo(net, hall, x, goal); return s ? [{ item, x: s.x, z: s.z, mouth: s.mouth }] : []; });
}
const exitGoals = EXITS.map((exit) => ({ item: `keluar:${exit}`, goal: { exit } }));
const trainGoals = (plan: StationPlan) => plan.platforms.map((platform) => ({ item: service(platform), goal: { platform } }));

/** Panah untuk pembaca papan bermuka n di (x, z). */
function arrowTo(n: Normal, x: number, z: number, t: { readonly x: number; readonly z: number }): Arrow {
  const dx = t.x - x, dz = t.z - z, ahead = -dx * n[0] - dz * n[1], right = dx * n[1] - dz * n[0];
  if (n[0] !== 0) return Math.abs(dx) < STAIR_GAP ? (right > 0 ? 'kanan' : 'kiri') : ahead > 0 ? 'atas' : 'balik';
  return Math.abs(dx) < STAIR_GAP ? (ahead > 0 ? 'atas' : 'balik') : right > 0 ? 'kanan' : 'kiri';
}

/** Letak papan melintang: digeser dari jarak rata supaya tidak menabrak tangga dan pilar. */
export function gantrySpots(plan: StationPlan, hall: Rect): number[] {
  const W = plan.hall.x1, inner: number[] = [], stairs = plan.platforms.flatMap((p) => endsOf(plan, p)).filter((m) => m.hall === hall).map((m) => m.x);
  const isFree = (x: number): boolean => stairs.every((s) => Math.abs(s - x) >= STAIR_GAP) && Math.abs((((x - PILLAR_FROM - 0.5) % PILLAR_STEP) + PILLAR_STEP + 4) % PILLAR_STEP - 4) > 0.7;
  const near = (x: number): number => { for (let i = 0; i < 24; i++) { const at = x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * SHIFT; if (isFree(at)) return at; } return x; };
  for (let x = INNER_FROM; x <= W - INNER_END; x += INNER_STEP) inner.push(near(x));
  return [GATE_GANTRY, ...inner, W - GATE_GANTRY];
}

/** Melintang aula tiap belasan meter: pintu keluar dan semua peron yang masih di depan. */
function gantry(net: Net, hall: Rect, x: number): Sign[] {
  const { plan } = net, exits = aims(net, hall, x, exitGoals), trains = aims(net, hall, x, trainGoals(plan)), top = ceilingOf(plan);
  const ahead = (dir: 1 | -1): Row[] => {
    const list = (all: readonly Aim[]) => all.filter((a) => (a.x - x) * dir > 0).sort((a, b) => (a.x - b.x) * dir).map((a) => a.item);
    return [...chunk(list(exits), 2), ...chunk(list(trains), 3)].map((items): Row => [{ arrow: 'atas', items }]);
  };
  const faces = [{ n: EAST, rows: ahead(1) }, { n: WEST, rows: ahead(-1) }].filter((f) => f.rows.length > 0);
  if (!faces.length) return [];
  const h = fit(faces, GANTRY_HALF);
  return [{ at: 'aula', hall, platform: null, mouth: null, x, z: hall.z0 + MID + GANTRY_OFF + GANTRY_HALF / 2, y: LOW, h, w: widest(faces, h), top, faces }];
}

/** Papan pertama setelah naik tangga: semua tujuan lain, kiri, lurus, kanan, atau kembali lewat tangga yang sama. */
function acrossHall(net: Net, m: Mouth): Sign {
  const n: Normal = [0, m.isSouth ? 1 : -1], z = m.hall.z0 + MID + n[1] * 0.2, right = n[1];
  const pick = (list: readonly Aim[], size: number): Group[] => (['kiri', 'atas', 'balik', 'kanan'] as const).flatMap((arrow) => {
    const found = list.filter((a) => arrowTo(n, m.x, z, a) === arrow).sort((a, b) => (a.x - b.x) * right).map((a) => a.item);
    return chunk(found, size).map((items) => ({ arrow, items }));
  });
  const rows: Group[][] = [], size = (r: Row): number => r.reduce((k, g) => k + g.items.length, 0);
  for (const g of pick(aims(net, m.hall, m.x, trainGoals(net.plan).filter((t) => t.goal.platform !== m.p || m.isClosed)), 5)) {
    const last = rows.at(-1);
    if (last && last.at(-1)!.arrow !== g.arrow && size(last) + g.items.length <= 4) last.push(g); else rows.push([g]);
  }
  const exits: Row = pick(aims(net, m.hall, m.x, exitGoals), 2), face: Face = { n, rows: [exits, ...rows].filter((r) => r.length > 0) };
  // Punggungnya dibaca orang yang menuju tangga ini, jadi menyebut apa yang ada di depannya.
  const via = through(net, m), back: Face = { n: [0, -n[1]], rows: m.isClosed ? [[{ arrow: 'tutup', items: [service(m.p)] }]] : [...(via.length > 2 ? [[service(m.p)]] : [[rel(m.p, 0)], [rel(m.p, 1)]]), ...via].map((items): Row => [{ arrow: 'atas', items }]) }, faces = [face, back].filter((f) => f.rows.length > 0); // denah kereta lewat bisa tanpa tujuan lain. Pilar menutupi sela tengah, jadi baris pintu keluar dibuat lebih sempit
  return { at: 'aula', hall: m.hall, platform: null, mouth: m, x: m.x + PILLAR_SHIFT, z, y: LOW - 0.08, h: Math.min(fit(faces, CROSS), fit(face.rows.slice(0, 1).map((r) => ({ n, rows: [r] })), CROSS - PILLAR_GAP)), w: CROSS, top: ceilingOf(net.plan), faces };
}
/** Tujuan lain yang jalannya lewat tangga ini: pintu keluar di aula seberang dan peron yang hanya tersambung dari sana. */
function through(net: Net, m: Mouth): string[][] {
  const via = (list: readonly { readonly item: string; readonly goal: Goal }[]) => aims(net, m.hall, m.x, list).filter((a) => a.mouth === m && a.item !== service(m.p)).map((a) => a.item);
  return [...chunk(via(exitGoals), 2), ...chunk(via(trainGoals(net.plan)), 4)];
}

function stairSigns(net: Net, m: Mouth): Sign[] {
  const { p, x, hall } = m, top = ceilingOf(net.plan), inward = m.isSouth ? -1 : 1, z = m.z + inward * 3, order = m.isSouth ? [rel(p, 1), rel(p, 0)] : [rel(p, 0), rel(p, 1)];
  const base = { hall, platform: p, mouth: m, x, top }, high = net.plan.enclosed ? 0.48 : 0.62;
  const lead = through(net, m), detour = m.isClosed ? aims(net, hall, x, trainGoals(net.plan)).filter((a) => a.item === service(p)) : [];
  const side = (n: Normal): Face => {
    const arrow = arrowTo(n, x, z, m);
    if (m.isClosed) return { n, rows: [[{ arrow: 'tutup', items: [service(p)] }], ...detour.map((d): Row => [{ arrow: arrowTo(n, x, z, d), items: [d.item] }])] };
    return { n, rows: [[rel(p, 0)], [rel(p, 1)], ...lead].map((items): Row => [{ arrow, items }]) };
  };
  const faces = [side(EAST), side(WEST)], y = faces[0]!.rows.length > 2 ? LOW : 2.78, h = fit(faces, SIDE_WIDE, top - 0.1 - y);
  const front: Normal = [0, inward], signs: Sign[] = [
    // Di atas tangga, menghadap aula. Urutannya sama dengan letak rel di peron.
    { ...base, at: 'aula', z: m.z + inward * 0.45, y: net.plan.enclosed ? 3.71 : 3.75, h: high, w: 11 * high, faces: [{ n: front, rows: [[{ arrow: m.isClosed ? 'tutup' : p.y < 0 ? 'bawah' : 'atas', items: order }]] }] },
    // Melintang aula, terbaca saat menyusuri aula dari kedua arah.
    { ...base, at: 'aula', z, y, h, w: widest(faces, h), faces },
  ];
  if (m.isClosed) signs.push(fence(m, front, 0, detour.map((d): Row => [{ arrow: arrowTo(front, x, m.z, d), items: [d.item] }])));
  return signs;
}
/** Papan di pagar penutup tangga. */
function fence(m: Mouth, n: Normal, floor: number, detour: readonly Row[]): Sign {
  const z = floor === 0 ? m.z : m.z === m.rect.z0 ? m.rect.z1 : m.rect.z0, h = 0.5, faces: Face[] = [{ n, rows: [[{ arrow: 'tutup', items: ['tutup'] }], ...detour] }];
  return { at: 'pagar', hall: floor === 0 ? m.hall : null, platform: m.p, mouth: m, x: m.x, z: z - n[1] * 0.3, y: floor + 1.2, h, w: widest(faces, h), top: 0, faces };
}

const OUT: Row = [{ arrow: 'atas', items: ['aula'] }], HANG_WIDE = 7.4;
/** Tujuan yang disebut di titik s peron, dipisah menurut tangga terbaiknya. 'pindah' = semua jalur yang tidak disebut satu per satu. */
function leads(net: Net, p: Platform, s: number): Record<'dekat' | 'jauh', { exits: string[]; trains: string[] }> {
  const out = { dekat: { exits: [] as string[], trains: [] as string[] }, jauh: { exits: [] as string[], trains: [] as string[] } }, main = p.closed === 'dekat' ? 'jauh' : 'dekat';
  for (const { item, goal } of exitGoals) { const m = endTo(net, p, s, goal); if (m) out[m.isFar ? 'jauh' : 'dekat'].exits.push(item); }
  for (const { item, goal } of trainGoals(net.plan)) if (goal.platform !== p && main === 'dekat' && endTo(net, p, s, goal)?.isFar) out.jauh.trains.push(item);
  out[main].trains.push('pindah');
  return out;
}
function platformSigns(net: Net, p: Platform): Sign[] {
  const cx = (p.area.x0 + p.area.x1) / 2, out = p.wing === 'selatan' ? 1 : -1, foot = p.wing === 'selatan' ? p.area.z0 : p.area.z1, toHall: Normal = [0, out], away: Normal = [0, -out], ends = endsOf(net.plan, p);
  const hang = (x: number, s: number, up: number, h: number, faces: readonly Face[]): Sign => ({ at: 'peron', hall: null, platform: p, mouth: null, x, z: foot + out * s, y: p.y + up, h, w: widest(faces, h), top: p.y + 3.5, faces });
  const track = (i: 0 | 1, s: number): Sign => { // muka +z dibaca saat menghadap utara: barat ada di kiri
    const row = (arrow: Arrow): Row[] => [[{ arrow, items: [rel(p, i)] }]];
    return hang(cx + (i ? 1.87 : -1.87), s, 2.55, ROW_MAX, [{ n: [0, 1], rows: row(i ? 'kanan' : 'kiri') }, { n: [0, -1], rows: row(i ? 'kiri' : 'kanan') }]);
  };
  const way = (s: number): Sign => {
    if (!p.far) return hang(cx, s, 2.4, 0.5, [{ n: toHall, rows: [OUT] }, { n: away, rows: [[{ arrow: 'balik', items: ['aula'] }]] }]);
    const at = leads(net, p, s), rows = (near: Arrow, far: Arrow): Row[] => (['exits', 'trains'] as const).map((k): Row => [{ arrow: near, items: at.dekat[k] }, { arrow: far, items: at.jauh[k] }].filter((g) => g.items.length > 0)).filter((r) => r.length > 0);
    const faces = [{ n: toHall, rows: rows('atas', 'balik') }, { n: away, rows: rows('balik', 'atas') }];
    return hang(cx, s, 2.15, Math.min(0.42, fit(faces, HANG_WIDE)), faces); // dua baris: lebih rendah supaya tidak terpotong atap
  };
  const heads = ends.flatMap((m): Sign[] => {
    const n: Normal = m.isFar ? away : toHall, at = leads(net, p, m.isFar ? PLATFORM_LENGTH : 0)[m.isFar ? 'jauh' : 'dekat'], items = p.far ? [...at.exits, ...at.trains] : ['aula'];
    const faces: Face[] = [{ n, rows: [[m.isClosed ? { arrow: 'tutup', items: ['tutup'] } : { arrow: p.y < 0 ? 'atas' : 'bawah', items }]] }], h = Math.min(0.5, fit(faces, HANG_WIDE));
    const sign: Sign = { at: 'tangga', hall: null, platform: p, mouth: m, x: m.x, z: (m.isFar ? foot + out * PLATFORM_LENGTH : foot) + n[1] * 0.12, y: p.y + 3.18, h, w: widest(faces, h), top: 0, faces };
    return m.isClosed ? [sign, fence(m, n, p.y, [[{ arrow: 'balik', items: ['aula'] }]])] : items.length ? [sign] : [];
  });
  return [...heads, ...[5, 21, 45, ...(p.far ? [65.5] : [])].flatMap((s) => [track(0, s), track(1, s)]), ...[15, 39, 60].map(way)];
}

export function signList(plan: StationPlan, net: Net = netOf(plan)): Sign[] {
  return [...plan.halls.flatMap((h) => [...gantrySpots(plan, h).flatMap((x) => gantry(net, h, x)), ...net.mouths.get(h)!.flatMap((m) => [acrossHall(net, m), ...stairSigns(net, m)])]), ...plan.platforms.flatMap((p) => platformSigns(net, p))];
}
