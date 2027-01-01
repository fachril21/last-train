import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { ARRIVALS_ONLY, buildPlan, heightAt, isOpen } from '../src/tokyo/core/plan.ts';
import { closePlan, stillOpen } from '../src/tokyo/core/tutup.ts';
import { CONTOH_LINES, CONTOH_STATIONS } from '../src/tokyo/data/contoh.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { CARS, type Line, type Service, type StationPlan } from '../src/tokyo/types.ts';
import { legDrop, legPose, stepLength } from '../src/tokyo/people/gait.ts';
import { wayOut } from '../src/tokyo/people/crowd/fields.ts';
import { type CrowdInput, CrowdSim } from '../src/tokyo/people/crowd/sim.ts';
import { DOORS, QueueSlots, Stage } from '../src/tokyo/people/crowd/state.ts';
import { createPassengers } from '../src/tokyo/world/train/passengers.ts';
import { midiToHz, melodyFor } from '../src/tokyo/audio/melody.ts';
import { createAudio } from '../src/tokyo/audio/index.ts';

const nameOf = (id: string) => id;
const services = (lines: readonly Line[]): Service[] => lines.flatMap((line) => [
  { id: `${line.id}-lokal`, line, kind: 'lokal' as const, stops: line.stops, headway: line.headway },
  ...(line.rapidStops ? [{ id: `${line.id}-cepat`, line, kind: 'cepat' as const, stops: line.rapidStops, headway: line.rapidHeadway ?? 10 }] : []),
]);
const planOf = (id: string): StationPlan => buildPlan(CONTOH_STATIONS.find((s) => s.id === id)!, services(CONTOH_LINES), nameOf);
const city = createCity(STATIONS, LINES);
/** Tutup satu tangga yang memang boleh ditutup. */
function closedPlan(id: string, end: 'dekat' | 'jauh'): StationPlan {
  const plan = city.plan(id), found = plan.platforms.filter((p) => p.far).map((p) => closePlan(plan, { station: id, serviceId: p.service.id, end })).find(stillOpen);
  if (!found) throw new Error(`Tidak ada tangga ${end} yang bisa ditutup di ${id}`);
  return found;
}
/** Seperti yang dilakukan stage untuk stasiun yang cuma dilewati kereta. */
const onlyOne = (plan: StationPlan, k: number): StationPlan => { const platforms = [plan.platforms[k]!]; return { ...plan, platforms, props: plan.props.filter((q) => q.y === platforms[0]!.y && q.rect.x0 >= platforms[0]!.area.x0 && q.rect.x1 <= platforms[0]!.area.x1 && q.rect.z0 >= platforms[0]!.area.z0 && q.rect.z1 <= platforms[0]!.area.z1) }; };
/** Stasiun raksasa: 16 layanan. */
const hugePlan = (): StationPlan => buildPlan(CONTOH_STATIONS[0]!, Array.from({ length: 16 }, (_, i): Service => {
  const line: Line = { ...CONTOH_LINES[0]!, id: `x${i}`, underground: i % 2 === 0 };
  return { id: line.id, line, kind: 'lokal', stops: line.stops, headway: 5 };
}), nameOf);

const AWAY: CrowdInput = { player: { x: 22, z: 7 }, openTracks: [] };
const DT = 1 / 30;
function run(sim: CrowdSim, seconds: number, input: (t: number) => CrowdInput = () => AWAY, check?: () => void, dt = DT): void {
  for (let f = 0; f < seconds / dt; f++) { sim.update(dt, input(f * dt)); check?.(); }
}
function badAgents(sim: CrowdSim): number {
  const { people: p, plan, nav: { grid } } = sim;
  let bad = 0;
  for (let i = 0; i < p.count; i++) if (p.stage[i] !== Stage.Hidden && (!isOpen(grid, p.x[i]!, p.z[i]!) || Math.abs(p.y[i]! - heightAt(plan, p.z[i]!)) > 1e-4 || !Number.isFinite(p.yaw[i]!))) bad++;
  return bad;
}
const inStage = (sim: CrowdSim, ...stages: number[]) => sim.people.stage.reduce((n, s) => n + (stages.includes(s) ? 1 : 0), 0);
/** Pintu buka 12 detik tiap 30 detik, bergiliran. */
const trains = (sim: CrowdSim) => { const ids = sim.tracks.map((_, k) => sim.tracks.filter((_t, j) => j % 3 === k % 3).map((t) => t.id)); return (t: number): CrowdInput => ({ player: { x: 22 + Math.sin(t / 9) * 15, z: 7 }, openTracks: t % 30 < 12 ? ids[Math.floor(t / 30) % 3] ?? [] : [] }); };

describe('kerumunan', () => {
  const REAL = ['shinjuku', 'shibuya', 'ikebukuro', 'ueno', 'tokyo', 'otemachi', 'nagatacho', 'nerima', 'mejiro', 'yurakucho', 'shimbashi', 'kita-senju', 'asakusa'];
  const PLANS: readonly (readonly [string, () => StationPlan])[] = [
    ...REAL.map((id) => [id, () => city.plan(id)] as const),
    ['shinjuku, tangga dekat ditutup', () => closedPlan('shinjuku', 'dekat')], ['shibuya, tangga jauh ditutup', () => closedPlan('shibuya', 'jauh')], ['otemachi, tangga dekat ditutup', () => closedPlan('otemachi', 'dekat')],
    ['shinjuku, satu peron selatan', () => onlyOne(city.plan('shinjuku'), 0)], ['shinjuku, satu peron utara', () => onlyOne(city.plan('shinjuku'), city.plan('shinjuku').platforms.length - 1)], ['mejiro, satu peron', () => onlyOne(city.plan('mejiro'), 0)],
  ];
  test.each(PLANS)('selalu di lantai terbuka dengan tinggi benar, dan tidak macet: %s', (_, make) => {
    const sim = new CrowdSim(make(), { count: 260, seed: 5 });
    let bad = badAgents(sim);
    run(sim, 60, trains(sim), () => { bad += badAgents(sim); }, 1 / 15);
    expect(bad).toBe(0);
    expect(sim.people.stuck.reduce((n, s) => n + (s > 5 ? 1 : 0), 0)).toBeLessThan(4);
  });
  test('denah uji mencakup tiga aula, layang, dalam, tertutup, dan tangga ditutup', () => {
    const plans = PLANS.map(([, make]) => make()), heights = plans.flatMap((p) => p.platforms.map((q) => q.y));
    expect(plans.some((p) => p.halls.length === 3) && plans.some((p) => p.enclosed) && plans.some((p) => p.platforms.some((q) => q.closed))).toBe(true);
    expect(Math.max(...heights)).toBe(7);
    expect(Math.min(...heights)).toBeLessThanOrEqual(-11);
  });

  test('tiga aula: semua aula terisi, dan orang sampai ke pintu keluar di kedua ujung', () => {
    const sim = new CrowdSim(city.plan('shinjuku'), { count: 260, seed: 3 }), { people: p } = sim, out = [0, 0], through = new Set<number>();
    run(sim, 200, trains(sim), () => { for (let i = 0; i < p.count; i++) { if (p.stage[i] === Stage.Leave) out[p.dest[i]!]!++; if (p.stage[i] === Stage.WalkOut && p.dest[i]! >= 2) through.add(i); } }, 1 / 15);
    expect(Math.min(...out)).toBeGreaterThan(20);
    expect(through.size).toBeGreaterThan(5);
    for (const h of sim.plan.halls) expect(Array.from(p.z).filter((z, i) => p.stage[i] !== Stage.Hidden && z >= h.z0 && z < h.z1).length).toBeGreaterThan(5);
  });

  test('tangga yang ditutup tidak pernah dipilih, dan yang turun memakai tangga terdekat ke tujuannya', () => {
    const plan = closedPlan('shinjuku', 'dekat'), sim = new CrowdSim(plan, { count: 260, seed: 3 }), k = plan.platforms.findIndex((p) => p.closed), { closed, stair, far } = plan.platforms[k]!, shut = closed === 'dekat' ? stair : far!;
    expect(sim.nav.lanes[k]!.map((l) => l.mid === (shut.x0 + shut.x1) / 2 && l.foot === (l.dir > 0 ? shut.z1 : shut.z0))).toEqual([false]);
    const mejiro = new CrowdSim(city.plan('shibuya'), { count: 0, seed: 1 }), pair = mejiro.nav.lanes.findIndex((l) => l.length === 2), [near, away] = mejiro.nav.lanes[pair]!;
    expect(wayOut(mejiro.nav, mejiro.plan.gates, pair, near!.foot + near!.dir * 10, mejiro.nav.exitHall.indexOf(near!.hall))).toBe(near);
    expect(wayOut(mejiro.nav, mejiro.plan.gates, pair, away!.foot + away!.dir * 10, mejiro.nav.exitHall.indexOf(away!.hall))).toBe(away);
  });

  test('seed sama hasil sama, seed beda hasil beda', () => {
    const make = (seed: number) => { const s = new CrowdSim(planOf('shibuya'), { count: 120, seed }); run(s, 40, trains(s)); return [...s.people.x, ...s.people.z]; };
    expect(make(3)).toEqual(make(3));
    expect(make(3)).not.toEqual(make(4));
  });

  test('antrean terbentuk, lalu naik saat pintu buka dan orang lain turun', () => {
    const sim = new CrowdSim(planOf('shibuya'), { count: 260, seed: 1 }), track = sim.tracks[0]!;
    run(sim, 20);
    const waiting = () => sim.people.stage.reduce((n, s, i) => n + (s === Stage.Queue && sim.people.track[i] === 0 ? 1 : 0), 0), before = waiting();
    expect(before).toBeGreaterThan(5);
    sim.update(DT, { ...AWAY, openTracks: [track.id] });
    expect(inStage(sim, Stage.Alight)).toBeGreaterThan(5);
    run(sim, 12, () => ({ ...AWAY, openTracks: [track.id] }));
    expect(waiting()).toBeLessThan(before / 2);
  });

  describe('kereta penuh', () => {
    const setup = () => { const sim = new CrowdSim(city.plan('shibuya'), { count: 260, seed: 1 }), { people: p } = sim; run(sim, 25); return { sim, p, k: sim.tracks.findIndex((t, j) => t.toward !== ARRIVALS_ONLY && waitingAt(sim, j) > 12) }; };
    const waitingAt = (sim: CrowdSim, k: number) => sim.people.stage.reduce((n, s, i) => n + (s === Stage.Queue && sim.people.track[i] === k ? 1 : 0), 0);
    /** Buka satu rel 10 detik; hasil: nomor gerbong tiap orang yang naik, dan apakah ada yang naik selagi pintunya masih dipakai turun. */
    const open = (loads: readonly number[]) => {
      const { sim, p, k } = setup(), id = sim.tracks[k]!.id, input = { ...AWAY, openTracks: [id], loads: { [id]: loads } }, boarded = new Map<number, number>();
      let early = 0;
      run(sim, 10, () => input, () => { for (let i = 0; i < p.count; i++) if (p.stage[i] === Stage.Board && p.track[i] === k && !boarded.has(i)) {
        const door = QueueSlots.door(p.slot[i]!);
        boarded.set(i, Math.floor(door / (DOORS / CARS)));
        for (let j = 0; j < p.count; j++) if (p.stage[j] === Stage.Alight && p.track[j] === k && p.route[j] === door) early++;
      } });
      return { cars: [...boarded.values()], early, waiting: waitingAt(sim, k) };
    };
    test('tidak ada yang naik ke gerbong penuh, dan mereka menunggu kereta berikutnya', () => {
      const all = open([1.2, 1.1, 1, 1.05]), some = open([1.3, 0.4, 1, 0.4]);
      expect(all.cars).toEqual([]);
      expect(all.waiting).toBeGreaterThan(10);
      expect(some.cars.length).toBeGreaterThan(0);
      expect(some.cars.every((c) => c === 1 || c === 3)).toBe(true);
    });
    test('gerbong hampir penuh hanya memuat beberapa orang', () => {
      const { cars } = open([0.96, 0.96, 0.96, 0.96]);
      for (let c = 0; c < CARS; c++) expect(cars.filter((x) => x === c).length).toBeLessThanOrEqual(2);
      expect(cars.length).toBeGreaterThan(0);
    });
    test('yang turun didahulukan', () => { const r = open([0.6, 0.6, 0.6, 0.6]); expect(r.cars.length).toBeGreaterThan(5); expect(r.early).toBe(0); });
    test('antrean lebih panjang di gerbong dekat tangga', () => {
      const sim = new CrowdSim(city.plan('mejiro'), { count: 260, seed: 4 }), { people: p } = sim, cars = [0, 0, 0, 0], south = sim.plan.platforms[0]!.wing === 'selatan';
      run(sim, 40);
      for (let i = 0; i < p.count; i++) if (p.stage[i] === Stage.Queue) cars[QueueSlots.car(p.slot[i]!)]!++;
      if (!south) cars.reverse();
      expect(cars[0]).toBeGreaterThan(cars[3]! * 1.5);
    });
  });

  test('pintu yang keburu tutup membuat orang kembali antre', () => {
    const sim = new CrowdSim(planOf('shibuya'), { count: 260, seed: 1 }), openTracks = sim.tracks.map((t) => t.id);
    run(sim, 2.7, () => ({ ...AWAY, openTracks }));
    expect(inStage(sim, Stage.Board)).toBeGreaterThan(0);
    run(sim, 1.5);
    expect(inStage(sim, Stage.Board)).toBe(0);
  });

  test('tidak macet: hampir semua orang yang berjalan memang bergerak', () => {
    const sim = new CrowdSim(planOf('shinjuku'), { count: 260, seed: 9 });
    run(sim, 180, trains(sim));
    const stuck = sim.people.stuck.reduce((n, s) => n + (s > 5 ? 1 : 0), 0);
    expect(stuck).toBeLessThan(4);
    expect(inStage(sim, Stage.ToPlatform, Stage.Down, Stage.WalkIn, Stage.WalkOut, Stage.Up, Stage.ToGate, Stage.Enter)).toBeGreaterThan(20);
    expect(inStage(sim, Stage.Hidden)).toBeLessThan(110);
  });

  test('orang menyingkir dari pemain', () => {
    const sim = new CrowdSim(planOf('shibuya'), { count: 260, seed: 2 }), i = sim.people.stage.indexOf(Stage.Queue), at = { x: sim.people.x[i]! + 0.1, z: sim.people.z[i]! };
    run(sim, 1.5, () => ({ player: at, openTracks: [] }));
    expect(Math.hypot(sim.people.x[i]! - at.x, sim.people.z[i]! - at.z)).toBeGreaterThan(0.3);
  });

  test('stasiun raksasa dan jumlah nol aman', () => {
    const sim = new CrowdSim(hugePlan(), { count: 260, seed: 2 });
    run(sim, 20, trains(sim));
    expect(badAgents(sim)).toBe(0);
    expect(() => new CrowdSim(planOf('aoyama'), { count: 0, seed: 1 }).update(DT, AWAY)).not.toThrow();
  });
});

describe('penumpang kereta', () => {
  const four = (v: number) => [v, v, v, v], total = (p: ReturnType<typeof createPassengers>) => p.meshes.reduce((n, m) => n + (m.visible ? m.count : 0), 0);
  /** Semua titik badan semua orang di sikapnya masing-masing, dalam koordinat kereta. */
  function eachVertex(p: ReturnType<typeof createPassengers>, visit: (v: THREE.Vector3) => void): void {
    const matrix = new THREE.Matrix4(), color = new THREE.Color(), v = new THREE.Vector3();
    for (const m of p.meshes) for (let i = 0; i < (m.visible ? m.count : 0); i++) {
      m.getMatrixAt(i, matrix); m.getColorAt(i, color);
      const at = m.geometry.getAttribute(['position', 'aPoseB', 'aPoseC'][Math.floor(color.b)]!);
      for (let k = 0; k < at.count; k++) visit(v.fromBufferAttribute(at, k).applyMatrix4(matrix));
    }
  }
  test('makin padat makin banyak, tiap gerbong menurut angkanya sendiri', () => {
    const p = createPassengers(3), counts = [0, 0.2, 0.6, 1, 1.4].map((v) => { p.show(four(v), false); return total(p); });
    expect(counts[0]).toBe(0);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(counts[1]!).toBeLessThan(45);
    expect(counts[3]!).toBeGreaterThan(400);
    p.show([0, 0, 1, 0], false);
    eachVertex(p, (v) => { if (v.z < 31.5 || v.z > 48.5) throw new Error(`orang di luar gerbong 3: z ${v.z}`); });
  });
  test('lorong pemain kosong dan tidak ada yang menembus dinding, juga saat berdesakan', () => {
    const p = createPassengers(9);
    for (const load of [1, 1.4]) for (const inside of [true, false]) {
      let inner = 9, outer = 0;
      p.show(four(load), inside);
      eachVertex(p, (v) => { inner = Math.min(inner, Math.abs(v.x)); outer = Math.max(outer, Math.abs(v.x)); });
      expect(inner).toBeGreaterThan(0.34);
      expect(outer).toBeLessThan(1.4);
    }
  });
  test('kepadatan yang sama tidak mengirim ulang data ke GPU', () => {
    const p = createPassengers(1), versions = () => p.meshes.map((m) => m.instanceMatrix.version);
    p.show(four(0.8), false);
    const before = versions();
    p.show(four(0.8), false);
    expect(versions()).toEqual(before);
    p.show([0.8, 0.8, 0.9, 0.8], false);
    expect(versions()).not.toEqual(before);
  });
});

describe('langkah kaki', () => {
  test('kaki tumpuan lebih rendah dari kaki ayun, langkah makin panjang saat cepat', () => {
    const pose = () => ({ hip: 0, knee: 0, foot: 0 });
    const stance = legPose(Math.PI / 2, 1, 0, 1.4, pose()), swing = legPose(Math.PI * 1.5, 1, 0, 1.4, pose());
    expect(legDrop(stance)).toBeGreaterThan(legDrop(swing) + 0.03);
    expect(stepLength(5, 1)).toBeGreaterThan(stepLength(1.4, 0));
  });
});

describe('melodi berangkat', () => {
  const ids = Array.from({ length: 300 }, (_, i) => `stasiun-${i}`);
  test('unik per stasiun, 5-7 detik, tetap sama untuk id yang sama', () => {
    const tunes = ids.map((id) => melodyFor(id));
    expect(new Set(tunes.map((m) => m.notes.map((n) => `${n.midi}@${n.at.toFixed(2)}`).join(' '))).size).toBe(ids.length);
    for (const m of tunes) { expect(m.length).toBeGreaterThanOrEqual(5); expect(m.length).toBeLessThanOrEqual(7); }
    expect(melodyFor('shibuya')).toEqual(melodyFor('shibuya'));
  });
  test('rentang nada nyaman', () => {
    for (const id of ids) for (const n of melodyFor(id).notes) { expect(n.midi).toBeGreaterThanOrEqual(48); expect(n.midi).toBeLessThanOrEqual(93); expect(midiToHz(n.midi)).toBeLessThan(1800); }
  });
});

test('audio diam saja kalau AudioContext tidak ada', () => {
  const a = createAudio();
  expect(() => { a.unlock(); a.setScene({ place: 'aula', crowd: 1, night: 0, speed: 0 }); a.trainArriving(); a.doorChime(); a.departureMelody('shibuya'); a.footstep(true); a.ticketGate(); a.notify(); a.success(); a.fail(); a.announce({ kind: 'menutup', track: 1 }); a.setVolumes({ utama: 0, suasana: 50, efek: 50, pengumuman: 50 }); a.setPaused(true); }).not.toThrow();
});
