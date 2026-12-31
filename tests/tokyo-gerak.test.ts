import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { IDLE, type Input, type Journey, RUN_SPEED, WALK_SPEED, boardable, startJourney, step } from '../src/tokyo/core/journey.ts';
import { BODY_RADIUS, type Body, distance, findPath, slide, walkFree, walkPath } from '../src/tokyo/core/move.ts';
import { type Grid, isOpen } from '../src/tokyo/core/plan.ts';
import { RASA } from '../src/tokyo/core/rasa.ts';
import { mulberry32 } from '../src/tokyo/core/rng.ts';
import { createTrip } from '../src/tokyo/core/trips.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { Session } from '../src/tokyo/game/session.ts';
import type { Point } from '../src/tokyo/types.ts';

const city = createCity(STATIONS, LINES), trip = createTrip(city, 'perjalanan', 7), awal = { ...RASA };
afterEach(() => { Object.assign(RASA, awal); });

/** Denah kecil dari gambar: '#' tertutup, '.' terbuka. */
function gridOf(rows: readonly string[]): Grid {
  return { x0: 0, z0: 0, cols: rows[0]!.length, rows: rows.length, open: Uint8Array.from(rows.join(''), (c) => (c === '.' ? 1 : 0)) };
}
const room = gridOf(Array.from({ length: 40 }, () => '.'.repeat(40)));
const V = WALK_SPEED, diam = (x: number, z: number): Body => ({ pos: { x, z }, vel: { x: 0, z: 0 } });
const speedOf = (b: Body) => Math.hypot(b.vel.x, b.vel.z);
function walk(g: Grid, from: Body, wish: Point, seconds: number, dt = 1 / 60, gait = V): Body {
  let b = from;
  for (let i = 0; i < Math.round(seconds / dt); i++) b = walkFree(g, b, wish, gait, dt);
  return b;
}
/** Sisa jarak dari badan ke sel tertutup terdekat; negatif = badan masuk dinding. */
function clearance(g: Grid, p: Point): number {
  let best = Infinity;
  for (let z = Math.floor(p.z) - 1; z <= p.z + 1; z++) for (let x = Math.floor(p.x) - 1; x <= p.x + 1; x++) {
    if (!isOpen(g, x, z)) best = Math.min(best, Math.hypot(Math.max(x - p.x, 0, p.x - x - 1), Math.max(z - p.z, 0, p.z - z - 1)));
  }
  return best - BODY_RADIUS;
}

describe('laju dan rem', () => {
  test.each([['jalan', V], ['lari', RUN_SPEED]])('%s: penuh dan berhenti sesuai angka rasa', (_, gait) => {
    const dt = 1 / 240, go = { x: gait, z: 0 };
    let b = diam(5, 20), t = 0;
    while (speedOf(b) < gait * 0.9) { b = walkFree(room, b, go, gait, dt); t += dt; }
    expect(t).toBeCloseTo(RASA.melaju * 0.9, 1);
    b = walk(room, b, go, 0.5, dt, gait);
    expect(speedOf(b)).toBeCloseTo(gait);
    const from = b.pos.x;
    for (t = 0; speedOf(b) > 0; t += dt) b = walkFree(room, b, { x: 0, z: 0 }, gait, dt);
    expect(Math.abs(t - RASA.mengerem)).toBeLessThan(2 * dt);
    expect(b.pos.x - from).toBeCloseTo((gait * RASA.mengerem) / 2, 3);
  });
  test('analog setengah tetap setengah kecepatan', () => {
    expect(speedOf(walk(room, diam(5, 20), { x: V / 2, z: 0 }, 0.5))).toBeCloseTo(V / 2);
  });
  test('berbalik dan berbelok 90 derajat langsung terasa', () => {
    const east = walk(room, diam(5, 20), { x: V, z: 0 }, 0.5), back = walk(room, east, { x: -V, z: 0 }, RASA.mengerem + RASA.melaju + 0.02), turn = walk(room, east, { x: 0, z: V }, RASA.mengerem + 0.01);
    expect(back.vel.x).toBeCloseTo(-V);
    expect(turn.vel.x).toBeCloseTo(0);
    expect(turn.vel.z).toBeGreaterThan(V * 0.6);
  });
  test('20, 30, dan 60 langkah per detik menempuh jarak yang sama', () => {
    const plan: readonly (readonly [Point, number])[] = [[{ x: 1, z: 0 }, 0.5], [{ x: 0, z: 1 }, 0.4], [{ x: -0.7, z: 0.7 }, 0.7], [{ x: 0, z: 0 }, 0.2], [{ x: 0.4, z: -0.2 }, 0.8]];
    const ends = [20, 30, 60].map((fps) => {
      let j: Journey = { ...startJourney(city, trip), station: 'shinjuku', pos: { x: 14.5, z: 6.5 } }, far = 0;
      for (const [move, seconds] of plan) for (let i = 0; i < Math.round(seconds * fps); i++) { const next = step(city, trip, j, { ...IDLE, move }, 1 / fps); far += distance(j.pos, next.pos); j = next; }
      return { pos: j.pos, far };
    });
    for (const e of ends) { expect(distance(e.pos, ends[2]!.pos)).toBeLessThan(ends[2]!.far * 0.02); expect(Math.abs(e.far / ends[2]!.far - 1)).toBeLessThan(0.02); }
  });
  test('angka rasa nol tidak merusak posisi', () => {
    Object.assign(RASA, { melaju: 0, mengerem: 0 });
    expect(walk(room, diam(5, 20), { x: V, z: 0 }, 1).pos.x).toBeCloseTo(5 + V, 1);
  });
});

describe('dinding', () => {
  test('berhenti menempel, kecepatannya nol, dan tidak bergetar', () => {
    for (const fps of [20, 30, 60]) for (const [dir, gait] of [[{ x: 1, z: 0 }, V], [{ x: 0, z: -1 }, RUN_SPEED], [{ x: 0.7, z: 0.7 }, RUN_SPEED]] as const) {
      const wish = { x: dir.x * gait, z: dir.z * gait }, b = walk(room, diam(20.3, 20.1), wish, 14, 1 / fps, gait), after = walk(room, b, wish, 0.2, 1 / fps, gait);
      expect(Math.abs(clearance(room, b.pos))).toBeLessThan(0.01);
      expect(speedOf(b)).toBe(0);
      expect(distance(b.pos, after.pos)).toBeLessThan(1e-9);
    }
  });
  test('meluncur miring di dinding: bagian kecepatan yang sejajar tetap utuh', () => {
    const b = walk(room, diam(20, 0.3), { x: V * Math.SQRT1_2, z: -V * Math.SQRT1_2 }, 1);
    expect(b.vel).toEqual({ x: expect.closeTo(V * Math.SQRT1_2, 5), z: 0 });
    expect(b.pos.z).toBeCloseTo(0.3);
  });
  test('membulat di sudut, tidak tersangkut', () => {
    const g = gridOf([...Array.from({ length: 5 }, () => '..........'), '.....#####', '.....#####', ...Array.from({ length: 5 }, () => '..........')]);
    // Turun miring ke kiri sambil menekan balok: harus lewat ujungnya.
    const b = walk(g, diam(5.6, 4.5), { x: -0.5, z: V }, 2.5);
    expect(b.pos.z).toBeGreaterThan(7);
    expect(walk(g, diam(4.9, 4), { x: 0, z: V }, 2).pos.z).toBeGreaterThan(7);
  });
  test('langkah panjang tidak menembus dinding tipis', () => {
    const g = gridOf(['....#.....', '....#.....', '....#.....']);
    expect(slide(g, { x: 1.5, z: 1.5 }, 8, 0).x).toBeCloseTo(3.7);
  });
  test('arah acak di semua stasiun: badan tidak pernah masuk dinding dan tidak pernah melompat', () => {
    const rng = mulberry32(5);
    let worst = Infinity, jump = 0;
    for (const id of city.stations.keys()) {
      const g = city.grid(id), plan = city.plan(id), stairs = plan.platforms.map((p) => ({ x: p.stair.x0 + 2, z: p.stair.z0 + 1 })), starts = [{ x: plan.gates.barat + 3.5, z: plan.exitHall.barat.z0 + 7.5 }, ...stairs];
      let b = diam(starts[Math.floor(rng() * starts.length)]!.x, 0), wish: Point = { x: 0, z: 0 };
      b = { ...b, pos: starts.find((s) => s.x === b.pos.x)! };
      for (let i = 0; i < 400; i++) {
        if (i % 15 === 0) { const a = rng() * 7; wish = { x: Math.sin(a) * RUN_SPEED, z: Math.cos(a) * RUN_SPEED }; }
        const next = walkFree(g, b, wish, RUN_SPEED, 1 / 30);
        worst = Math.min(worst, clearance(g, next.pos)); jump = Math.max(jump, distance(b.pos, next.pos));
        b = next;
      }
    }
    expect(worst).toBeGreaterThan(-1e-6);
    expect(jump).toBeLessThan((RUN_SPEED / 30) * 1.1);
  });
});

describe('bantuan celah', () => {
  test('hampir semua jalan lurus ke deret gerbang lolos, di 20 dan 60 langkah per detik', () => {
    for (const fps of [20, 60]) for (const gait of [V, RUN_SPEED]) for (const id of ['shinjuku', 'gotokuji', 'shibuya', 'mejiro']) {
      const plan = city.plan(id), g = city.grid(id), { z0 } = plan.exitHall.barat;
      let through = 0, all = 0;
      for (let z = z0 + 3; z < z0 + 12; z += 0.1) { all++; if (walk(g, diam(plan.gates.barat + 3.5, z), { x: -gait, z: 0 }, 2.5, 1 / fps, gait).pos.x < plan.gates.barat - 0.5) through++; }
      expect(through / all).toBeGreaterThanOrEqual(0.95);
    }
  });
  test('analog didorong pelan di depan gerbang: tetap maju, tidak menyamping murni', () => {
    const plan = city.plan('shinjuku'), g = city.grid('shinjuku'), slow = V * 0.4;
    for (let z = plan.exitHall.barat.z0 + 3; z < plan.exitHall.barat.z0 + 12; z += 0.1) {
      let b = diam(plan.gates.barat + 3.5, z), sideways = 0;
      for (let i = 0; i < 300 && b.pos.x > plan.gates.barat - 0.5; i++) { b = walkFree(g, b, { x: -slow, z: 0 }, V, 1 / 60); if (Math.abs(b.vel.z) > 0.3 && Math.abs(b.vel.x) < 0.1) sideways++; }
      expect(b.pos.x).toBeLessThan(plan.gates.barat);
      expect(sideways).toBeLessThanOrEqual(6);
    }
  });
  test('mulut tangga: meleset 40 cm masih masuk, tanpa lompatan ke samping', () => {
    const p = city.plan('shinjuku').platforms.find((q) => q.wing === 'selatan')!, g = city.grid('shinjuku');
    for (const x of [p.stair.x0 - 0.4, p.stair.x1 + 0.4]) {
      let b = diam(x, p.stair.z0 - 3);
      for (let i = 0; i < 150; i++) { b = walkFree(g, b, { x: 0, z: V }, V, 1 / 60); expect(Math.abs(b.vel.x)).toBeLessThanOrEqual(RASA.geserCelah + 1e-6); expect(speedOf(b)).toBeLessThanOrEqual(V * 1.05); }
      expect(b.pos.z).toBeGreaterThan(p.stair.z0 + 1);
    }
  });
  const plain = gridOf([...Array.from({ length: 8 }, () => '.'.repeat(12)), '######.#####', '######.#####', '#'.repeat(12)]);
  const gate = gridOf([...Array.from({ length: 6 }, () => '.'.repeat(12)), '######.#####', ...Array.from({ length: 6 }, () => '.'.repeat(12))]);
  test('tidak menarik ke samping di dinding rata, ke ceruk buntu, atau saat menyusuri dinding', () => {
    expect(walk(gate, diam(3.2, 3), { x: 0, z: V }, 2).pos.x).toBe(3.2);
    expect(walk(plain, diam(5.7, 5), { x: 0, z: V }, 2).pos.x).toBe(5.7);
    const along = walk(gate, diam(2, 5.6), { x: V, z: 0 }, 2);
    expect(along.pos.z).toBe(5.6);
    expect(walk(gate, diam(5.8, 5.6), { x: 0, z: 0 }, 1).pos).toEqual({ x: 5.8, z: 5.6 });
  });
  test('condong menjauh dari celah tidak dilawan; bantuannya bisa dimatikan', () => {
    expect(walk(gate, diam(5.7, 5), { x: -V * 0.3, z: V * 0.95 }, 1).pos.x).toBeLessThan(5.7);
    expect(walk(gate, diam(5.7, 4), { x: 0, z: V }, 2).pos.z).toBeGreaterThan(8);
    RASA.geserCelah = 0;
    expect(walk(gate, diam(5.7, 4), { x: 0, z: V }, 2).pos.z).toBeCloseTo(5.7);
  });
});

describe('klik untuk jalan', () => {
  const g = city.grid('shinjuku'), plan = city.plan('shinjuku'), from = { x: plan.gates.barat + 3.5, z: plan.exitHall.barat.z0 + 7.5 }, p = plan.platforms[0]!;
  const path = findPath(g, from, { x: p.area.x0 + 1.5, z: (p.area.z0 + p.area.z1) / 2 });
  test.each([20, 30, 60])('%i langkah per detik: kecepatan terjaga lalu berhenti tepat di titik terakhir', (fps) => {
    let b: Body & { path: readonly Point[] } = { ...diam(from.x, from.z), path }, t = 0, slow = 0;
    while (b.path.length && t < 100) { b = walkPath(g, b, b.path, V, 1 / fps); t += 1 / fps; if (t > 0.2 && b.path.length > 1 && speedOf(b) < V * 0.99) slow++; }
    const meters = path.reduce((sum, q, i) => sum + distance(i ? path[i - 1]! : from, q), 0);
    expect(slow).toBe(0);
    expect(b).toEqual({ pos: path.at(-1)!, vel: { x: 0, z: 0 }, path: [] });
    expect(t).toBeCloseTo(meters / V + (RASA.melaju + RASA.mengerem) / 2, 0);
  });
  test('lewat aturan game: arah manual membatalkan jalur, kecepatan terisi, moving = niat', () => {
    const start: Journey = { ...startJourney(city, trip), station: 'shinjuku', pos: from }, on = (j: Journey, input: Input, n: number) => { let s = j; for (let i = 0; i < n; i++) s = step(city, trip, s, i ? { ...input, target: undefined } as unknown as Input : input, 1 / 60); return s; };
    const going = on(start, { ...IDLE, target: { x: from.x + 5, z: from.z } }, 30);
    expect(going.path.length).toBeGreaterThan(0);
    expect(speedOf(going)).toBeCloseTo(V);
    const taken = on(going, { ...IDLE, move: { x: 0, z: 1 } }, 1);
    expect(taken.path).toEqual([]);
    const loose = on(taken, IDLE, 1);
    expect([loose.moving, speedOf(loose) > 0]).toEqual([false, true]);
    expect(speedOf(on(loose, IDLE, 10))).toBe(0);
  });
});

describe('tombol naik diingat', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  const DT = 1 / 60;
  /** Berdiri di pintu, `early` detik nyata sebelum pintunya terbuka. */
  function before(early: number): Session {
    const s = Session.create(city, 'perjalanan', 7, null), doors = city.plan(s.trip.from).platforms.flatMap((p) => p.tracks);
    for (const track of doors) {
      let j: Journey = { ...s.journey, pos: track.doors[4]! };
      for (let i = 0; i < 9000 && !boardable(city, s.trip, j); i++) j = { ...j, time: j.time + 0.1 };
      if (!boardable(city, s.trip, j)) continue;
      s.journey = { ...j, time: j.time - 0.1 - early * 5 };
      return s;
    }
    throw new Error('tidak ada kereta');
  }
  const press = (s: Session, seconds: number, rest: Partial<Input> = {}, reading = false) => { s.advance({ ...IDLE, action: 'board' }, DT); let boarded = 0; for (let i = 0; i < seconds / DT; i++) boarded += s.advance({ ...IDLE, ...(i ? {} : rest) }, DT, reading).filter((x) => x === 'naik').length; return boarded; };
  test('dipencet 0,1 detik terlalu cepat: tetap naik, sekali saja, dan tidak ikut minta turun', () => {
    const s = before(0.1);
    expect(s.canBoard()).toBe(false);
    expect(press(s, 1)).toBe(1);
    expect(s.journey.ride!.alight).toBe(false);
  });
  test('terlalu awal, HP dibuka, atau klik tempat lain: dilupakan', () => {
    expect(press(before(0.4), 1)).toBe(0);
    expect(press(before(0.1), 1, {}, true)).toBe(0);
    const s = before(0.1);
    expect(press(s, 1, { target: { x: s.journey.pos.x, z: s.journey.pos.z + 3 } })).toBe(0);
  });
});
