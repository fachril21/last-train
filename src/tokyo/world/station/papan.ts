import { HALL_CEILING, HALL_DEPTH, PLATFORM_Y, type ExitSide, type Platform, type StationPlan } from '../../types.ts';

/** Isi dan letak semua papan petunjuk, tanpa gambar: dipakai penggambar dan uji. Arah panah selalu dari sudut pandang pembaca. */
export type Normal = readonly [number, number];
export type Arrow = 'kiri' | 'kanan' | 'atas' | 'bawah' | 'balik';
/** items = kunci atlas: 'rel:<nomor>', 'layanan:<id>', 'keluar:<sisi>', atau 'aula' (keluar dan pindah jalur). */
export interface Group { readonly arrow: Arrow; readonly items: readonly string[] }
export type Row = readonly Group[];
export interface Face { readonly n: Normal; readonly rows: readonly Row[] }
export interface Sign { readonly at: 'aula' | 'tangga' | 'peron'; readonly platform: Platform | null; readonly x: number; readonly z: number; readonly y: number; readonly h: number; readonly w: number; readonly top: number; readonly faces: readonly Face[] }

const Y = PLATFORM_Y, MID = HALL_DEPTH / 2, LOW = 2.5, ROWS_HIGH = 1.7, ROW_MAX = 0.6;
const EAST: Normal = [-1, 0], WEST: Normal = [1, 0]; // dibaca saat menghadap timur / barat
const GATE_GANTRY = 13.5, INNER_FROM = 34, INNER_STEP = 16, INNER_END = 26; // selalu di sela tangga dan pilar
export const GANTRY_HALF = 4.2; // lebar tiap paruh: papan jadwal di utara, papan arah di selatan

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
const fit = (faces: readonly Face[], width: number): number => Math.min(ROW_MAX, ...faces.flatMap((f) => [ROWS_HIGH / f.rows.length, width / faceWidth(f, 1)]));

const CROSS = 6.4, PILLAR_GAP = 1.4, PILLAR_SHIFT = 0.6; // tiap tangga punya pilar di depannya, sedikit ke timur: sela tengah papan jatuh di baliknya
const widest = (faces: readonly Face[], h: number): number => Math.max(...faces.map((f) => faceWidth(f, h)));
const chunk = <T>(list: readonly T[], n: number): T[][] => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));
const center = (p: Platform): number => (p.stair.x0 + p.stair.x1) / 2;
const rel = (p: Platform, i: 0 | 1): string => `rel:${p.tracks[i].number}`;
const service = (p: Platform): string => `layanan:${p.service.id}`;

export function gantrySpots(plan: StationPlan): number[] {
  const W = plan.hall.x1, inner: number[] = [];
  for (let x = INNER_FROM; x <= W - INNER_END; x += INNER_STEP) inner.push(x);
  return [GATE_GANTRY, ...inner, W - GATE_GANTRY];
}

/** Melintang aula tiap belasan meter: pintu keluar dan semua peron yang masih di depan. */
function gantry(plan: StationPlan, x: number): Sign {
  const ahead = (dir: 1 | -1, side: ExitSide): Row[] => {
    const next = plan.platforms.filter((p) => (center(p) - x) * dir > 0).sort((a, b) => (center(a) - center(b)) * dir).map(service);
    return [[{ arrow: 'atas', items: [`keluar:${side}`] }], ...chunk(next, 3).map((items): Row => [{ arrow: 'atas', items }])];
  };
  const faces: Face[] = [{ n: EAST, rows: ahead(1, 'timur') }, { n: WEST, rows: ahead(-1, 'barat') }];
  const h = fit(faces, GANTRY_HALF);
  return { at: 'aula', platform: null, x, z: MID + 0.1 + GANTRY_HALF / 2, y: LOW, h, w: widest(faces, h), top: HALL_CEILING, faces };
}

/** Yang dibaca orang yang berdiri di sisi `wing` seberang x: kiri, lurus, atau kanan. Begitulah papan pertama setelah naik tangga. */
function acrossHall(plan: StationPlan, x: number, wing: Platform['wing']): Face {
  const isSouth = wing === 'selatan', right = isSouth ? 1 : -1;
  const pick = (arrow: Arrow): Group[] => {
    const found = plan.platforms.filter((q) => arrow === (center(q) === x ? 'atas' : (center(q) - x) * right > 0 ? 'kanan' : 'kiri') && !(center(q) === x && q.wing === wing)).sort((a, b) => (center(a) - center(b)) * right);
    return chunk(found.map(service), 5).map((items) => ({ arrow, items }));
  };
  const rows: Group[][] = [], size = (r: Row): number => r.reduce((n, g) => n + g.items.length, 0);
  for (const g of [...pick('kiri'), ...pick('atas'), ...pick('kanan')]) {
    const last = rows.at(-1);
    if (last && last.at(-1)!.arrow !== g.arrow && size(last) + g.items.length <= 4) last.push(g); else rows.push([g]);
  }
  const exits: Row = [{ arrow: 'kiri', items: [isSouth ? 'keluar:barat' : 'keluar:timur'] }, { arrow: 'kanan', items: [isSouth ? 'keluar:timur' : 'keluar:barat'] }];
  return { n: [0, right], rows: [exits, ...rows] };
}

function stairSigns(p: Platform): Sign[] {
  const h = 0.62;
  const x = center(p), isSouth = p.wing === 'selatan', wall = isSouth ? HALL_DEPTH : 0, inward = isSouth ? -1 : 1;
  const pair = (arrow: Arrow): Row[] => [[{ arrow, items: [rel(p, 0)] }], [{ arrow, items: [rel(p, 1)] }]];
  return [
    // Di atas tangga, menghadap aula. Urutannya sama dengan letak rel setelah turun.
    { at: 'aula', platform: p, x, z: wall + inward * 0.45, y: 3.76, h, w: 11 * h, top: HALL_CEILING, faces: [{ n: [0, inward], rows: [[{ arrow: 'bawah', items: isSouth ? [rel(p, 1), rel(p, 0)] : [rel(p, 0), rel(p, 1)] }]] }] },
    // Melintang aula, terbaca saat menyusuri aula dari kedua arah.
    { at: 'aula', platform: p, x, z: wall + inward * 3, y: 2.78, h, w: 6 * h, top: HALL_CEILING, faces: [{ n: EAST, rows: pair(isSouth ? 'kanan' : 'kiri') }, { n: WEST, rows: pair(isSouth ? 'kiri' : 'kanan') }] },
  ];
}

/** Papan seberang tangga, dua muka. */
function crossSigns(plan: StationPlan): Sign[] {
  return [...new Set(plan.platforms.map(center))].map((x) => {
    const faces = (['selatan', 'utara'] as const).map((w) => acrossHall(plan, x, w)), exits = faces.map((f) => ({ ...f, rows: f.rows.slice(0, 1) }));
    return { at: 'aula', platform: null, x: x + PILLAR_SHIFT, z: MID, y: LOW - 0.08, h: Math.min(fit(faces, CROSS), fit(exits, CROSS - PILLAR_GAP)), w: CROSS, top: HALL_CEILING, faces };
  });
}

const OUT: Row = [{ arrow: 'atas', items: ['aula'] }];
function platformSigns(p: Platform): Sign[] {
  const cx = (p.area.x0 + p.area.x1) / 2, out = p.wing === 'selatan' ? 1 : -1, foot = p.wing === 'selatan' ? p.area.z0 : p.area.z1, toHall: Normal = [0, out], away: Normal = [0, -out];
  const hang = (x: number, s: number, up: number, h: number, faces: readonly Face[]): Sign => ({ at: 'peron', platform: p, x, z: foot + out * s, y: Y + up, h, w: widest(faces, h), top: Y + 3.5, faces });
  const track = (i: 0 | 1, s: number): Sign => { // muka +z dibaca saat menghadap utara: barat ada di kiri
    const row = (arrow: Arrow): Row[] => [[{ arrow, items: [rel(p, i)] }]];
    return hang(cx + (i ? 1.87 : -1.87), s, 2.55, ROW_MAX, [{ n: [0, 1], rows: row(i ? 'kanan' : 'kiri') }, { n: [0, -1], rows: row(i ? 'kiri' : 'kanan') }]);
  };
  return [
    { at: 'tangga', platform: p, x: center(p), z: foot + out * 0.12, y: Y + 3.18, h: 0.5, w: 2.5, top: 0, faces: [{ n: toHall, rows: [OUT] }] },
    ...[5, 21, 45].flatMap((s) => [track(0, s), track(1, s)]),
    ...[15, 39, 63].map((s) => hang(cx, s, 2.4, 0.5, [{ n: toHall, rows: [OUT] }, { n: away, rows: [[{ arrow: 'balik', items: ['aula'] }]] }])),
  ];
}

export function signList(plan: StationPlan): Sign[] {
  return [...gantrySpots(plan).map((x) => gantry(plan, x)), ...crossSigns(plan), ...plan.platforms.flatMap((p) => [...stairSigns(p), ...platformSigns(p)])];
}
