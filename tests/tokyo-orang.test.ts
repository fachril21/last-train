import { afterEach, describe, expect, test } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { RUN_SPEED, WALK_SPEED } from '../src/tokyo/core/journey.ts';
import { type Body, findPath, walkPath } from '../src/tokyo/core/move.ts';
import { GATE_OPENINGS, isOpen } from '../src/tokyo/core/plan.ts';
import { RASA } from '../src/tokyo/core/rasa.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import type { Point } from '../src/tokyo/types.ts';
import { type CrowdInput, CrowdSim } from '../src/tokyo/people/crowd/sim.ts';
import { Stage } from '../src/tokyo/people/crowd/state.ts';

const city = createCity(STATIONS, LINES), STEP = 1 / 60, STILL: Point = { x: 0, z: 0 }, AWAY: CrowdInput = { player: { x: -99, z: 0 }, openTracks: [] };
const JARAK = RASA.jarakOrang, TUMPANG = 0.35, SENTUH = 0.25;
afterEach(() => { RASA.jarakOrang = JARAK; });

const settled = (id: string, count: number, seed = 11): CrowdSim => { const sim = new CrowdSim(city.plan(id), { count, seed }); for (let i = 0; i < 300; i++) sim.update(1 / 30, AWAY); return sim; };
const gap = (sim: CrowdSim, i: number, at: Point) => Math.hypot(sim.people.x[i]! - at.x, sim.people.z[i]! - at.z);
/** Orang terdekat yang terlihat. */
function nearest(sim: CrowdSim, at: Point): number {
  let best = Infinity;
  for (let i = 0; i < sim.people.count; i++) if (sim.people.stage[i] !== Stage.Hidden && sim.people.fade[i]! > 0.05) best = Math.min(best, gap(sim, i, at));
  return best;
}
const inWall = (sim: CrowdSim) => sim.people.x.reduce((n, x, i) => n + (sim.people.stage[i] !== Stage.Hidden && !isOpen(sim.nav.grid, x, sim.people.z[i]!) ? 1 : 0), 0);
/** Peron pertama, pintu di dekat tangga: antreannya paling panjang. */
const busyDoor = (id: string) => { const p = city.plan(id).platforms[0]!, [track] = p.tracks; return { track, door: track.doors[p.wing === 'selatan' ? 1 : 10]! }; };

/** Dari pintu masuk lewat gerbang dan tangga ke pintu kereta, menunggu, lalu kembali. Pintunya terbuka 8 dari tiap 20 detik. */
function walk(id: string, count: number, speed: number, fps = 60) {
  const sim = settled(id, count), grid = city.grid(id), { track, door } = busyDoor(id), start = { x: 2.5, z: city.plan(id).exitHall.barat.z0 + 7.5 };
  let me: Body = { pos: start, vel: STILL }, path: readonly Point[] = findPath(grid, start, door), waited = 0, back = false, stored = 0, frames = 0, overlap = 0, least = Infinity, walls = 0;
  for (let t = 0; t < 120 && (path.length || !back); t += 1 / fps) {
    for (stored += 1 / fps; stored >= STEP - 1e-9; stored -= STEP) {
      if (path.length) { const next = walkPath(grid, me, path, speed, STEP); me = next; path = next.path; } else if ((waited += STEP) > 6) { back = true; path = findPath(grid, me.pos, start); }
    }
    sim.update(1 / fps, { player: me.pos, vel: me.vel, openTracks: t % 20 > 12 ? [track.id] : [] });
    const d = nearest(sim, me.pos);
    frames++; if (d < TUMPANG) overlap++; least = Math.min(least, d); walls += inWall(sim);
  }
  return { back, overlap: overlap / frames, least, walls };
}

describe('orang memberi jalan', () => {
  test.each([['gotokuji', 71, WALK_SPEED, 60], ['gotokuji', 71, RUN_SPEED, 155], ['mejiro', 96, WALK_SPEED, 60], ['mejiro', 96, RUN_SPEED, 60], ['asakusa', 220, RUN_SPEED, 60], ['shinjuku', 240, WALK_SPEED, 30]] as const)('hampir tidak pernah bertumpuk dengan pemain: %s, %i orang, %d m/dtk, %i fps', (id, count, speed, fps) => {
    const r = walk(id, count, speed, fps);
    expect(r.back).toBe(true);
    expect(r.overlap).toBeLessThan(0.005);
    expect(r.least).toBeGreaterThanOrEqual(SENTUH);
    expect(r.walls).toBe(0);
  });

  /** Satu orang sedang menyeberang aula, pemain datang lurus dari depannya. */
  function headOn(speed: number, fps: number) {
    for (let seed = 1; seed < 60; seed++) {
      const sim = settled('shinjuku', 40, seed), { people: p } = sim, grid = sim.nav.grid;
      const i = p.stage.findIndex((s, k) => { const v = Math.hypot(p.vx[k]!, p.vz[k]!); return s === Stage.ToPlatform && v > 1 && [...Array(19).keys()].every((n) => [-1, 0, 1].every((o) => isOpen(grid, p.x[k]! + (p.vx[k]! * (n - 5) - p.vz[k]! * o) / v, p.z[k]! + (p.vz[k]! * (n - 5) + p.vx[k]! * o) / v))); });
      if (i < 0) continue;
      const v = Math.hypot(p.vx[i]!, p.vz[i]!), dir = { x: p.vx[i]! / v, z: p.vz[i]! / v }, reach = 6, from = { x: p.x[i]! + dir.x * reach, z: p.z[i]! + dir.z * reach }, vel = { x: -dir.x * speed, z: -dir.z * speed };
      let real = 0, sum = 0, least = Infinity, moved = -1;
      const last = { x: p.vx[i]!, z: p.vz[i]! };
      for (let t = 0; t < reach / speed; t += 1 / fps) {
        for (; real < t - 1e-9; real += STEP);
        const at = { x: from.x + vel.x * real, z: from.z + vel.z * real }, x = p.x[i]!, z = p.z[i]!;
        sim.update(1 / fps, { player: at, vel, openTracks: [] });
        const now = { x: (p.x[i]! - x) * fps, z: (p.z[i]! - z) * fps }, side = Math.abs(now.x * dir.z - now.z * dir.x);
        if (moved < 0 && side > 0.3) moved = gap(sim, i, at);
        sum += Math.hypot(now.x - last.x, now.z - last.z); last.x = now.x; last.z = now.z; least = Math.min(least, gap(sim, i, at));
      }
      return { least, moved, sum };
    }
    throw new Error('Tidak ada orang yang berjalan lurus di aula');
  }
  test('melihat pemain datang dan menepi sebelum dekat, lebih awal kalau pemain lari', () => {
    const jalan = headOn(WALK_SPEED, 60), lari = headOn(RUN_SPEED, 60);
    expect(jalan.moved).toBeGreaterThan(2);
    expect(lari.moved).toBeGreaterThan(jalan.moved);
    expect(Math.min(jalan.least, lari.least)).toBeGreaterThan(JARAK - 0.05);
  });
  test('gerakannya sama halusnya di layar cepat', () => {
    const base = headOn(RUN_SPEED, 60).sum;
    for (const fps of [155, 300]) expect(headOn(RUN_SPEED, fps).sum).toBeLessThan(base * 1.5);
  });

  test('antrean memberi tempat, tidak ada yang keluar antrean, lalu semua kembali ke tempatnya', () => {
    const sim = settled('mejiro', 200), { people: p } = sim, { door, track } = busyDoor('mejiro'), id = sim.tracks.indexOf(track), at = { x: door.x - track.side * 0.7, z: door.z + 0.62 };
    const line = Array.from(p.stage.keys()).filter((i) => p.stage[i] === Stage.Queue && p.track[i] === id && gap(sim, i, at) < 1.5), away = () => Math.max(...line.map((i) => Math.hypot(p.x[i]! - sim.slots.x(p.slot[i]!), p.z[i]! - sim.slots.z(p.slot[i]!))));
    expect(line.length).toBeGreaterThan(3);
    for (let i = 0; i < 180; i++) sim.update(STEP, { player: at, vel: STILL, openTracks: [] });
    expect(nearest(sim, at)).toBeGreaterThan(JARAK - 0.05);
    expect(away()).toBeGreaterThan(0.2);
    for (let i = 0; i < 240; i++) sim.update(STEP, AWAY);
    expect(line.every((i) => p.stage[i] === Stage.Queue)).toBe(true);
    expect(away()).toBeLessThan(0.15);
  });
  test('pemain berdiri di pintu kereta: yang turun dan naik lewat di sampingnya', () => {
    const sim = settled('mejiro', 200), { people: p } = sim, { door, track } = busyDoor('mejiro'), id = sim.tracks.indexOf(track), number = track.doors.indexOf(door);
    let least = Infinity;
    const off = new Set<number>(), on = new Set<number>();
    for (let i = 0; i < 600; i++) {
      sim.update(STEP, { player: door, vel: STILL, openTracks: [track.id], loads: { [track.id]: [0.7, 0.7, 0.7, 0.7] } });
      least = Math.min(least, nearest(sim, door));
      for (let k = 0; k < p.count; k++) if (p.track[k] === id) { if (p.stage[k] === Stage.WalkOut && p.route[k] === number) off.add(k); if (p.stage[k] === Stage.Board && p.fade[k]! < 1 && gap(sim, k, door) < 1.2) on.add(k); }
    }
    expect(least).toBeGreaterThanOrEqual(0.45);
    expect(off.size).toBeGreaterThan(0);
    expect(on.size).toBeGreaterThan(0);
  });
  test('pemain menutup satu bukaan gerbang: orang memakai bukaan lain, tidak menumpuk', () => {
    const sim = settled('asakusa', 220), plan = city.plan('asakusa'), at = { x: plan.gates.barat + 0.5, z: plan.exitHall.barat.z0 + GATE_OPENINGS[2]! + 0.5 };
    for (let i = 0; i < 1800; i++) sim.update(STEP, { player: at, vel: STILL, openTracks: [] });
    expect(sim.people.stuck.filter((s) => s > 2).length).toBe(0);
    expect(Array.from(sim.people.stage.keys()).filter((i) => sim.people.stage[i] !== Stage.Hidden && gap(sim, i, at) < 2.5).length).toBeLessThan(6);
  });
  test('jarakOrang dibaca langsung, dan 0 mematikan batasnya', () => {
    const push = (jarak: number) => { RASA.jarakOrang = jarak; const sim = settled('mejiro', 96), i = sim.people.stage.indexOf(Stage.Queue), at = { x: sim.people.x[i]!, z: sim.people.z[i]! }; for (let k = 0; k < 90; k++) sim.update(STEP, { player: at, vel: STILL, openTracks: [] }); return gap(sim, i, at); };
    expect(push(0.9)).toBeGreaterThan(0.85);
    expect(push(0)).toBeLessThan(0.45);
  });
});
