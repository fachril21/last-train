import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LatarJudul, jadwalKereta } from '../src/tokyo/game/latar-judul.ts';
import type { Stage } from '../src/tokyo/game/stage.ts';
import type { TitleView } from '../src/tokyo/ui/model.ts';
import { dailyNote, progressNote } from '../src/tokyo/ui/title.ts';

describe('kalimat papan judul', () => {
  const v: TitleView = { stationCount: 260, lineCount: 46, visited: 37, wins: 5, trips: 9, stamps: 12, daily: null };
  test('Rute Harian: tanggal sebelum main, hasil percobaan pertama sesudahnya', () => {
    expect(dailyNote('1 Januari', null)).toBe('1 Januari, sama buat semua orang');
    expect(dailyNote('1 Januari', 'kehabisan')).toBe('1 Januari: kehabisan kereta. Boleh ulang');
    expect(dailyNote('1 Januari', 'sudah')).toBe('1 Januari: sudah main. Boleh ulang');
  });
  test('catatan hanya muncul sesudah perjalanan pertama', () => {
    expect(progressNote({ ...v, trips: 0 })).toBeNull();
    expect(progressNote(v)).toBe('12 stempel, 37 dari 260 stasiun, tepat waktu 5 dari 9');
  });
});

test('kereta judul: berhenti dengan pintu terbuka, pergi ke arah Seijo (+z), datang dari belakang (-z), tanpa melompat selagi dekat', () => {
  expect(jadwalKereta(0)).toEqual({ geser: 0, pintu: 0 });
  expect(jadwalKereta(6)).toEqual({ geser: 0, pintu: 1 });
  expect(jadwalKereta(20).geser).toBeGreaterThan(0); expect(jadwalKereta(40).geser).toBeLessThan(0);
  for (let t = 0; t < 92; t += 0.05) { const a = jadwalKereta(t), b = jadwalKereta(t + 0.05); if (Math.abs(b.geser - a.geser) > 3) expect(Math.abs(a.geser)).toBeGreaterThan(150); if (a.geser !== 0) expect(a.pintu).toBe(0); }
});

describe('latar judul', () => {
  const style = { translate: '', setProperty: vi.fn() }, tampak = new Set<string>();
  const buat = (toonSiap: boolean) => { const stage = { toonSiap, pajang: vi.fn() }, l = new LatarJudul(stage as unknown as Stage, { style } as unknown as HTMLElement); l.resize(1280, 720); return { stage, l }; };
  const jalan = (l: LatarJudul, n: number, boleh = true) => { for (let i = 0; i < n; i++) l.maju(1 / 60, boleh); };
  beforeEach(() => { vi.useFakeTimers(); tampak.clear(); vi.stubGlobal('document', { documentElement: { style, toggleAttribute: (n: string, on: boolean) => { if (on) tampak.add(n); else tampak.delete(n); } } }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  test('belum siap atau tidak boleh: panggung tidak disentuh dan pemanggil langsung lanjut', () => {
    const a = buat(false); jalan(a.l, 9); expect(a.stage.pajang).not.toHaveBeenCalled(); expect(a.l.menujuPintu(vi.fn())).toBe(false);
    const b = buat(true); jalan(b.l, 9); expect(tampak.size).toBe(1);
    jalan(b.l, 1, false); expect(tampak.size).toBe(0); expect(b.l.menujuPintu(vi.fn())).toBe(false); // mis. kualitas diganti ke Ringan
  });
  test('perangkat yang tidak kuat kembali ke gambar diam dan tidak berkedip-kedip', () => {
    const { l } = buat(true); for (let i = 0; i < 60; i++) l.maju(0.08, true);
    expect(tampak.size).toBe(0); jalan(l, 30); expect(tampak.size).toBe(0);
  });
  test('ke pintu: sekali saja, selesai dalam 0,6 detik, lalu bersih untuk kunjungan berikutnya', () => {
    const { l, stage } = buat(true), selesai = vi.fn(() => l.selesai());
    jalan(l, 9); const awal = l.kamera.position.clone();
    expect(l.menujuPintu(selesai)).toBe(true); expect(l.sedangMasuk).toBe(true); expect(l.menujuPintu(selesai)).toBe(false);
    vi.advanceTimersByTime(599); jalan(l, 1); expect(l.kamera.position.distanceTo(awal)).toBeGreaterThan(3); expect(stage.pajang.mock.lastCall![4].pintu).toBeCloseTo(1); expect(selesai).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1); expect(selesai).toHaveBeenCalledOnce(); expect(l.sedangMasuk).toBe(false); expect(tampak.size).toBe(0);
    jalan(l, 9); expect(l.kamera.position.distanceTo(awal)).toBeLessThan(0.1); expect(tampak.size).toBe(1);
  });
});
