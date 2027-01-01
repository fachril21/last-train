import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DEFAULTS, parseSettings } from '../src/tokyo/game/setelan.ts';

const KEY = 'kereta-terakhir/setelan-1';
/** Modul baru tiap kali, seperti halaman yang dimuat ulang. */
const load = async (storage: object, calm = false) => {
  vi.resetModules();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('matchMedia', () => ({ matches: calm, addEventListener: () => {} }));
  return import('../src/tokyo/game/setelan.ts');
};
const box = (raw?: string) => { const items = new Map(raw === undefined ? [] : [[KEY, raw]]); return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => { items.set(k, v); } }; };

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('setelan rusak', () => {
  test('nilai yang salah diganti bawaan satu per satu, yang benar tetap', () => {
    expect(parseSettings({ utama: 'x', suasana: 30, efek: 999, pengumuman: -5, kualitas: 'ngawur', kurangiGerak: true })).toEqual({ ...DEFAULTS, suasana: 30, efek: 100, pengumuman: 0, kurangiGerak: true });
    expect(parseSettings({ utama: Number.NaN, kualitas: 'ringan', kurangiGerak: 'ya' })).toEqual({ ...DEFAULTS, kualitas: 'ringan' });
  });
  test.each([[null], [[]], ['teks'], [7], [undefined]])('bukan objek setelan: %j', (raw) => { expect(parseSettings(raw)).toEqual(DEFAULTS); });
  test('JSON terpotong', async () => { expect((await load(box('{"utama":'))).readSettings()).toEqual(DEFAULTS); });
});

describe('simpan dan kabari', () => {
  test('tersimpan, terbaca lagi, dan pendengar dikabari sejak awal', async () => {
    const storage = box(), a = await load(storage), heard: number[] = [];
    a.onSettings((s) => heard.push(s.efek));
    expect(a.saveSettings({ efek: 20 })).toBe(true);
    expect(heard).toEqual([DEFAULTS.efek, 20]);
    expect((await load(storage)).readSettings()).toEqual({ ...DEFAULTS, efek: 20 });
  });
  test('penyimpanan diblokir: tetap berlaku, tapi mengaku tidak tersimpan', async () => {
    const blocked = () => { throw new Error('diblokir'); }, a = await load({ getItem: blocked, setItem: blocked });
    expect(a.saveSettings({ kualitas: 'ringan' })).toBe(false);
    expect(a.readSettings().kualitas).toBe('ringan');
  });
});

test('bisu = suara utama 0, lalu kembali ke nilai sebelumnya', async () => {
  const storage = box('{"utama":40}'), a = await load(storage);
  a.toggleMute(); expect(a.readSettings().utama).toBe(0);
  a.toggleMute(); expect(a.readSettings().utama).toBe(40);
  a.toggleMute();
  const later = await load(storage); // dibuka lagi dalam keadaan bisu: nilai lama tidak diketahui
  later.toggleMute(); expect(later.readSettings().utama).toBe(DEFAULTS.utama);
});

test('kurangi gerak: permintaan perangkat selalu dituruti, pilihan pemain menambah', async () => {
  const a = await load(box());
  expect(a.reducedMotion()).toBe(false);
  a.saveSettings({ kurangiGerak: true }); expect(a.reducedMotion()).toBe(true);
  const b = await load(box('{"kurangiGerak":false}'), true); expect(b.reducedMotion()).toBe(true);
});
