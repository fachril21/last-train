import { describe, expect, test } from 'vitest';
import { RUN_AT, STICK_IDLE, STICK_RADIUS, inStickZone, readStick, runDistance, stickOrigin } from '../src/tokyo/game/stick.ts';

const EDGE_PX = STICK_RADIUS * RUN_AT, SCREEN = { w: 390, h: 844 }, speed = (s: { right: number; forward: number }) => Math.hypot(s.right, s.forward);

describe('analog virtual', () => {
  test('jempol diam tidak menggerakkan karakter', () => { expect(readStick(0, 0, false)).toEqual(STICK_IDLE); expect(readStick(4, 3, false)).toEqual(STICK_IDLE); });
  test('makin jauh ditarik makin cepat, penuh di tepi lingkaran', () => {
    const speeds = [12, 25, 40, STICK_RADIUS].map((d) => speed(readStick(0, -d, false)));
    expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
    expect(speeds.at(-1)).toBeCloseTo(1);
  });
  test('di dalam lingkaran jalan, ditarik lewat lingkaran lari', () => {
    expect(readStick(0, -STICK_RADIUS, false).run).toBe(false);
    expect(readStick(0, -EDGE_PX - 1, false).run).toBe(true);
  });
  test('tidak berkedip di batas lari, tapi berhenti lari saat ditarik masuk', () => {
    expect(readStick(0, -EDGE_PX * 0.9, true).run).toBe(true);
    expect(readStick(0, -EDGE_PX * 0.9, false).run).toBe(false);
    expect(readStick(0, -STICK_RADIUS * 0.9, true).run).toBe(false);
  });
  test('atas layar = maju, dan diagonal tidak lebih cepat', () => {
    expect(readStick(0, -50, false).forward).toBeGreaterThan(0);
    expect(readStick(50, 0, false).right).toBeGreaterThan(0);
    expect(speed(readStick(200, -200, false))).toBeCloseTo(1);
  });
  test('lari tetap terjangkau walau jempol mendarat di tepi layar', () => {
    expect(runDistance({ x: 200, z: 500 }, 0, -10, SCREEN)).toBeCloseTo(EDGE_PX);
    const near = runDistance({ x: 48, z: 700 }, -10, 0, SCREEN);
    expect(near).toBeCloseTo(40);
    expect(readStick(-40, 0, false, near).run).toBe(true);
  });
  test('mendarat tepat di pojok: pusat digeser masuk sehingga lari ke pojok tetap muat', () => {
    const o = stickOrigin(5, 840, SCREEN.w, SCREEN.h), at = runDistance({ x: o.x, z: o.y }, -10, 0, SCREEN);
    expect(readStick(-o.x, 0, false, at).run).toBe(true);
    expect(stickOrigin(120, 600, SCREEN.w, SCREEN.h)).toEqual({ x: 120, y: 600 });
  });
  test('hanya kiri bawah layar yang jadi wilayah analog', () => {
    expect(inStickZone(80, 700, 390, 844)).toBe(true);
    expect(inStickZone(300, 700, 390, 844)).toBe(false);
    expect(inStickZone(80, 100, 390, 844)).toBe(false);
  });
});
