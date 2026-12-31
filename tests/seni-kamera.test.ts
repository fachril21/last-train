import { expect, test } from 'vitest';
import { potongRuas } from '../dev/seni/adegan/kamera.ts';

const kotak = { x0: -1, x1: 1, z0: 2, z1: 3 };
test('ruas yang menembus kotak memberi titik masuk pertama', () => { expect(potongRuas(kotak, 0, 0, 0, 4)).toBeCloseTo(0.5); expect(potongRuas(kotak, 0, 4, 0, 0)).toBeCloseTo(0.25); });
test('ruas yang meleset, terlalu pendek, atau menjauh memberi null', () => { expect(potongRuas(kotak, 3, 0, 3, 4)).toBeNull(); expect(potongRuas(kotak, 0, 0, 0, 1.5)).toBeNull(); expect(potongRuas(kotak, 0, 4, 0, 8)).toBeNull(); });
test('longgar melebarkan kotak dan titik awal di dalam kotak memberi 0', () => { expect(potongRuas(kotak, 1.2, 0, 1.2, 4)).toBeNull(); expect(potongRuas(kotak, 1.2, 0, 1.2, 4, 0.3)).not.toBeNull(); expect(potongRuas(kotak, 0, 2.5, 0, 9)).toBe(0); });
