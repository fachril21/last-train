import { hash } from '../core/rng.ts';
import type { StationId } from '../types.ts';
import { formatClock } from '../../core/time.ts';
import { type Challenge, encodeChallenge } from '../core/challenge.ts';
import { type City, callOf, isTerminus, nextDeparture } from '../core/city.ts';
import { APPROACH, type Input, type Journey, boardable, canWait, currentCall, facingTrack, goalAt, nearestCar, startJourney, step, trainAt } from '../core/journey.ts';
import { type Leg, type Route, findRoute, BEST_PACE } from '../core/router.ts';
import { RASA } from '../core/rasa.ts';
import { withClosure } from '../core/tutup.ts';
import { lossesOf } from '../core/summary.ts';
import { type Trip, type TripMode, createTrip, dailySeed } from '../core/trips.ts';
import type { Mode, ResultView, RouteView } from '../ui/model.ts';
import { platformAt } from '../core/plan.ts';
import { askPhone, guideOf } from './guide.ts';
import { type GhostSample, readGhost, readProgress, saveGhost, saveProgress } from './storage.ts';
import { type Opponent, legView, learnKey, marksOf, routeViews, tripCard } from './views.ts';

export type Signal = 'naik' | 'turun' | 'pintu' | 'berangkat' | 'menjelang' | 'masuk' | 'gangguan' | 'gerbang' | 'kalah';
const STILL_SECONDS = 2, // cukup untuk membaca papan tanpa kehilangan waktu
  SAMPLE_REAL = 0.35, DEPART_CHIME = 14, NEXT_STOP = 26; // detik game sebelum tiba, saat stasiun berikutnya disebut
const PHONE_COLOR = '#f08a24', GHOST_COLOR = '#53d3e6', FRIEND_COLOR = '#e0568a';

/** Satu perjalanan dari memilih rute sampai hasil. Tidak tahu apa-apa soal DOM atau three.js. */
export class Session {
  journey: Journey;
  legs: readonly Leg[] = [];
  routes: readonly Route[] = [];
  readonly opponents: readonly Opponent[];
  readonly ghost: readonly GhostSample[];
  started = false;
  readonly stamps: StationId[] = []; // stempel baru di perjalanan ini
  private still = 0;
  private justArrived = false; // masih di peron tempat turun: diam di sini berarti mencari arah, bukan menunggu
  private resting = false; // pemain memilih waktu normal; berlaku sampai ia berjalan lagi
  private eager = 0; // sisa detik tombol naik yang dipencet terlalu cepat masih diingat
  private samples: GhostSample[] = [];
  private lastSample = -1;
  private learned: string[] = [];

  readonly city: City; // stasiun seperti yang dijalani pemain, termasuk tangga yang ditutup

  constructor(private readonly known: City, readonly trip: Trip, readonly mode: Mode, readonly challenge: Challenge | null) {
    const city = this.city = withClosure(known, trip.closure);
    this.journey = startJourney(city, trip);
    this.ghost = readGhost(this.key).filter((s) => city.stations.has(s[1])); // simpanan lama bisa menyebut stasiun yang sudah tidak ada
    this.replan();
    const phone = this.routes[0]!;
    this.opponents = [
      { id: 'hp', label: 'Perkiraan HP', color: PHONE_COLOR, marks: marksOf(trip, phone), arrive: trip.target },
      ...(challenge ? [{ id: 'teman', label: 'Teman', color: FRIEND_COLOR, marks: challenge.marks, arrive: challenge.arrive }] : []),
      ...(this.ghost.length ? [{ id: 'bayangan', label: 'Lu sebelumnya', color: GHOST_COLOR, marks: ghostMarks(this.ghost), arrive: this.ghost.at(-1)![0] }] : []),
    ];
  }

  static create(city: City, mode: Mode, seed: number, challenge: Challenge | null): Session {
    const tripMode: TripMode = challenge?.mode ?? (mode === 'tantangan' ? 'perjalanan' : mode);
    return new Session(city, createTrip(city, tripMode, seed), mode, challenge);
  }
  static seedFor(mode: Mode, now: Date): number { return mode === 'harian' ? dailySeed(now) : now.getTime() >>> 0; }

  get key(): string { return `${this.trip.mode}-${this.trip.seed}`; }
  /** Beda untuk tiap perjalanan; dipakai suara. */
  get soundSeed(): number { return hash(this.key); }

  replan(): void { this.routes = askPhone(this.known, this.trip, this.journey); }
  routeCards(): RouteView[] { return routeViews(this.city, this.trip, this.journey.time, this.routes); }
  choose(id: string): boolean {
    const route = this.routes[Number(id)];
    if (!route) return false;
    this.legs = route.legs;
    this.started = true;
    return true;
  }
  /** Petunjuk peron lengkap: selalu di perjalanan pertama, sesudah itu hanya kalau diminta. */
  help = readProgress().trips === 0;
  guide() { return guideOf(this.city, this.trip, this.journey, this.legs, this.help); }
  notice(): string | null {
    const { delay } = this.trip;
    if (!delay || this.journey.time < delay.from) return null;
    return `${this.city.lines.find((l) => l.id === delay.lineId)!.name} terlambat ${Math.round(delay.seconds / 60)} menit`;
  }

  /** reading: HP terbuka. Waktu tidak pernah dipercepat selama pemain membaca. */
  advance(input: Input, dt: number, reading = false): Signal[] {
    const before = this.journey, after = step(this.city, this.trip, before, this.autoWait(this.remember(input, dt, reading), dt, reading), dt);
    this.journey = after;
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
    const car = nearestCar(this.city, j.station, last.leg.way.service.id, goalAt(this.city, this.trip, this.legs, j.station))!;
    this.learned.push(`Di ${this.name(j.station)}, tangga ${last.leg.way.service.line.name} dekat gerbong ${car + 1}`);
  }

  private name(id: StationId): string { return this.city.stations.get(id)!.name; }
  canBoard(): boolean { return boardable(this.city, this.trip, this.journey) !== null; }

  finish(today: string): ResultView {
    const { journey: j, trip, city } = this, lost = j.phase === 'lost', won = !lost && j.time < trip.target, p = readProgress();
    const visited = [...new Set([...p.visited, ...j.marks.map((m) => m.station)])];
    saveProgress({ ...p, visited, trips: p.trips + 1, wins: p.wins + (won ? 1 : 0), daily: this.mode === 'harian' ? today : p.daily });
    if (!lost) saveGhost(this.key, this.samples);
    const diff = Math.abs(Math.round((trip.target - j.time) / 60)), friend = this.challenge;
    const versus = friend && !lost ? (j.time < friend.arrive ? ' Temanmu juga kalah.' : ' Tapi temanmu lebih cepat.') : '';
    return {
      trip: tripCard(city, trip, this.mode), won, lost,
      title: lost ? 'Kereta terakhir sudah lewat' : won ? 'Lebih cepat dari HP!' : diff === 0 ? 'Seri tipis' : 'HP masih lebih cepat',
      summary: (lost ? `Dari ${this.name(j.station)}, sudah tidak ada kereta ke ${this.name(trip.to)}. Malam ini menginap di luar.` : `Sampai ${this.name(trip.to)} jam ${formatClock(j.time)}, ${diff === 0 ? 'beda kurang dari semenit' : `${diff} menit ${won ? 'lebih cepat' : 'lebih lambat'}`}.`) + versus,
      arrive: j.time, target: trip.target, best: trip.best.arrive, mine: j.ridden.map((r) => legView(city, r.leg)), bestLegs: trip.best.legs.map((l) => legView(city, l)), losses: lossesOf(city, trip, j),
      shareText: this.shareText(won, lost), challengeCode: lost ? '' : encodeChallenge(city, { mode: trip.mode, seed: trip.seed, marks: j.marks, arrive: j.time }),
      visited: visited.length, totalStations: city.stations.size, learned: this.learned,
      stamps: { total: readProgress().stamps.length, fresh: this.stamps.map((id) => { const s = city.stations.get(id)!; return { name: s.name, kanji: s.kanji }; }) },
    };
  }

  private shareText(won: boolean, lost: boolean): string {
    const { trip, journey: j } = this, strip = j.ridden.map((r) => r.leg.way.service.line.letter).join(' → ');
    const title = this.mode === 'harian' ? `Kereta Terakhir, ${trip.seed % 100}/${Math.floor(trip.seed / 100) % 100}` : 'Kereta Terakhir';
    const end = lost ? 'Ketinggalan kereta terakhir' : `${Math.round((j.time - trip.start) / 60)} menit, ${won ? 'ngalahin' : 'kalah sama'} HP`;
    return `${title}\n${this.name(trip.from)} → ${this.name(trip.to)}\n${strip || 'Belum naik kereta'}\n${end}`;
  }

  /** Rute terbaik dari posisi sekarang, untuk uji otomatis. */
  bestFromHere(): Route | null {
    return findRoute(this.city, { origins: [{ at: { station: this.journey.station, time: this.journey.time, serviceId: null }, legs: [] }], to: this.trip.to, exit: this.trip.exit, pace: BEST_PACE, delay: this.trip.delay });
  }
}

const round = (v: number) => Math.round(v * 10) / 10;
function ghostMarks(samples: readonly GhostSample[]) {
  return samples.filter((s, i) => i === 0 || s[1] !== samples[i - 1]![1]).map((s) => ({ time: s[0], station: s[1] }));
}
