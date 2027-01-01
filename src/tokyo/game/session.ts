import { hash } from '../core/rng.ts';
import type { StationId } from '../types.ts';
import { formatClock } from '../../core/time.ts';
import { type Challenge, encodeChallenge } from '../core/challenge.ts';
import { type City, callOf, isTerminus, nextDeparture } from '../core/city.ts';
import { APPROACH, type Input, type Journey, boardable, canWait, currentCall, facingTrack, goalAt, nearStaff, nearestCar, originOf, startJourney, step, trainAt } from '../core/journey.ts';
import { type Leg, type Route, findRoute, BEST_PACE } from '../core/router.ts';
import { RASA } from '../core/rasa.ts';
import { withClosure } from '../core/tutup.ts';
import { lossesOf } from '../core/summary.ts';
import { type Level, type Trip, type TripMode, createTrip, dailySeed, levelFor } from '../core/trips.ts';
import type { Mode, ResultView, Verdict } from '../ui/model.ts';
import { platformAt } from '../core/plan.ts';
import { lessonOf } from './ajar.ts';
import { type Guide, isUseful, NO_GUIDE, announcedDelay, guideOf } from './guide.ts';
import { type GhostSample, readGhost, readProgress, saveGhost, saveProgress } from './storage.ts';
import { type Opponent, legView, learnKey, tripCard, whereOf } from './views.ts';

export type Signal = 'naik' | 'turun' | 'pintu' | 'berangkat' | 'menjelang' | 'masuk' | 'gangguan' | 'gerbang' | 'kalah';
const STILL_SECONDS = 2, // cukup untuk membaca papan tanpa kehilangan waktu
  SAMPLE_REAL = 0.35, DEPART_CHIME = 14, NEXT_STOP = 26; // detik game sebelum tiba, saat stasiun berikutnya disebut
const CLOSE_CALL = 180; // detik: sampai kurang dari ini sebelum janji berarti mepet
const TITLES: Readonly<Record<Verdict, string>> = { tepat: 'Sampai! Masih sempat ngopi.', mepet: 'Nyaris! Untung masih keburu.', telat: 'Sampai, tapi udah ditungguin.', kehabisan: 'Keretanya habis. Malam ini nginep di luar.' };
const GHOST_COLOR = '#53d3e6', FRIEND_COLOR = '#e0568a';

/** Satu perjalanan dari berangkat sampai hasil. Tidak tahu apa-apa soal DOM atau three.js. */
export class Session {
  journey: Journey;
  hint: readonly Leg[] | null = null; // jawaban petugas; hilang saat naik kereta
  readonly opponents: readonly Opponent[];
  readonly ghost: readonly GhostSample[];
  started = false;
  readonly teaches: boolean; // perjalanan pertama; dibaca sekali supaya tidak hilang di tengah jalan
  readonly stamps: StationId[] = []; // stempel baru di perjalanan ini
  private still = 0;
  private justArrived = false; // masih di peron tempat turun: diam di sini berarti mencari arah, bukan menunggu
  private resting = false; // pemain memilih waktu normal; berlaku sampai ia berjalan lagi
  private eager = 0; // sisa detik tombol naik yang dipencet terlalu cepat masih diingat
  private samples: GhostSample[] = [];
  private lastSample = -1;
  private learned: string[] = [];
  private answered: { readonly at: string; readonly legs: readonly Leg[] } = { at: '', legs: [] };

  readonly city: City; // stasiun seperti yang dijalani pemain, termasuk tangga yang ditutup

  constructor(known: City, readonly trip: Trip, readonly mode: Mode, readonly challenge: Challenge | null) {
    const city = this.city = withClosure(known, trip.closure);
    this.journey = startJourney(city, trip);
    this.teaches = mode === 'perjalanan' && trip.level === 1 && readProgress().trips === 0;
    this.ghost = readGhost(this.key).filter((s) => city.stations.has(s[1])); // simpanan lama bisa menyebut stasiun yang sudah tidak ada
    this.opponents = [
      ...(challenge ? [{ id: 'teman', label: 'Teman', color: FRIEND_COLOR, marks: challenge.marks, arrive: challenge.arrive }] : []),
      ...(this.ghost.length ? [{ id: 'bayangan', label: 'Lu sebelumnya', color: GHOST_COLOR, marks: ghostMarks(this.ghost), arrive: this.ghost.at(-1)![0] }] : []),
    ];
  }

  static create(city: City, mode: Mode, seed: number, challenge: Challenge | null, level?: Level): Session {
    const tripMode: TripMode = challenge?.mode ?? (mode === 'tantangan' ? 'perjalanan' : mode);
    const { trips, wins } = readProgress();
    return new Session(city, createTrip(city, tripMode, seed, level ?? challenge?.level ?? (mode === 'perjalanan' ? levelFor(trips, wins) : 3)), mode, challenge);
  }
  static seedFor(mode: Mode, now: Date): number { return mode === 'harian' ? dailySeed(now) : now.getTime() >>> 0; }

  get key(): string { return `${this.trip.mode}-${this.trip.level}-${this.trip.seed}`; }
  /** Beda untuk tiap perjalanan; dipakai suara. */
  get soundSeed(): number { return hash(this.key); }

  depart(): void { this.started = true; }
  /** Yang boleh dilihat pemain: jawaban petugas, atau pelajaran di perjalanan pertama. Selain itu kosong. */
  guide(): Guide {
    const { city, trip, journey: j } = this;
    if (this.hint) return guideOf(city, trip, j, this.hint);
    return this.teaches ? { ...NO_GUIDE, step: lessonOf(trip, j, whereOf(city, j)) } : NO_GUIDE;
  }
  notice(): string | null {
    const { delay } = this.trip;
    if (!delay || this.journey.time < delay.from) return null;
    return `${this.city.lines.find((l) => l.id === delay.lineId)!.name} terlambat ${Math.round(delay.seconds / 60)} menit`;
  }

  /** reading: HP terbuka. Waktu tidak pernah dipercepat selama pemain membaca. */
  advance(input: Input, dt: number, reading = false): Signal[] {
    const before = this.journey, asks = input.action === 'ask' && !isUseful(this.guide()) && nearStaff(this.city, before);
    const { action, ...rest } = input, wish: Input = action && (action !== 'ask' || asks) ? { ...rest, action } : rest;
    const after = step(this.city, this.trip, before, this.autoWait(this.remember(wish, dt, reading), dt, reading), dt);
    this.journey = after;
    const { delay } = this.trip, stale = delay !== null && before.time < delay.from && after.time >= delay.from && this.hint?.some((l) => l.way.service.line.id === delay.lineId); // kabar baru membuat jawaban lama tidak berlaku
    if (asks) this.hint = this.bestFromHere()?.legs ?? [];
    else if (after.ride || stale) this.hint = null;
    this.sample(after);
    return this.signals(before, after);
  }

  /** Tombol naik yang dipencet sesaat sebelum pintu terbuka diulang sampai berhasil. Batal kalau pemain melakukan hal lain. */
  private remember(input: Input, dt: number, reading: boolean): Input {
    if (input.action === 'board') this.eager = RASA.ingatTombol;
    else this.eager = reading || this.journey.ride || input.action || input.target ? 0 : this.eager - dt;
    return !reading && !input.action && this.eager > 1e-9 ? { ...input, action: 'board' } : input;
  }

  /** Berdiri diam di peron berarti menunggu: waktu dipercepat tanpa harus mencari tombol. */
  private autoWait(input: Input, dt: number, reading: boolean): Input {
    const j = this.journey;
    if (reading) { this.still = 0; return j.waiting ? { ...input, action: 'rest' } : input; }
    if (input.action === 'rest') this.resting = true;
    else if (j.moving || j.ride || input.action === 'wait') this.resting = false;
    if (this.resting || j.ride || j.moving || j.waiting || input.action || input.target || input.move.x || input.move.z) { this.still = 0; return input; }
    this.still += dt;
    if (this.still < STILL_SECONDS) return input;
    this.still = 0;
    if (!platformAt(this.city.plan(j.station), j.pos)) this.justArrived = false;
    return !this.justArrived && canWait(this.city, this.trip, j) && this.trainComing() ? { ...input, action: 'wait' } : input;
  }

  /** Malam ini masih ada kereta di rel terdekat. Sengaja tidak memeriksa apakah rel itu benar: mencari peron adalah tugas pemain. */
  private trainComing(): boolean {
    const j = this.journey, id = facingTrack(this.city, j)?.id, stop = this.city.stopsAt.get(j.station)!.find((s) => s.way.id === id);
    return stop !== undefined && !isTerminus(stop) && nextDeparture(stop, j.time, this.trip.delay) !== null;
  }

  /** Kereta di rel terdekat sedang membuka pintu, walau pemain belum di depan pintunya. */
  doorsOpen(): boolean {
    const j = this.journey, track = facingTrack(this.city, j), t = track && trainAt(this.city, j.station, track, j.time, this.trip.delay);
    return t !== null && j.time >= t.arr && j.time < t.dep;
  }

  /** Jalur yang sedang ditunggu, untuk warna minigame. */
  guideLine() { return facingTrack(this.city, this.journey)!.service.line; }

  private sample(j: Journey): void {
    // Di kereta cukup satu titik per stasiun: perjalanan real time bisa puluhan menit.
    const still = j.ride !== null && this.samples.at(-1)?.[1] === currentCall(this.trip, j.ride).station && this.samples.at(-1)?.[2] === -999;
    if ((still || j.real - this.lastSample < SAMPLE_REAL) && j.phase !== 'arrived') return;
    this.lastSample = j.real;
    const at = j.ride ? [currentCall(this.trip, j.ride).station, -999, -999] as const : [j.station, round(j.pos.x), round(j.pos.z)] as const;
    this.samples.push([Math.round(j.time * 10) / 10, ...at]);
  }

  private signals(a: Journey, b: Journey): Signal[] {
    const out: Signal[] = [], { delay } = this.trip;
    if (delay && a.time < delay.from && b.time >= delay.from) out.push('gangguan');
    if (!a.ride && b.ride) out.push('naik');
    if (a.ride && !b.ride) { out.push('turun'); this.learn(b); this.justArrived = true; }
    if (b.phase === 'arrived') out.push('gerbang');
    if (b.phase === 'lost') out.push('kalah');
    if (b.ride) {
      const call = currentCall(this.trip, b.ride);
      if (a.ride && a.ride.index !== b.ride.index) out.push('pintu');
      const next = callOf(b.ride.way, b.ride.run, b.ride.index + 1, delay);
      if (a.time < call.dep && b.time >= call.dep) out.push('berangkat');
      if (next && a.time < next.arr - NEXT_STOP && b.time >= next.arr - NEXT_STOP) out.push('menjelang');
    } else if (b.phase === 'station') out.push(...this.platformSignals(a, b));
    return out;
  }

  private platformSignals(a: Journey, b: Journey): Signal[] {
    const track = facingTrack(this.city, b), t = track && trainAt(this.city, b.station, track, b.time, this.trip.delay);
    if (!t || a.station !== b.station) return [];
    const crossed = (at: number) => a.time < at && b.time >= at;
    return [...(crossed(t.arr - APPROACH + 5) ? ['masuk' as const] : []), ...(crossed(t.arr) ? ['pintu' as const] : []), ...(crossed(t.dep - DEPART_CHIME) ? ['berangkat' as const] : [])];
  }

  private learn(j: Journey): void {
    const last = j.ridden.at(-1)!, key = learnKey(j.station, last.leg.way.service.id), p = readProgress();
    if (p.learned.includes(key)) return;
    saveProgress({ ...p, learned: [...p.learned, key] });
    const car = nearestCar(this.city, j.station, last.leg.way.service.id, goalAt(this.city, this.trip, [], j.station))!;
    this.learned.push(`Di ${this.name(j.station)}, tangga ${last.leg.way.service.line.name} dekat gerbong ${car + 1}`);
  }

  private name(id: StationId): string { return this.city.stations.get(id)!.name; }
  canBoard(): boolean { return boardable(this.city, this.trip, this.journey) !== null; }

  finish(today: string): ResultView {
    const { journey: j, trip, city } = this, lost = j.phase === 'lost', won = !lost && j.time <= trip.target, p = readProgress();
    const verdict: Verdict = lost ? 'kehabisan' : !won ? 'telat' : trip.target - j.time < CLOSE_CALL ? 'mepet' : 'tepat';
    const firstDaily = this.mode === 'harian' && dayOf(trip.seed) === today && p.daily !== today; // rute kemarin bisa selesai lewat tengah malam
    const visited = [...new Set([...p.visited, ...j.marks.map((m) => m.station)])];
    saveProgress({ ...p, visited, trips: p.trips + 1, wins: p.wins + (won ? 1 : 0), ...(firstDaily ? { daily: today, dailyVerdict: verdict } : {}) });
    if (!lost) saveGhost(this.key, this.samples);
    const diff = Math.round(Math.abs(trip.target - j.time) / 60), friend = this.challenge;
    return {
      trip: tripCard(city, trip, this.mode), won, lost, verdict,
      friend: !friend || lost ? null : j.time < friend.arrive ? 'lebih lambat' : 'lebih cepat',
      title: TITLES[verdict],
      summary: lost ? `Dari ${this.name(j.station)}, sudah tidak ada kereta ke ${this.name(trip.to)}.` : `Sampai ${this.name(trip.to)} jam ${formatClock(j.time)}, ${won ? (diff ? `${diff} menit sebelum janji` : 'pas di jam janji') : lateBy(diff)}.`,
      arrive: j.time, target: trip.target, best: trip.best.arrive, mine: j.ridden.map((r) => legView(city, r.leg)), bestLegs: trip.best.legs.map((l) => legView(city, l)), losses: lossesOf(city, trip, j),
      shareText: this.shareText(verdict, diff), challengeCode: lost ? '' : encodeChallenge(city, { mode: trip.mode, seed: trip.seed, level: trip.level, marks: j.marks, arrive: j.time }),
      visited: visited.length, totalStations: city.stations.size, learned: this.learned,
      stamps: { total: readProgress().stamps.length, fresh: this.stamps.map((id) => city.stations.get(id)!) },
    };
  }

  private shareText(verdict: Verdict, diff: number): string {
    const { trip, journey: j } = this;
    const title = this.mode === 'harian' ? `Kereta Terakhir, ${trip.seed % 100}/${Math.floor(trip.seed / 100) % 100}` : 'Kereta Terakhir';
    const end = verdict === 'kehabisan' ? 'Ketinggalan kereta terakhir' : `${Math.round((j.time - trip.start) / 60)} menit, ${verdict === 'tepat' ? 'tepat waktu' : verdict === 'mepet' ? 'mepet' : lateBy(diff)}`;
    return `${title}\n${this.name(trip.from)} → ${this.name(trip.to)}\n${end}`;
  }

  /** Rute terbaik dari tempat pemain berdiri, menurut gangguan yang sudah diumumkan dan tangga yang ditutup. */
  bestFromHere(): Route | null {
    const { city, trip, journey: j } = this;
    return findRoute(city, { origins: [{ at: originOf(city, j), legs: [] }], to: trip.to, exit: trip.exit, pace: BEST_PACE, delay: announcedDelay(trip, j.time) });
  }
  /** Jawaban lengkap, hanya untuk uji otomatis. Dihitung sekali tiap stasiun; di kereta memakai rute terakhir. */
  answer(): Guide {
    const j = this.journey, at = `${j.station}#${j.ridden.length}`;
    if (!j.ride && at !== this.answered.at) this.answered = { at, legs: this.bestFromHere()?.legs ?? [] };
    return guideOf(this.city, this.trip, j, this.answered.legs);
  }
}

const lateBy = (minutes: number) => (minutes ? `telat ${minutes} menit` : 'telat kurang dari semenit');
/** Tanggal rute harian, bentuknya sama dengan today() di main.ts. */
const dayOf = (seed: number) => `${Math.floor(seed / 10000)}-${Math.floor(seed / 100) % 100}-${seed % 100}`;
const round = (v: number) => Math.round(v * 10) / 10;
function ghostMarks(samples: readonly GhostSample[]) {
  return samples.filter((s, i) => i === 0 || s[1] !== samples[i - 1]![1]).map((s) => ({ time: s[0], station: s[1] }));
}
