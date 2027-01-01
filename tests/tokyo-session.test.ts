import { beforeEach, describe, expect, test, vi } from 'vitest';
import { announcementFor } from '../src/tokyo/game/announce.ts';
import { decodeChallenge } from '../src/tokyo/core/challenge.ts';
import { createCity } from '../src/tokyo/core/city.ts';
import { ASK_RANGE, ASK_SECONDS, IDLE, type Input, nearStaff } from '../src/tokyo/core/journey.ts';
import { findPath } from '../src/tokyo/core/move.ts';
import { exitPoint } from '../src/tokyo/core/plan.ts';
import type { Level } from '../src/tokyo/core/trips.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { guideOf, primaryOf } from '../src/tokyo/game/guide.ts';
import { frameTime, onEscape, onLeave } from '../src/tokyo/game/henti.ts';
import { Session } from '../src/tokyo/game/session.ts';
import { dailyResult, readProgress, saveProgress } from '../src/tokyo/game/storage.ts';
import { trainsNow } from '../src/tokyo/game/trains-map.ts';
import { departureRows, playView, rivalView } from '../src/tokyo/game/views.ts';

const city = createCity(STATIONS, LINES), SEED = 7, DT = 1 / 20;
const make = (level: Level = 3, seed = SEED) => Session.create(city, 'perjalanan', seed, null, level);
const view = (s: Session) => playView(s.city, s.trip, s.journey, { mode: s.mode, guide: s.guide(), opponents: s.opponents, notice: s.notice(), topView: false, muted: false, learned: [] });
function find(ok: (s: Session) => boolean): Session {
  for (let seed = 1; seed < 80; seed++) { const s = make(3, seed); if (ok(s)) return s; }
  throw new Error('tidak ada contoh');
}

/** Pindahkan pemain ke depan loket petugas di stasiun tempat ia berada. */
function toStaff(s: Session): Session {
  const { rect } = s.city.plan(s.journey.station).props.find((p) => p.kind === 'petugas')!;
  s.journey = { ...s.journey, pos: { x: rect.x0 + 1, z: rect.z1 + 0.5 }, path: [] };
  expect(nearStaff(s.city, s.journey)).toBe(true);
  return s;
}
const arrived = (s: Session, late: number) => { s.journey = { ...s.journey, phase: 'arrived', station: s.trip.to, time: s.trip.target + late }; return s; };
/** Lawan teman yang tiba `late` detik setelah jam janji. */
const versus = (late: number) => Session.create(city, 'tantangan', SEED, { mode: 'perjalanan', seed: SEED, level: 3, marks: [], arrive: make().trip.target + late });
const ask = (s: Session) => s.advance({ ...IDLE, action: 'ask' }, DT);

/** Mainkan sampai habis dengan mengikuti jawaban, bukan layar. `each` dipanggil sebelum tiap langkah. */
function playAll(s: Session, each: (s: Session) => void): Set<string> {
  const heard = new Set<string>();
  for (let i = 0; i < 60_000 && s.journey.phase !== 'arrived' && s.journey.phase !== 'lost'; i++) {
    each(s);
    const g = s.answer(), j = s.journey, plan = s.city.plan(j.station);
    let input: Input = IDLE;
    if (j.ride) {
      const coming = view(s).riding!.next === city.stations.get(g.alightAt!)?.name && !primaryOf(s.city, s.trip, j, false, false)!.label.startsWith('Turun sekarang');
      if (coming && !j.ride.alight && i % 20 === 0) input = { ...IDLE, action: 'alight' };
    } else {
      const track = plan.platforms.flatMap((p) => p.tracks).find((t) => t.id === g.trackId), goal = track ? track.doors[4]! : exitPoint(plan, g.exit!);
      const right = track && s.canBoard() && Math.hypot(j.pos.x - goal.x, j.pos.z - goal.z) < 1.2;
      input = { ...IDLE, run: true, ...(right ? { action: 'board' as const } : i % 40 === 0 ? { target: goal } : {}) };
    }
    s.advance(input, DT).forEach((x) => heard.add(x));
  }
  return heard;
}

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

describe('tanpa bertanya', () => {
  test('dimainkan sampai habis: petunjuk selalu kosong, hasil dan kode teman konsisten', () => {
    const s = make();
    s.depart();
    expect(s.started).toBe(true);
    let rode = false;
    const heard = playAll(s, () => {
      expect(s.guide()).toMatchObject({ step: null, trackId: null, exit: null, alightAt: null });
      const v = view(s);
      expect(v.step).toBeNull();
      if (!s.journey.ride) { expect(v.riding).toBeNull(); return; }
      rode = true;
      expect(v.riding!.stops.length).toBeGreaterThan(0);
      expect(v.riding!.car).toBe(s.journey.ride.car); // UI menghitung gerbong dari 0
    });
    expect(rode).toBe(true);
    expect(s.journey.phase).toBe('arrived');
    for (const signal of ['naik', 'turun', 'pintu', 'berangkat', 'gerbang']) expect(heard).toContain(signal);
    const result = s.finish('2026-12-25');
    expect(result.won).toBe(s.journey.time <= s.trip.target);
    expect(result.target).toBe(s.trip.target);
    expect(result.mine.length).toBe(s.journey.ridden.length);
    expect(result.learned.length).toBeGreaterThan(0);
    expect(`${result.title}${result.summary}${result.shareText}`).not.toMatch(/HP/);
    expect(result.shareText.split('\n')).toHaveLength(3); // judul, asal ke tujuan, hasil: tanpa huruf jalur
    const code = decodeChallenge(city, result.challengeCode)!;
    expect([code.seed, code.level]).toEqual([SEED, 3]);
    const friend = Session.create(city, 'tantangan', code.seed, code);
    expect([friend.trip.from, friend.trip.to, friend.trip.level]).toEqual([s.trip.from, s.trip.to, 3]);
    expect(friend.opponents.map((o) => o.id)).toContain('teman');
  });

  test('hasil memakai jam janji: kurang dari 3 menit sebelumnya mepet tapi menang, sesudahnya telat', () => {
    const at = (late: number) => arrived(make(), late).finish('');
    expect(at(-180)).toMatchObject({ verdict: 'tepat', won: true, lost: false, title: 'Sampai! Masih sempat ngopi.', friend: null });
    expect(at(-179)).toMatchObject({ verdict: 'mepet', won: true, title: 'Nyaris! Untung masih keburu.' });
    expect(at(0)).toMatchObject({ verdict: 'mepet', won: true });
    expect(at(1)).toMatchObject({ verdict: 'telat', won: false, lost: false, title: 'Sampai, tapi udah ditungguin.' });
    expect(at(-600).summary).toContain('10 menit sebelum janji');
    expect(at(300).summary).toContain('telat 5 menit');
    expect(at(-600).shareText).toMatch(/menit, tepat waktu$/);
    expect(at(0).shareText).toMatch(/menit, mepet$/);
    expect(at(300).shareText).toMatch(/menit, telat 5 menit$/);
  });

  test('kereta habis: kalah, tanpa kode dan tanpa perbandingan teman', () => {
    const s = versus(0);
    s.journey = { ...s.journey, phase: 'lost' };
    expect(s.finish('')).toMatchObject({ verdict: 'kehabisan', won: false, lost: true, friend: null, challengeCode: '', title: 'Keretanya habis. Malam ini nginep di luar.', shareText: expect.stringMatching(/Ketinggalan kereta terakhir$/) });
  });

  test('temannya lebih cepat atau lebih lambat, terpisah dari ringkasan', () => {
    const results = [-60, 60].map((late) => arrived(versus(0), late).finish(''));
    expect(results.map((r) => r.friend)).toEqual(['lebih lambat', 'lebih cepat']);
    for (const r of results) expect(r.summary).not.toMatch(/teman/i);
  });

  test('cap baru membawa id stasiunnya', () => {
    const s = arrived(make(), 0);
    s.stamps.push('ueno');
    expect(s.finish('').stamps.fresh).toEqual([city.stations.get('ueno')]);
  });

  test('lawan tidak membocorkan stasiun, dan perkiraan HP bukan lawan lagi', () => {
    const arrive = 9 * 3600 + 41 * 60, marks = [{ time: 9 * 3600, station: 'shibuya' }];
    const s = Session.create(city, 'tantangan', SEED, { mode: 'perjalanan', seed: SEED, level: 2, marks, arrive });
    expect(s.opponents.map((o) => o.id)).not.toContain('hp');
    const friend = s.opponents.find((o) => o.id === 'teman')!;
    expect(rivalView(friend, arrive - 1)).toEqual({ id: 'teman', label: 'Teman', color: friend.color, status: 'masih di jalan' });
    expect(rivalView(friend, arrive).status).toBe('sampai 09:41');
    expect(JSON.stringify(view(s).rivals)).not.toMatch(/shibuya/i);
  });
});

describe('bertanya ke petugas', () => {
  test('jauh dari loket tidak terjadi apa-apa', () => {
    const s = make(), { rect } = s.city.plan(s.trip.from).props.find((p) => p.kind === 'petugas')!;
    s.journey = { ...s.journey, pos: { x: rect.x1 + ASK_RANGE + 1, z: rect.z1 + 1 } };
    const { time } = s.journey;
    ask(s);
    expect(s.journey.time - time).toBeLessThan(1);
    expect(s.hint).toBeNull();
  });

  test('tiga menit untuk jalur, arah, dan peron yang benar; tidak bisa dua kali; hilang saat naik', () => {
    const s = toStaff(make()), { time } = s.journey;
    ask(s);
    expect(s.journey.time - time).toBeCloseTo(ASK_SECONDS + DT * 5);
    const leg = s.bestFromHere()!.legs[0]!, track = s.city.plan(s.trip.from).platforms.flatMap((p) => p.tracks).find((t) => t.id === leg.way.id)!, g = s.guide();
    expect([g.trackId, g.exit]).toEqual([track.id, null]);
    expect(g.step!.text).toBe(`Ke peron ${track.number}, ${track.service.line.name}`);
    expect(g.step!.detail).toContain(track.toward);
    expect(view(s).step).toEqual(g.step);
    const asked = s.journey.time, { hint } = s;
    ask(s);
    expect(s.journey.time - asked).toBeLessThan(1);
    expect(s.hint).toBe(hint);
    for (let i = 0; i < 60_000 && !s.journey.ride; i++) s.advance({ ...IDLE, ...(s.canBoard() ? { action: 'board' as const } : i % 40 === 0 ? { target: track.doors[4]! } : {}) }, DT);
    expect(s.journey.ride!.way.id).toBe(track.id);
    expect(s.hint).toBeNull();
    expect(s.guide()).toMatchObject({ step: null, trackId: null, alightAt: null });
  });

  test('tangga ditutup di sini: peron yang ditunjuk tetap bisa dicapai', () => {
    const s = find((x) => x.trip.closure !== null);
    s.journey = { ...s.journey, station: s.trip.closure!.station };
    ask(toStaff(s));
    const g = s.guide(), track = s.city.plan(s.journey.station).platforms.flatMap((p) => p.tracks).find((t) => t.id === g.trackId);
    if (s.journey.station === s.trip.to) expect(g.exit).toBe(s.trip.exit);
    else expect(findPath(s.city.grid(s.journey.station), s.journey.pos, track!.doors[4]!).length).toBeGreaterThan(0);
    expect(g.trackId).toBe(s.bestFromHere()!.legs[0]?.way.id ?? null);
  });

  test('gangguan yang terjadi selama bertanya diumumkan dan ikut dihitung; yang belum terjadi tidak dibocorkan', () => {
    const s = find((x) => x.trip.delay !== null), { delay } = s.trip;
    expect(departureRows(city, s.trip, { ...s.journey, time: delay!.from - 1 })).toEqual(departureRows(city, { ...s.trip, delay: null }, { ...s.journey, time: delay!.from - 1 }));
    s.journey = { ...s.journey, time: delay!.from - ASK_SECONDS - 60 };
    expect(ask(toStaff(s))).not.toContain('gangguan');
    const blind = new Session(city, { ...s.trip, delay: null }, 'perjalanan', null);
    blind.journey = s.journey;
    expect(s.hint!.map((l) => [l.way.id, l.dep])).toEqual(blind.bestFromHere()!.legs.map((l) => [l.way.id, l.dep]));
    const later = new Session(city, s.trip, 'perjalanan', null);
    later.journey = { ...later.journey, time: delay!.from - 60 };
    const heard = ask(toStaff(later));
    expect(heard).toEqual(['gangguan']);
    expect(announcementFor('gangguan', later)).toMatchObject({ kind: 'gangguan', line: delay!.lineId });
    expect(later.notice()).toContain('terlambat');
    expect(later.hint).toEqual(later.bestFromHere()!.legs);
  });

  test('gangguan baru setelah bertanya: jawaban lama gugur dan boleh bertanya lagi', () => {
    const s = find((x) => x.trip.delay !== null), { delay } = s.trip;
    s.journey = { ...s.journey, time: delay!.from - ASK_SECONDS - 30 };
    ask(toStaff(s));
    const others = new Session(city, { ...s.trip, delay: { ...delay!, lineId: 'jalur-lain' } }, 'perjalanan', null);
    for (const x of [s, others]) x.hint = [{ ...s.hint![0]!, way: city.ways.find((w) => w.service.line.id === delay!.lineId)! }];
    others.journey = { ...others.journey, time: delay!.from - 0.01 };
    others.advance(IDLE, DT);
    expect(others.hint).not.toBeNull(); // gangguan di jalur lain tidak menghapus jawaban yang sudah dibayar
    s.journey = { ...s.journey, time: delay!.from - 0.01 };
    s.advance(IDLE, DT);
    expect(s.hint).toBeNull();
    ask(s);
    expect(s.hint).toEqual(s.bestFromHere()!.legs);
  });

  test('di stasiun tujuan diarahkan ke gerbang', () => {
    const s = make();
    s.journey = { ...s.journey, station: s.trip.to };
    ask(toStaff(s));
    expect(s.guide()).toMatchObject({ trackId: null, exit: s.trip.exit });
    expect(s.guide().step!.text).toBe('Keluar lewat gerbang mana saja');
  });

  test('kereta terakhir sudah habis: petugas bilang begitu, bukan diam', () => {
    const s = make();
    s.journey = { ...s.journey, time: 22.9 * 3600, checked: 22.9 * 3600 };
    vi.spyOn(s, 'bestFromHere').mockReturnValue(null);
    ask(toStaff(s));
    expect(s.guide().step!.text).toContain('Nggak ada kereta');
    expect(s.guide().trackId).toBeNull();
    expect(view(s).primary).toContain('Tanya petugas'); // jawabannya tidak bisa diikuti, jadi boleh bertanya lagi
  });

  test('tombol E: tanya petugas di loket, hilang setelah dijawab; naik dan turun didahulukan', () => {
    const s = make();
    expect(view(s).primary).toBeNull();
    toStaff(s);
    expect(view(s).primary).toBe('Tanya petugas (3 menit)');
    expect(primaryOf(s.city, s.trip, s.journey, false, false)!.action).toBe('ask');
    expect(primaryOf(s.city, s.trip, s.journey, true, false)!.action).toBe('board');
    ask(s);
    expect(view(s).primary).toBeNull();
  });

  test('tombol naik yang diingat tidak pernah berubah menjadi bertanya', () => {
    const s = toStaff(make()), { time } = s.journey;
    s.advance({ ...IDLE, action: 'board' }, DT);
    for (let i = 0; i < 40; i++) s.advance(IDLE, DT);
    expect(s.journey.time - time).toBeLessThan(15);
    expect(s.hint).toBeNull();
  });
});

describe('pelajaran perjalanan pertama', () => {
  const save = (trips: number) => saveProgress({ ...readProgress(), trips, wins: 0 });
  const first = (seed = SEED) => { save(0); return Session.create(city, 'perjalanan', seed, null); };
  /** Pelajaran di setiap tempat dan nama tempatnya, dari satu perjalanan yang dipindah-pindah. */
  function lessons(s: Session) {
    const start = s.journey, step = (j: Partial<Session['journey']>) => { s.journey = { ...start, ...j }; expect(s.guide()).toMatchObject({ trackId: null, exit: null, alightAt: null }); return view(s).step; };
    const leg = s.bestFromHere()!.legs[0]!, onPlatform = (id: string) => s.city.plan(id).platforms[0]!.tracks[0]!.doors[4]!;
    const ride = { way: leg.way, run: leg.run, boardIndex: leg.fromIndex, index: leg.fromIndex, car: 0, alight: false, boardedAt: leg.dep }, ridden = [{ leg, reachedPlatform: 0, car: 0 }];
    const other = leg.way.stops.find((id) => id !== s.trip.from && id !== s.trip.to)!;
    const all = {
      aula: step({}), peron: step({ pos: onPlatform(s.trip.from) }), kereta: step({ phase: 'riding', ride }),
      tujuan: step({ station: s.trip.to, ridden, pos: onPlatform(s.trip.to) }), lain: step({ station: other, ridden, pos: onPlatform(other) }),
    };
    s.journey = start;
    return all;
  }

  test('tiap tempat punya pelajaran sendiri, dan isinya sama untuk tujuan dan rute apa pun', () => {
    const base = lessons(first(1)), texts = Object.values(base).map((x) => x!.text);
    expect(new Set(texts).size).toBe(5);
    const routes = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const s = first(seed);
      expect(s.trip.level).toBe(1);
      routes.add(`${s.bestFromHere()!.legs[0]!.way.id}>${s.trip.to}`);
      expect(lessons(s)).toEqual(base);
    }
    expect(routes.size).toBeGreaterThan(8);
    for (const x of Object.values(base)) expect(x).toMatchObject({ color: null, letter: null });
    const said = JSON.stringify(base);
    expect(said).not.toMatch(/\d/);
    for (const { name } of [...STATIONS, ...LINES]) expect(said).not.toContain(name);
  });

  test('dimainkan sampai habis: hanya pelajaran umum yang tampil, tetap ada walau simpanan berubah, dan "Lagi" tidak mengulangnya', () => {
    const s = first(), allowed = Object.values(lessons(s)).map((x) => x!.text), seen = new Set<string>();
    playAll(s, () => {
      if (s.journey.ride) save(5); // tab lain menyelesaikan perjalanan
      const g = s.guide();
      expect([g.trackId, g.exit, g.alightAt]).toEqual([null, null, null]);
      expect(allowed).toContain(g.step!.text);
      seen.add(g.step!.text);
    });
    expect(s.journey.phase).toBe('arrived');
    expect(seen.size).toBeGreaterThanOrEqual(4); // aula, peron, kereta, tujuan
    save(0);
    s.finish('');
    expect(view(new Session(city, s.trip, s.mode, s.challenge)).step).toBeNull();
  });

  test('jawaban petugas didahulukan; setelah naik kembali ke pelajaran', () => {
    const s = first(), { kereta, peron } = lessons(s), track = () => s.city.plan(s.trip.from).platforms.flatMap((p) => p.tracks).find((t) => t.id === s.guide().trackId)!;
    expect(kereta).not.toBeNull();
    expect(view(toStaff(s)).primary).toContain('Tanya petugas');
    ask(s);
    expect(view(s).step!.text).toContain('Ke peron');
    const door = track().doors[4]!;
    s.journey = { ...s.journey, pos: door };
    expect(view(s).step).not.toEqual(peron);
    for (let i = 0; i < 60_000 && !s.journey.ride; i++) s.advance({ ...IDLE, ...(s.canBoard() ? { action: 'board' as const } : {}) }, DT);
    expect(view(s).step).toEqual(kereta);
  });

  test('tidak ada di perjalanan kedua, di tingkat lain, atau di mode lain', () => {
    first();
    const code = { mode: 'perjalanan' as const, seed: SEED, level: 1 as const, marks: [], arrive: 0 };
    const none = [make(2), make(3), Session.create(city, 'tantangan', SEED, code), Session.create(city, 'harian', 20261231, null), Session.create(city, 'terakhir', SEED, null)];
    save(1);
    for (const s of [...none, make(1)]) expect(Object.values(lessons(s))).toEqual([null, null, null, null, null]);
  });
});

describe('hasil rute harian', () => {
  const SEED_TODAY = 20261231, TODAY = '2026-12-31';
  const daily = (late: number, today = TODAY) => arrived(Session.create(city, 'harian', SEED_TODAY, null), late).finish(today);
  beforeEach(() => saveProgress({ ...readProgress(), daily: '', dailyVerdict: null }));
  test('percobaan pertama yang disimpan, main ulang tidak menggantinya', () => {
    expect(dailyResult(TODAY)).toBeNull();
    daily(300);
    expect(dailyResult(TODAY)).toBe('telat');
    daily(-600);
    expect(dailyResult(TODAY)).toBe('telat');
  });
  test('hasil kemarin tidak dipakai hari ini, dan diganti hasil hari ini', () => {
    saveProgress({ ...readProgress(), daily: '2026-12-30', dailyVerdict: 'telat' });
    expect(dailyResult(TODAY)).toBeNull();
    daily(-600);
    expect(dailyResult(TODAY)).toBe('tepat');
  });
  test('rute kemarin yang selesai lewat tengah malam bukan hasil hari ini', () => {
    daily(0, '2027-1-1');
    expect(dailyResult('2027-1-1')).toBeNull();
  });
  test('simpanan lama yang sudah main hari ini tetap "sudah" walau diulang', () => {
    saveProgress({ ...readProgress(), daily: TODAY });
    daily(0);
    expect(dailyResult(TODAY)).toBe('sudah');
  });
  test('mode lain tidak mengisi hasil harian', () => {
    arrived(make(), 0).finish(TODAY);
    expect(dailyResult(TODAY)).toBeNull();
  });

  /** Modul baru, seperti halaman yang dimuat ulang. */
  const reload = async (raw: string) => {
    vi.resetModules();
    vi.stubGlobal('localStorage', { getItem: () => raw, setItem: () => {} });
    try { const fresh = await import('../src/tokyo/game/storage.ts'); return { result: fresh.dailyResult(TODAY), trips: fresh.readProgress().trips }; } finally { vi.unstubAllGlobals(); }
  };
  test.each([
    ['hasil tersimpan', { daily: TODAY, dailyVerdict: 'mepet' }, 'mepet'], ['simpanan lama', { daily: TODAY }, 'sudah'], ['hasil rusak', { daily: TODAY, dailyVerdict: 'constructor' }, 'sudah'],
    ['hasil bukan teks', { daily: TODAY, dailyVerdict: { a: 1 } }, 'sudah'], ['tanggal rusak', { daily: 7, dailyVerdict: 'tepat' }, null], ['kemarin', { daily: '2026-12-30', dailyVerdict: 'tepat' }, null],
  ])('dibaca dari simpanan: %s', async (_, saved, result) => { expect(await reload(JSON.stringify({ trips: 4, ...saved }))).toEqual({ result, trips: 4 }); });
  test('JSON terpotong', async () => { expect(await reload('{"daily":')).toEqual({ result: null, trips: 0 }); });
});

describe('tingkat', () => {
  const challenge = { mode: 'perjalanan' as const, seed: SEED, level: 2 as const, marks: [], arrive: 0 };
  const saved = (trips: number, wins: number) => { saveProgress({ ...readProgress(), trips, wins }); return Session.create(city, 'perjalanan', SEED, null).trip.level; };
  test('dari argumen, lalu kode, lalu simpanan', () => {
    expect([saved(0, 0), saved(2, 0), saved(9, 3)]).toEqual([1, 2, 3]);
    saveProgress({ ...readProgress(), trips: 0, wins: 0 });
    expect(Session.create(city, 'tantangan', SEED, challenge).trip.level).toBe(2);
    expect(Session.create(city, 'tantangan', SEED, challenge, 3).trip.level).toBe(3);
    expect(Session.create(city, 'harian', 20261231, null).trip.level).toBe(3);
    expect(Session.create(city, 'terakhir', SEED, null).trip.level).toBe(3);
  });
  test('bayangan lama tidak dipakai di tingkat lain', () => { expect(make(2).key).not.toBe(make(3).key); });
});

describe('jawaban lengkap dan papan', () => {
  test('mengaku kalau pemain keluar dari rute, dan turun terlalu cepat berarti naik jalur yang sama lagi', () => {
    const s = make(), { legs } = s.bestFromHere()!;
    expect(guideOf(city, s.trip, s.journey, []).trackId).toBeNull();
    const long = find((x) => x.bestFromHere()!.legs.some((l) => l.toIndex - l.fromIndex > 1)), route = long.bestFromHere()!.legs, leg = route.find((l) => l.toIndex - l.fromIndex > 1)!;
    expect(guideOf(city, long.trip, { ...long.journey, station: leg.way.stops[(leg.fromIndex + 1) % leg.way.stops.length]! }, route).trackId).toBe(leg.way.id);
    expect(guideOf(city, s.trip, { ...s.journey, station: s.trip.to }, legs).exit).toBe(s.trip.exit);
  });

  test('kelewatan stasiun: petunjuk bilang begitu, bukan terus menyuruh turun', () => {
    const ok = (l: { toIndex: number; way: { stops: readonly unknown[] } }) => l.toIndex < l.way.stops.length - 1;
    const s = find((x) => x.bestFromHere()!.legs.some(ok)), { legs } = s.bestFromHere()!, leg = legs.find(ok)!;
    const ride = { way: leg.way, run: leg.run, boardIndex: leg.fromIndex, index: leg.toIndex, car: 0, alight: false, boardedAt: leg.dep };
    expect(guideOf(city, s.trip, { ...s.journey, phase: 'riding', ride }, legs).step!.detail).toBe('Sekarang');
    expect(guideOf(city, s.trip, { ...s.journey, phase: 'riding', ride: { ...ride, index: leg.toIndex + 1 } }, legs).step!.text).toBe('Kelewatan!');
  });

  test('peta kota ramai siang hari dan kosong setelah kereta terakhir', () => {
    const noon = trainsNow(city, 12 * 3600);
    expect(noon.length).toBeGreaterThan(200);
    expect(noon.every((t) => t.t >= 0 && t.t <= 1)).toBe(true);
    expect(trainsNow(city, 28 * 3600)).toHaveLength(0);
    expect(departureRows(city, { delay: null } as never, { station: 'shibuya', time: 28 * 3600 } as never)).toEqual([]);
  });
});

describe('jeda', () => {
  const at = { screen: 'main', phoneOpen: false, paused: false, hopping: false } as const;
  test('Escape bertahap: HP, lalu jeda, lalu lanjut', () => {
    expect(onEscape({ ...at, phoneOpen: true })).toBe('tutup-hp');
    expect(onEscape(at)).toBe('jeda');
    expect(onEscape({ ...at, paused: true })).toBe('lanjut');
    expect(onEscape({ ...at, hopping: true })).toBeNull(); // pintu transisi sedang jalan
  });
  test('kehilangan fokus hanya menjeda permainan yang sedang berjalan', () => {
    expect(onLeave(at)).toBe('jeda');
    expect(onLeave({ ...at, phoneOpen: true })).toBe('jeda');
    expect(onLeave({ ...at, hopping: true })).toBe('nanti');
    expect(onLeave({ ...at, paused: true })).toBeNull();
    for (const screen of ['judul', 'rencana', 'hasil'] as const) { expect(onLeave({ ...at, screen })).toBeNull(); expect(onEscape({ ...at, screen })).toBeNull(); }
  });

  /** Putaran gambar seperti di main.ts: `raw` selisih jam browser. */
  const frames = (s: Session, raw: number, paused: boolean, count = 1) => { for (let i = 0; i < count; i++) for (let left = frameTime(raw, paused); left > 1e-9; left -= DT) s.advance(IDLE, Math.min(DT, left)); };
  test('selama jeda jam dan perjalanan diam, dan gambar pertama sesudahnya tidak melompat', () => {
    const s = make();
    s.depart();
    frames(s, DT, false, 20);
    const frozen = s.journey;
    frames(s, 30, true, 50);
    expect(s.journey).toBe(frozen);
    frames(s, 600, false); // browser melapor sepuluh menit
    expect(s.journey.real - frozen.real).toBeLessThanOrEqual(0.1 + 1e-9);
  });
  test('jeda di dalam kereta: jalannya sama persis dengan tanpa jeda', () => {
    const run = (pauses: boolean) => {
      const s = make(), seen: number[] = [];
      playAll(s, () => { if (pauses && s.journey.ride) frames(s, 5, true); seen.push(s.journey.time); });
      expect(s.journey.phase).toBe('arrived');
      return seen;
    };
    expect(run(true)).toEqual(run(false));
  });
  test('jeda saat menunggu dipercepat: percepatan berlanjut dan kereta berikutnya tidak terlewat', () => {
    const run = (pauses: boolean) => {
      const s = make(), track = city.plan(s.journey.station).platforms.flatMap((p) => p.tracks).find((t) => t.id === s.answer().trackId)!;
      s.journey = { ...s.journey, pos: track.doors[4]! };
      for (let i = 0; i < 2000 && !s.journey.waiting; i++) frames(s, DT, false);
      expect(s.journey.waiting).toBe(true);
      for (let i = 0; i < 4000 && !s.doorsOpen(); i++) { if (pauses) frames(s, 5, true); frames(s, DT, false); }
      expect(s.canBoard()).toBe(true);
      return s.journey.time;
    };
    expect(run(true)).toBe(run(false));
  });
});
