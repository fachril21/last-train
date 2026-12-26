import { describe, expect, test } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { type ExitSide, HALL_DEPTH, type Platform, type Point, type StationPlan } from '../src/tokyo/types.ts';
import { type Face, type Group, type Sign, faceWidth, signList } from '../src/tokyo/world/station/papan.ts';

const city = createCity(STATIONS, LINES), plans = STATIONS.map((s) => city.plan(s.id));
const stairTop = (p: Platform): Point => ({ x: (p.stair.x0 + p.stair.x1) / 2, z: p.wing === 'selatan' ? HALL_DEPTH : 0 });
const itemsOf = (f: Face): string[] => f.rows.flat().flatMap((g) => g.items);
const facing = (s: Sign, from: Point): Face | undefined => s.faces.find((f) => (from.x - s.x) * f.n[0] + (from.z - s.z) * f.n[1] > 0.5);

/** Posisi target relatif ke pembaca papan: maju ke depan, kanan ke kanannya. */
function relative(s: Sign, f: Face, t: Point): { ahead: number; right: number } {
  const dx = t.x - s.x, dz = t.z - s.z, [nx, nz] = f.n;
  return { ahead: -dx * nx - dz * nz, right: dx * nz - dz * nx };
}
function targetOf(plan: StationPlan, s: Sign, item: string): Point {
  const [kind, id] = [item.slice(0, item.indexOf(':')), item.slice(item.indexOf(':') + 1)];
  if (kind === 'keluar') return { x: plan.gates[id as ExitSide] + 0.5, z: 7.5 };
  if (item === 'aula') return stairTop(s.platform!);
  const p = plan.platforms.find((q) => (kind === 'layanan' ? q.service.id === id : q.tracks.some((t) => String(t.number) === id)))!;
  return s.at === 'peron' ? { x: p.tracks.find((t) => String(t.number) === id)!.x, z: s.z } : stairTop(p);
}
function isRight(plan: StationPlan, s: Sign, f: Face, g: Group, item: string): boolean {
  const { ahead, right } = relative(s, f, targetOf(plan, s, item));
  switch (g.arrow) {
    case 'kiri': return right < -1;
    case 'kanan': return right > 1;
    case 'atas': return ahead > 3 && (s.at !== 'aula' || f.n[0] !== 0 || Math.abs(right) < 1); // papan melintang: terus menyusuri aula
    case 'balik': return ahead < 0;
    case 'bawah': return Math.abs(right) < 1 && Math.abs(ahead) < 1;
  }
}

describe.each(plans.map((plan) => [plan.station.id, plan] as const))('papan %s', (_, plan) => {
  const signs = signList(plan), hall = signs.filter((s) => s.at === 'aula'), services = plan.platforms.map((p) => `layanan:${p.service.id}`);

  test('setiap panah menunjuk ke tempat yang disebut', () => {
    for (const s of signs) for (const f of s.faces) for (const g of f.rows.flat()) for (const item of g.items) expect(isRight(plan, s, f, g, item), `${item} ${g.arrow} di ${s.x},${s.z}`).toBe(true);
  });

  test('dari gerbang barat semua layanan dan kedua pintu keluar sudah disebut', () => {
    const start = { x: plan.gates.barat + 2.5, z: 7.5 }, first = facing(hall[0]!, start)!;
    expect(first.n).toEqual([-1, 0]);
    expect(itemsOf(first)).toEqual(expect.arrayContaining([...services, 'keluar:timur']));
    expect(hall.flatMap((s) => s.faces.filter((f) => f.n[0] === 1)).flatMap(itemsOf)).toContain('keluar:barat');
  });

  test('keluar dari tangga mana pun: papan di seberang menyebut semua layanan lain dan kedua pintu', () => {
    for (const p of plan.platforms) {
      const top = stairTop(p), seen = hall.filter((s) => s.platform === null && Math.abs(s.x - top.x) < 1 && s.z === HALL_DEPTH / 2).flatMap((s) => { const f = facing(s, top); return f ? itemsOf(f) : []; });
      expect(seen).toEqual(expect.arrayContaining([...services.filter((s) => s !== `layanan:${p.service.id}`), 'keluar:barat', 'keluar:timur']));
    }
  });

  test('di tiap tangga kedua rel disebut dari timur, barat, dan depan, urut seperti letaknya di bawah', () => {
    for (const p of plan.platforms) {
      const near = hall.filter((s) => s.platform === p), rels = p.tracks.map((t) => `rel:${t.number}`);
      for (const n of [[-1, 0], [1, 0], [0, p.wing === 'selatan' ? -1 : 1]]) {
        const faces = near.flatMap((s) => s.faces).filter((f) => f.n[0] === n[0] && f.n[1] === n[1]);
        expect(faces.flatMap(itemsOf)).toEqual(expect.arrayContaining(rels));
      }
      const head = near.find((s) => s.faces[0]!.n[0] === 0)!, order = itemsOf(head.faces[0]!).map((i) => targetTrackX(p, i));
      expect((order[1]! - order[0]!) * (p.wing === 'selatan' ? -1 : 1)).toBeGreaterThan(0);
    }
  });

  test('di peron: kedua rel dan jalan keluar terbaca dari dua arah', () => {
    for (const p of plan.platforms) {
      const own = signs.filter((s) => s.platform === p && s.at === 'peron');
      for (const z of [1, -1]) expect(own.flatMap((s) => s.faces.filter((f) => f.n[1] === z)).flatMap(itemsOf)).toEqual(expect.arrayContaining([...p.tracks.map((t) => `rel:${t.number}`), 'aula']));
      expect(signs.some((s) => s.platform === p && s.at === 'tangga')).toBe(true);
    }
  });

  test('papan muat di bawah plafon, di dalam ruangan, dan tidak saling menembus', () => {
    const box = (s: Sign) => { const w = s.w / 2, isAcross = s.faces[0]!.n[0] !== 0; return { s, x0: s.x - (isAcross ? 0.05 : w), x1: s.x + (isAcross ? 0.05 : w), z0: s.z - (isAcross ? w : 0.05), z1: s.z + (isAcross ? w : 0.05), y1: s.y + s.h * Math.max(...s.faces.map((f) => f.rows.length)) }; };
    const boxes = signs.map(box);
    for (const [i, a] of boxes.entries()) {
      if (a.s.at === 'aula') { expect(a.y1).toBeLessThan(4.55); expect(Math.min(a.z0, HALL_DEPTH - a.z1)).toBeGreaterThan(0); expect(a.s.h).toBeGreaterThan(0.39); }
      for (const f of a.s.faces) expect(faceWidth(f, a.s.h)).toBeLessThan(a.s.w + 1e-6);
      for (const b of boxes.slice(i + 1)) expect(a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1 && a.s.y < b.y1 && b.s.y < a.y1, `${a.s.x},${a.s.z} dan ${b.s.x},${b.s.z}`).toBe(false);
    }
  });
});

const targetTrackX = (p: Platform, item: string): number => p.tracks.find((t) => `rel:${t.number}` === item)!.x;
