import type { ExitSide, Station, StationId } from '../types.ts';
import { type City, type Delay, LAST_TRAIN, kmBetween } from './city.ts';
import { type Rng, hash, mulberry32 } from './rng.ts';
import { type Closure, closePlan, stillOpen, withClosure } from './tutup.ts';
import { BEST_PACE, PHONE_PACE, type Route, findRoute, phoneRoutes } from './router.ts';

export type TripMode = 'perjalanan' | 'harian' | 'terakhir';
export interface Trip {
  readonly mode: TripMode; readonly seed: number; readonly from: StationId; readonly to: StationId; readonly exit: ExitSide; readonly start: number;
  readonly delay: Delay | null; readonly closure: Closure | null; readonly target: number; // perkiraan HP saat berangkat
  readonly best: Route; // rute terbaik yang sebenarnya, termasuk gangguan
  readonly deadline: number | null; // mode terakhir: jam paling telat BERANGKAT menurut HP, bukan batas tiba
}

const MAX_PHONE_LEGS = 3; // lebih dari dua transit terasa seperti kerjaan, bukan permainan
const TRIES = 160, NEAR = 5 * 60, MIN_KM = 4, MAX_KM = 15, MIN_GAIN = 90;
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;

function pickStation(rng: Rng, stations: readonly Station[]): Station {
  for (;;) { const s = pick(rng, stations); if (rng() < 0.15 + s.crowd) return s; }
}

const query = (from: StationId, to: StationId, exit: ExitSide, time: number, delay: Delay | null = null) =>
  ({ origins: [{ at: { station: from, time, serviceId: null }, legs: [] }], to, exit, delay });

/** Gangguan jatuh di jalur yang disarankan HP, sesudah pemain berangkat, dan hanya kalau masih ada cara menang. */
function makeDelay(city: City, rng: Rng, q: ReturnType<typeof query>, start: number, phone: Route): { delay: Delay; best: Route } | null {
  const leg = pick(rng, phone.legs);
  const from = Math.round(start + (leg.dep - start) * (0.3 + rng() * 0.6)), seconds = 60 * (7 + Math.floor(rng() * 7));
  const delay: Delay = { lineId: leg.way.service.line.id, from, seconds };
  const best = findRoute(city, { ...q, pace: BEST_PACE, crowdAware: true, delay });
  return best && phone.arrive - best.arrive >= MIN_GAIN ? { delay, best } : null;
}

/** [porsi, dari jam, sampai jam]: pagi sibuk, siang, sore sibuk, malam. */
const HOURS = [[0.3, 7, 9.3], [0.25, 10, 16], [0.3, 17, 19.8], [0.15, 20, 22]] as const;
function startHour(rng: Rng): number {
  let left = rng();
  const [, from, to] = HOURS.find(([share]) => (left -= share) < 0) ?? HOURS[1];
  return from + rng() * (to - from);
}

const CLOSED_SHARE = 0.4;
/** Tutup satu tangga di stasiun transit yang disarankan HP, hanya kalau ada jalan lain dan perjalanannya tetap bisa dimenangkan. */
function makeClosure(city: City, rng: Rng, q: ReturnType<typeof query>, phone: Route): { closure: Closure; best: Route } | null {
  const spots = phone.legs.flatMap((l, i) => [...(i ? [{ station: l.from, serviceId: l.way.service.id }] : []), { station: l.to, serviceId: l.way.service.id }])
    .flatMap((s) => (['dekat', 'jauh'] as const).map((end) => ({ ...s, end }))).filter((c) => city.plan(c.station).platforms.find((p) => p.service.id === c.serviceId)!.far !== null && stillOpen(closePlan(city.plan(c.station), c)));
  if (!spots.length) return null;
  const closure = pick(rng, spots), best = findRoute(withClosure(city, closure), { ...q, pace: BEST_PACE, crowdAware: true });
  return best && phone.arrive - best.arrive >= MIN_GAIN ? { closure, best } : null;
}

/** Perjalanan yang layak: butuh transit, punya minimal dua rute yang bersaing, dan HP bisa dikalahkan. */
export function createTrip(city: City, mode: TripMode, seed: number): Trip {
  const rng = mulberry32(seed ^ hash(mode)), stations = [...city.stations.values()];
  let fallback: Trip | null = null;
  for (let i = 0; i < TRIES; i++) {
    const a = pickStation(rng, stations), b = pickStation(rng, stations), km = kmBetween(a, b);
    const exit: ExitSide = rng() < 0.5 ? 'barat' : 'timur';
    const daytime = startHour(rng) * 3600;
    if (km < MIN_KM || km > MAX_KM) continue;
    const start = mode === 'terakhir' ? lastStart(city, a.id, b.id, exit) : Math.round(daytime / 60) * 60;
    if (start === null) continue;
    const q = query(a.id, b.id, exit, start), phone = findRoute(city, { ...q, pace: PHONE_PACE });
    if (!phone || phone.legs.length < 2 || phone.legs.length > MAX_PHONE_LEGS) continue;
    const clean = findRoute(city, { ...q, pace: BEST_PACE, crowdAware: true });
    if (!clean || clean.legs.length > MAX_PHONE_LEGS + 1 || phone.arrive - clean.arrive < MIN_GAIN) continue;
    const routes = phoneRoutes(city, q, phone); // paling mahal, jadi belakangan
    const event = mode !== 'terakhir' && rng() < 0.8 ? makeDelay(city, rng, q, start, phone) : null;
    const works = !event && rng() < CLOSED_SHARE ? makeClosure(city, rng, q, phone) : null; // satu kejutan per perjalanan
    const trip: Trip = { mode, seed, from: a.id, to: b.id, exit, start, delay: event?.delay ?? null, closure: works?.closure ?? null, target: phone.arrive, best: event?.best ?? works?.best ?? clean, deadline: mode === 'terakhir' ? start + LAST_SLACK : null };
    if (mode === 'terakhir' || (routes[1] && routes[1].arrive - phone.arrive <= NEAR)) return trip;
    fallback ??= trip;
  }
  if (!fallback) throw new Error('Tidak ada perjalanan yang layak di kota ini');
  return fallback;
}

const LAST_SLACK = 10 * 60, LAST_STEP = 5 * 60;

/** Mulai 10 menit sebelum jam paling telat yang masih sampai menurut HP. */
function lastStart(city: City, from: StationId, to: StationId, exit: ExitSide): number | null {
  for (let t = LAST_TRAIN + 30 * 60; t > LAST_TRAIN - 3 * 3600; t -= LAST_STEP) {
    if (findRoute(city, { ...query(from, to, exit, t), pace: PHONE_PACE })) return t - LAST_SLACK;
  }
  return null;
}

/** Nomor unik per tanggal, supaya Rute Harian sama untuk semua orang. */
export function dailySeed(date: Date): number { return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate(); }
