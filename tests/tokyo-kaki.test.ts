import * as THREE from 'three';
import { afterEach, describe, expect, test } from 'vitest';
import { RASA } from '../src/tokyo/core/rasa.ts';
import { type Character, createCharacter } from '../src/tokyo/people/character.ts';
import { BONE_NAMES, type BoneName } from '../src/tokyo/people/dimas.ts';
import { legPose, strideOf } from '../src/tokyo/people/gait.ts';

const HEEL = new THREE.Vector3(0, -0.08, -0.09), TOE = new THREE.Vector3(0, -0.08, 0.16), TOUCH = 0.001, DEG = 180 / Math.PI;
const boneOf = (c: Character, name: BoneName): THREE.Bone => (c.group.children.find((x) => x instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh).skeleton.bones[BONE_NAMES.indexOf(name)]!;
interface Contact { readonly slip: number; readonly frames: number }
interface Walk { readonly contacts: readonly Contact[]; readonly deepest: number; readonly bothUp: number; readonly bothDown: number; readonly landings: readonly number[]; readonly steps: number; readonly late: number; readonly minKnee: number; readonly maxKnee: number }

/** Berjalan lurus di lantai sungguhan dan mengukur ujung sol lewat tulang, tanpa mengintip isi rumusnya. */
function walk(speedAt: (t: number) => number, seconds: number, fps: number, from = 1): Walk {
  const c = createCharacter({ look: 'dimas', seed: 1 }), dt = 1 / fps, p = new THREE.Vector3(), contacts: Contact[] = [], landings: number[] = [];
  const feet = (['footL', 'footR'] as const).map((n) => ({ bone: boneOf(c, n), ends: [HEEL, TOE].map(() => ({ start: null as THREE.Vector3 | null, slip: 0, frames: 0 })) }));
  let deepest = 0, bothUp = 0, bothDown = 0, minKnee = 9, maxKnee = 0, seen = 0, late = 0;
  for (let t = 0; t < seconds; t += dt) {
    const speed = speedAt(t);
    c.group.position.z += speed * dt;
    c.update(dt, { speed, sitting: false, running: speed > 4 });
    c.group.updateMatrixWorld(true);
    if (c.stepCount !== seen) {
      landings.push(t); seen = c.stepCount;
      if (!feet.some((f) => f.ends.every((e) => e.frames <= Math.max(1, 0.02 * fps)) && [HEEL, TOE].some((end) => p.copy(end).applyMatrix4(f.bone.matrixWorld).y < 0.004)) && t > from) late++;
    }
    if (t < from) continue;
    let down = 0;
    for (const f of feet) {
      let touching = false;
      [HEEL, TOE].forEach((end, i) => {
        const e = f.ends[i]!; p.copy(end).applyMatrix4(f.bone.matrixWorld); deepest = Math.min(deepest, p.y);
        if (p.y < TOUCH) { touching = true; e.start ??= p.clone(); e.slip = Math.max(e.slip, Math.hypot(p.x - e.start.x, p.z - e.start.z)); e.frames++; }
        else if (e.start) { contacts.push({ slip: e.slip, frames: e.frames }); e.start = null; e.slip = e.frames = 0; }
      });
      if (touching) down++;
    }
    if (down === 0) bothUp++; if (down === 2) bothDown++;
    for (const n of ['shinL', 'shinR'] as const) { const k = 2 * Math.atan2(boneOf(c, n).quaternion.x, boneOf(c, n).quaternion.w); minKnee = Math.min(minKnee, k); maxKnee = Math.max(maxKnee, k); }
  }
  c.dispose();
  return { contacts, deepest, bothUp, bothDown, landings, steps: seen, late, minKnee, maxKnee };
}

afterEach(() => { RASA.condong = 1; });

describe('telapak menapak', () => {
  test.each([[1, 0.02], [1.4, 0.02], [2, 0.02], [3.4, 0.02], [6, 0.04]])('laju %d m/s: tidak bergeser, tidak menembus lantai, lutut wajar', (speed, limit) => {
    for (const fps of [30, 60, 144, 300]) {
      const w = walk(() => speed, 5, fps), slip = Math.max(...w.contacts.map((x) => x.slip));
      expect(w.contacts.length, `${fps} fps`).toBeGreaterThan(8);
      expect(slip, `${fps} fps`).toBeLessThan(limit);
      expect(w.late, 'bunyi langkah tidak bersamaan dengan mendarat').toBe(0);
      expect(w.deepest).toBeGreaterThan(-0.005);
      expect(w.minKnee * DEG).toBeGreaterThan(4);
      expect(w.maxKnee * DEG).toBeLessThan(130);
      expect(w.landings.length / 5).toBeCloseTo(speed / strideOf(speed).step, 0);
    }
  });

  test('jalan selalu punya kaki di lantai, lari melayang', () => {
    const slow = walk(() => 1.4, 4, 120), fast = walk(() => 6, 4, 120);
    expect(slow.bothUp).toBe(0); expect(slow.bothDown).toBeGreaterThan(20);
    expect(fast.bothUp).toBeGreaterThan(60); expect(fast.bothDown).toBe(0);
  });

  test('laju berubah-ubah tidak menggeser telapak', () => {
    const w = walk((t) => 3 + 2.4 * Math.sin(t * 3), 8, 60);
    expect(Math.max(...w.contacts.map((x) => x.slip))).toBeLessThan(0.02);
  });
});

describe('mulai dan berhenti', () => {
  const ramp = (top: number, stop: number) => (t: number) => t < 1 ? 0 : t < stop ? Math.min(top, (top * (t - 1)) / 0.12) : Math.max(0, top * (1 - (t - stop) / 0.08));

  test.each([1.4, 3.4, 6])('dari diam ke %d m/s: langkah pertama segera, lalu kaki rapi lagi tanpa meluncur', (top) => {
    for (const stop of [2.5, 2.57, 2.64, 2.71]) {
      const w = walk(ramp(top, stop), 5, 60, 0);
      expect(w.landings[0]! - 1).toBeLessThan(0.35);
      expect(w.landings.at(-1)! - stop).toBeLessThan(0.75);
      expect(Math.max(...w.contacts.map((x) => x.slip))).toBeLessThan(0.02);
    }
  });

  test('diam berarti diam', () => { expect(walk(() => 0, 3, 60).steps).toBe(0); });

  test('sudut kaki tidak melompat saat laju berubah', () => {
    // Lompatan = percepatan sudut antar gambar; ayunan lari biasa jadi pembandingnya.
    const jolt = (speedAt: (t: number) => number, from: number): number => {
      const c = createCharacter({ look: 'dimas', seed: 1 }), names = ['thighL', 'thighR', 'shinL', 'shinR', 'armL', 'foreL', 'chest', 'hips'] as const, turn = names.map(() => [new THREE.Quaternion(), 0] as [THREE.Quaternion, number]);
      let worst = 0;
      for (let t = 0; t < 4; t += 1 / 60) {
        c.update(1 / 60, { speed: speedAt(t), sitting: false, running: false });
        names.forEach((n, i) => { const [q, was] = turn[i]!, now = q.angleTo(boneOf(c, n).quaternion) * DEG; if (t > from) worst = Math.max(worst, Math.abs(now - was)); turn[i] = [boneOf(c, n).quaternion.clone(), now]; });
      }
      return worst;
    };
    for (const top of [1.4, 3.4, 6]) for (const stop of [2.5, 2.57, 2.64, 2.71]) expect(jolt(ramp(top, stop), 0.5), `${top} m/s, berhenti ${stop}`).toBeLessThan(jolt(() => top, 1) + 7);
  });
});

describe('badan condong', () => {
  /** Miring badan dari tegak, derajat, di atas sikap biasa pada laju yang sama. */
  const lean = (fps: number, speedAt: (t: number) => number, yawAt: (t: number) => number): number => {
    const run = (on: number): THREE.Vector3[] => {
      const c = createCharacter({ look: 'dimas', seed: 1 }), out: THREE.Vector3[] = []; RASA.condong = on;
      for (let t = 0; t < 3; t += 1 / fps) { c.group.rotation.y = yawAt(t); c.update(1 / fps, { speed: speedAt(t), sitting: false, running: false }); c.group.updateMatrixWorld(true); out.push(new THREE.Vector3(0, 1, 0).transformDirection(boneOf(c, 'chest').matrixWorld)); }
      return out;
    };
    const off = run(0), on = run(1);
    return Math.max(...on.map((v, i) => v.angleTo(off[i]!) * DEG));
  };

  test('terasa saat mulai dan berbelok, tidak pernah lebih dari 8 derajat, sama di semua fps', () => {
    const start = (t: number) => Math.min(6, Math.max(0, (t - 1) * 50)), still = () => 0, turning = (t: number) => Math.max(0, t - 1) * 3;
    for (const [speedAt, yawAt] of [[start, still], [() => 3.4, turning], [start, (t: number) => (t > 1.5 ? Math.PI * 0.9 : 0)]] as const) {
      const at = [30, 60, 144, 300].map((fps) => lean(fps, speedAt, yawAt));
      for (const a of at) { expect(a).toBeGreaterThan(2); expect(a).toBeLessThan(8); }
      expect(Math.max(...at) - Math.min(...at)).toBeLessThan(1.2);
    }
  });
});

test('orang di stasiun: rumus tanpa ingatan juga menapak, untuk laju yang dikirim ke GPU', () => {
  for (const speed of [0.6, 1, 1.15, 1.3, 1.45]) {
    const { step, duty } = strideOf(speed), at = (phase: number) => { const p = legPose(phase, 1, 0, speed, { hip: 0, knee: 0, foot: 0 }); return 0.4 * Math.sin(p.hip) + 0.39 * Math.sin(p.hip - p.knee); };
    const flat = [0.25, 0.35, 0.45, 0.5].map((s) => { const phase = s * duty * Math.PI * 2; return at(phase) + (phase / Math.PI) * step; });
    expect(Math.max(...flat) - Math.min(...flat)).toBeLessThan(0.02);
  }
});
