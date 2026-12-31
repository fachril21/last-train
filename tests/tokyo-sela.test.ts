import { describe, expect, it } from 'vitest';
import { RASA } from '../src/tokyo/core/rasa.ts';
import type { Journey } from '../src/tokyo/core/journey.ts';
import { between, chase, turnTo } from '../src/tokyo/game/sela.ts';

const at = (o: Partial<Journey>): Journey => ({ phase: 'station', station: 'a', time: 100, pos: { x: 0, z: 0 }, ride: null, ...o }) as Journey;
const ride = (index: number) => ({ index }) as Journey['ride'];

describe('between', () => {
  const a = at({}), b = at({ time: 100.08, pos: { x: 0.1, z: -0.06 } });

  it('menampilkan titik dan jam di antara dua langkah', () => {
    const mid = between(a, b, 0.25);
    expect(mid.pos.x).toBeCloseTo(0.025);
    expect(mid.pos.z).toBeCloseTo(-0.015);
    expect(mid.time).toBeCloseTo(100.02);
  });

  it('tidak mengubah keadaan aturan', () => {
    between(a, b, 0.5);
    expect([a.time, b.time, b.pos.x]).toEqual([100, 100.08, 0.1]);
  });

  it.each([
    ['belum ada langkah', null, b],
    ['ganti stasiun', a, at({ station: 'b', time: 100.08 })],
    ['naik', a, at({ ride: ride(0), time: 100.08 })],
    ['turun', at({ ride: ride(0) }), b],
    ['kereta sampai di stasiun berikutnya', at({ ride: ride(0) }), at({ ride: ride(1), time: 100.08 })],
    ['dipindah jauh', a, at({ pos: { x: 3, z: 0 } })],
    ['jam dilompati', at({ ride: ride(0) }), at({ ride: ride(0), time: 500 })],
    ['jam mundur', a, at({ time: 20 })],
  ])('langsung ke keadaan terbaru: %s', (_, from, to) => expect(between(from, to, 0.3)).toBe(to));

  it('menunggu yang dipercepat tetap dihaluskan', () => expect(between(a, at({ time: 100 + 80 / 60 }), 0.5).time).toBeCloseTo(100 + 40 / 60));

  it('kecepatan tampil rata di semua fps, dan tidak pernah mundur', () => {
    const STEP = 1 / 60, SPEED = 6;
    for (const fps of [30, 60, 75, 120, 155, 240, 300]) {
      let stored = 0, before: Journey | null = null, now = at({}), last = 0;
      for (let i = 0; i < fps * 2; i++) {
        const dt = 1 / fps + (i % 3 - 1) * 1e-3;
        for (stored += dt; stored >= STEP; stored -= STEP) { before = now; now = at({ time: now.time + STEP * 5, pos: { x: now.pos.x + SPEED * STEP, z: 0 } }); }
        const x = between(before, now, stored / STEP).pos.x;
        if (i > fps / 10) expect((x - last) / dt).toBeCloseTo(SPEED, 6);
        last = x;
      }
    }
  });
});

describe('turnTo', () => {
  const spin = (fps: number, seconds: number) => Array.from({ length: Math.round(fps * seconds) }).reduce<number>((r) => turnTo(r, 2, 1 / fps), 0);

  it('sama jauhnya di semua fps', () => {
    for (const fps of [30, 60, 150, 300]) expect(spin(fps, 0.1)).toBeCloseTo(2 * (1 - Math.exp(-RASA.putarBadan * 0.1)), 6);
  });

  it('memilih arah terpendek, juga setelah berkali-kali berputar', () => {
    expect(turnTo(3, -3, 0.02)).toBeGreaterThan(3);
    expect(turnTo(-3 + 6 * Math.PI, 3, 0.02)).toBeLessThan(-3 + 6 * Math.PI);
  });
});

describe('chase', () => {
  /** Tertinggalnya pengejar dari titik yang melaju 6 meter per detik. */
  const lag = (steps: readonly number[]) => steps.reduce(({ x, gap }, dt) => { const next = x + 6 * dt; return { x: next, gap: next - chase(x - gap, x, next, 14, dt) }; }, { x: 0, gap: 0 }).gap;

  it('tertinggal sama jauhnya di semua fps, juga saat lama tiap gambar tidak rata', () => {
    const rough = Array.from({ length: 300 }, (_, i) => [0.004, 0.009, 0.1][i % 3]!);
    for (const steps of [Array(60).fill(1 / 30), Array(600).fill(1 / 300), rough]) expect(lag(steps)).toBeCloseTo(6 / 14, 6);
  });

  it('diam di tempat kalau waktu tidak berjalan', () => expect(chase(1, 2, 2, 14, 0)).toBe(1));
});
