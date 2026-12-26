import { describe, expect, test } from 'vitest';
import { buildPlan, heightAt, isOpen } from '../src/tokyo/core/plan.ts';
import { CONTOH_LINES, CONTOH_STATIONS } from '../src/tokyo/data/contoh.ts';
import type { Line, Service, StationPlan } from '../src/tokyo/types.ts';
import { legDrop, legPose, stepLength } from '../src/tokyo/people/gait.ts';
import { type CrowdInput, CrowdSim } from '../src/tokyo/people/crowd/sim.ts';
import { Stage } from '../src/tokyo/people/crowd/state.ts';
import { midiToHz, melodyFor } from '../src/tokyo/audio/melody.ts';
import { createAudio } from '../src/tokyo/audio/index.ts';

const nameOf = (id: string) => id;
const services = (lines: readonly Line[]): Service[] => lines.flatMap((line) => [
  { id: `${line.id}-lokal`, line, kind: 'lokal' as const, stops: line.stops, headway: line.headway },
  ...(line.rapidStops ? [{ id: `${line.id}-cepat`, line, kind: 'cepat' as const, stops: line.rapidStops, headway: line.rapidHeadway ?? 10 }] : []),
]);
const planOf = (id: string): StationPlan => buildPlan(CONTOH_STATIONS.find((s) => s.id === id)!, services(CONTOH_LINES), nameOf);
/** Stasiun raksasa: 16 layanan. */
const hugePlan = (): StationPlan => buildPlan(CONTOH_STATIONS[0]!, Array.from({ length: 16 }, (_, i): Service => {
  const line: Line = { ...CONTOH_LINES[0]!, id: `x${i}`, underground: i % 2 === 0 };
  return { id: line.id, line, kind: 'lokal', stops: line.stops, headway: 5 };
}), nameOf);

const AWAY: CrowdInput = { player: { x: 22, z: 7 }, openTracks: [] };
const DT = 1 / 30;
function run(sim: CrowdSim, seconds: number, input: (t: number) => CrowdInput = () => AWAY, check?: () => void): void {
  for (let f = 0; f < seconds / DT; f++) { sim.update(DT, input(f * DT)); check?.(); }
}
function badAgents(sim: CrowdSim): number {
  const { people: p, nav: { grid } } = sim;
  let bad = 0;
  for (let i = 0; i < p.count; i++) if (p.stage[i] !== Stage.Hidden && (!isOpen(grid, p.x[i]!, p.z[i]!) || Math.abs(p.y[i]! - heightAt(p.z[i]!)) > 1e-4 || !Number.isFinite(p.yaw[i]!))) bad++;
  return bad;
}
const inStage = (sim: CrowdSim, ...stages: number[]) => sim.people.stage.reduce((n, s) => n + (stages.includes(s) ? 1 : 0), 0);
/** Pintu buka 12 detik tiap 30 detik, bergiliran. */
const trains = (sim: CrowdSim) => { const ids = sim.tracks.map((_, k) => sim.tracks.filter((_t, j) => j % 3 === k % 3).map((t) => t.id)); return (t: number): CrowdInput => ({ player: { x: 22 + Math.sin(t / 9) * 15, z: 7 }, openTracks: t % 30 < 12 ? ids[Math.floor(t / 30) % 3] ?? [] : [] }); };

describe('kerumunan', () => {
  test.each(['shibuya', 'aoyama', 'shinjuku'])('selalu di sel terbuka dengan tinggi benar: %s', (id) => {
    const sim = new CrowdSim(planOf(id), { count: 260, seed: 5 });
    let bad = badAgents(sim);
    run(sim, 100, trains(sim), () => { bad += badAgents(sim); });
    expect(bad).toBe(0);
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
  expect(() => { a.unlock(); a.setScene({ place: 'aula', crowd: 1, night: 0, speed: 0 }); a.trainArriving(); a.doorChime(); a.departureMelody('shibuya'); a.footstep(true); a.ticketGate(); a.notify(); a.success(); a.fail(); a.announce({ kind: 'menutup', track: 1 }); a.setMuted(true); }).not.toThrow();
});
