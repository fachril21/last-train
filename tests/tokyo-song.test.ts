import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createCity, nextDeparture } from '../src/tokyo/core/city.ts';
import { IDLE, type Journey, SCALE, step, timeScale } from '../src/tokyo/core/journey.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { Session } from '../src/tokyo/game/session.ts';
import { SongPlayer } from '../src/tokyo/game/song-player.ts';
import { CHEER, GOOD, LEAD, type Song, createSong, tapSong, tickSong } from '../src/tokyo/game/song.ts';
import { readProgress, saveProgress } from '../src/tokyo/game/storage.ts';

const city = createCity(STATIONS, LINES);
const at = (s: Song, time: number): Song => ({ ...s, time });
/** Mainkan satu putaran; hit menentukan ketukan mana yang dipencet. */
function playRound(song: Song, hit: (i: number) => boolean): { song: Song; stamped: boolean } {
  let s = song;
  s.beats.forEach((b, i) => { s = tickSong(s, b.at - s.time).song; if (hit(i)) s = tapSong(s)!.song; });
  return tickSong(s, s.length - s.time + 0.001);
}

describe('melodi stasiun', () => {
  test('semua 260 stasiun punya lagu yang bisa dimainkan jempol', () => {
    for (const { id } of STATIONS) {
      const { beats, length } = createSong(id), gaps = beats.slice(1).map((b, i) => b.at - beats[i]!.at);
      expect(beats.length, id).toBeGreaterThanOrEqual(6);
      expect(Math.min(...gaps), id).toBeGreaterThan(GOOD * 2); // satu ketukan tidak pernah rancu antara dua bulatan
      expect(length).toBeLessThan(10);
    }
  });
  test('tepat, agak meleset, dan kosong', () => {
    const s = createSong('ueno'), first = s.beats[0]!.at;
    expect(s.time).toBe(-LEAD);
    expect(tapSong(at(s, first))!.verdict).toBe('pas');
    expect(tapSong(at(s, first + 0.15))!.verdict).toBe('oke');
    expect(tapSong(at(s, first - 0.5))).toBeNull();
    const once = tapSong(at(s, first))!.song;
    expect(tapSong(once)).toBeNull(); // satu bulatan hanya dihitung sekali
  });
  test('bulatan yang lewat memutus kombo', () => {
    const s = tapSong(at(createSong('ueno'), createSong('ueno').beats[0]!.at))!.song;
    expect(s.combo).toBe(1);
    const missed = tickSong(s, s.beats[1]!.at + GOOD + 0.01 - s.time).song;
    expect(missed.verdicts[1]).toBe('lewat');
    expect(missed.combo).toBe(0);
  });
  test('stempel butuh 60% nada, lalu putaran baru dimulai bersih', () => {
    expect(playRound(createSong('ueno'), () => true).stamped).toBe(true);
    const lazy = playRound(createSong('ueno'), (i) => i < 2);
    expect(lazy.stamped).toBe(false);
    expect(lazy.song.round).toBe(1);
    expect(lazy.song.verdicts.every((v) => v === null)).toBe(true);
  });
});

/** Sesi dengan pemain berdiri di pintu rel yang ditunjuk panduan, jauh sebelum kereta datang. */
function onPlatform(): Session {
  for (let seed = 1; seed < 60; seed++) {
    const s = Session.create(city, 'perjalanan', seed, null);
    s.choose('0');
    const id = s.guide().trackId!, track = city.plan(s.journey.station).platforms.flatMap((p) => p.tracks).find((t) => t.id === id)!;
    const next = nextDeparture(city.stopsAt.get(s.journey.station)!.find((x) => x.way.id === id)!, s.journey.time, s.trip.delay)!;
    if (next.arr - s.journey.time < 240) continue;
    s.journey = { ...s.journey, pos: track.doors[4]! };
    return s;
  }
  throw new Error('tidak ada contoh');
}
const run = (s: Session, seconds: number, stop: () => boolean = () => false) => { let t = 0; for (; t < seconds && !stop(); t += 1 / 60) s.advance(IDLE, 1 / 60); return t; };

describe('menunggu', () => {
  test('berdiri diam di rel yang benar otomatis mempercepat waktu, dan lamanya wajar', () => {
    const s = onPlatform();
    run(s, 0.8);
    expect(s.journey.waiting).toBe(false);
    run(s, 0.5);
    expect(s.journey.waiting).toBe(true);
    const seconds = run(s, 60, () => s.canBoard());
    expect(seconds).toBeGreaterThan(8);
    expect(seconds).toBeLessThan(18);
  });
  test('di aula atau di rel lain waktu tidak dipercepat', () => {
    const s = Session.create(city, 'perjalanan', 7, null);
    s.choose('0');
    run(s, 3);
    expect(s.journey.waiting).toBe(false);
  });
  test('minta sekali lagi saat menunggu = percepat; berjalan membatalkan', () => {
    const s = onPlatform();
    run(s, 1.3);
    const slow = timeScale(s.trip, s.journey);
    s.advance({ ...IDLE, action: 'wait' }, 1 / 60);
    expect(timeScale(s.trip, s.journey)).toBe(SCALE.skip);
    expect(SCALE.skip).toBeGreaterThan(slow);
    s.advance({ move: { x: 0, z: 1 }, run: false }, 1 / 60);
    expect(s.journey.waiting).toBe(false);
  });
  test('membaca HP tidak pernah mempercepat waktu, dan menghentikan percepatan yang sudah jalan', () => {
    const s = onPlatform();
    for (let i = 0; i < 180; i++) s.advance(IDLE, 1 / 60, true);
    expect(s.journey.waiting).toBe(false);
    run(s, 1.3);
    expect(s.journey.waiting).toBe(true);
    s.advance(IDLE, 1 / 60, true);
    expect(timeScale(s.trip, s.journey)).toBe(SCALE.normal);
  });
  test('"waktu normal" bertahan sampai pemain berjalan lagi', () => {
    const s = onPlatform();
    run(s, 1.3);
    s.advance({ ...IDLE, action: 'rest' }, 1 / 60);
    run(s, 4);
    expect(s.journey.waiting).toBe(false);
    s.advance({ move: { x: 0, z: 1 }, run: false }, 1 / 60);
    run(s, 1.3);
    expect(s.journey.waiting).toBe(true);
  });
  test('kereta di rel ini sudah habis: waktu tidak ikut ngebut', () => {
    const s = onPlatform();
    s.journey = { ...s.journey, time: 25.5 * 3600, checked: 26 * 3600 };
    run(s, 2);
    expect(s.journey.waiting).toBe(false);
  });
  test('percepatan maksimal selalu berhenti sebelum kereta masuk', () => {
    const s = onPlatform();
    run(s, 1.3);
    s.advance({ ...IDLE, action: 'wait' }, 1 / 60);
    run(s, 30, () => !s.journey.waiting);
    expect(s.canBoard()).toBe(false);
    expect(run(s, 20, () => s.canBoard())).toBeGreaterThan(3); // masih ada waktu melihat keretanya datang
  });
  test('semangat dipakai lebih dulu daripada tenaga, dan tidak pernah lebih dari penuh', () => {
    const s = Session.create(city, 'perjalanan', 7, null), go = (j: Journey, cheer = 0) => step(city, s.trip, j, { move: { x: 1, z: 0 }, run: true, cheer }, 0.5);
    const full = step(city, s.trip, s.journey, { ...IDLE, cheer: 5 }, 0.1);
    expect(full.spirit).toBe(1);
    const ran = go(full);
    expect(ran.stamina).toBe(1);
    expect(ran.spirit).toBeLessThan(1);
    expect(go(s.journey).stamina).toBeLessThan(1);
  });
});

describe('minigame di dalam sesi', () => {
  const view = { show: vi.fn(), update: vi.fn(), tapped: vi.fn(), stamp: vi.fn(), hide: vi.fn() }, audio = { songNote: vi.fn(), notify: vi.fn() };
  beforeEach(() => { vi.clearAllMocks(); vi.spyOn(console, 'warn').mockImplementation(() => {}); saveProgress({ ...readProgress(), stamps: [] }); });

  test('muncul saat menunggu, ketukan memberi semangat, stempel sekali per stasiun, hilang saat jalan', () => {
    const s = onPlatform(), p = new SongPlayer(view, audio as never), id = s.journey.station;
    p.update(s, 0.1, false);
    expect(p.active).toBe(false);
    run(s, 1.3);
    p.update(s, 0, false);
    expect(view.show).toHaveBeenCalledOnce();
    const song = createSong(id);
    let time = -LEAD;
    for (let round = 0; round < 2; round++) {
      for (const b of song.beats) { const t = b.at + round * song.length; p.update(s, t - time, false); time = t; p.tap(); }
    }
    p.update(s, 2 * song.length - time + 0.01, false);
    expect(audio.songNote).toHaveBeenCalledTimes(song.beats.length * 2);
    expect(p.takeCheer()).toBeCloseTo(song.beats.length * 2 * CHEER.pas);
    expect(p.takeCheer()).toBe(0);
    expect(readProgress().stamps).toEqual([id]);
    expect(view.stamp).toHaveBeenCalledOnce();
    expect(s.finish('2026-12-25').stamps.fresh).toHaveLength(1);
    s.advance({ move: { x: 0, z: 1 }, run: false }, 1 / 60);
    p.update(s, 0.1, false);
    expect(p.active).toBe(false);
  });
  test('melodi berhenti begitu pintu kereta terbuka, walau pemain tidak persis di depan pintu', () => {
    const s = onPlatform(), p = new SongPlayer(view, audio as never);
    s.journey = { ...s.journey, pos: { x: s.journey.pos.x, z: s.journey.pos.z + 2 } };
    run(s, 1.3);
    p.update(s, 0.1, false);
    expect(p.active).toBe(true);
    run(s, 40, () => s.doorsOpen());
    p.update(s, 0.1, false);
    expect(p.active).toBe(false);
  });
});
