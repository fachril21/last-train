export type StationId = string;
export type PlatformId = 1 | 2;

export interface Call { readonly station: StationId; readonly arr: number; readonly dep: number }
export interface Train {
  readonly id: string;
  readonly platform: PlatformId;
  readonly destination: StationId;
  readonly calls: readonly Call[];
}
export interface Service {
  readonly platform: PlatformId;
  readonly stops: readonly StationId[];
  /** Jam berangkat dari stasiun pertama. */
  readonly departures: readonly number[];
}

export const HOP_SECONDS = 135;
/** Pintu terbuka 45 detik game = 9 detik nyata. Hop + dwell = 3 menit, jadi jam berangkat selalu bulat. */
export const DWELL_SECONDS = 45;

export function buildTimetable(services: readonly Service[]): Train[] {
  return services.flatMap((service) => {
    const destination = service.stops.at(-1);
    if (!destination || service.stops.length < 2) throw new Error('Layanan kereta butuh minimal dua stasiun');
    return service.departures.map((first) => ({
      id: `${destination}@${first}`,
      platform: service.platform,
      destination,
      calls: service.stops.map((station, i) => {
        const dep = first + i * (HOP_SECONDS + DWELL_SECONDS);
        return { station, arr: dep - DWELL_SECONDS, dep };
      }),
    }));
  });
}

export function callAt(train: Train, station: StationId): Call | undefined {
  return train.calls.find((call) => call.station === station);
}

/** Kereta yang masih bisa dinaiki. Kereta yang berakhir di stasiun ini tidak dihitung. */
export function upcoming(trains: readonly Train[], station: StationId, time: number): { train: Train; call: Call }[] {
  return trains
    .flatMap((train) => {
      const call = callAt(train, station);
      return call && call.dep > time && train.destination !== station ? [{ train, call }] : [];
    })
    .sort((a, b) => a.call.dep - b.call.dep);
}

export interface Leg { readonly train: Train; readonly from: StationId; readonly to: StationId; readonly dep: number; readonly arr: number }

/** Rute dengan jam tiba paling awal, atau null kalau rumah sudah tidak terjangkau. */
export function planRoute(trains: readonly Train[], from: StationId, home: StationId, time: number): Leg[] | null {
  const best = new Map<StationId, { time: number; legs: Leg[] }>([[from, { time, legs: [] }]]);
  const done = new Set<StationId>();
  for (;;) {
    const next = [...best].filter(([id]) => !done.has(id)).sort((a, b) => a[1].time - b[1].time)[0];
    if (!next) return null;
    const [station, reached] = next;
    if (station === home) return reached.legs;
    done.add(station);
    for (const { train, call } of upcoming(trains, station, reached.time)) {
      for (const stop of train.calls.slice(train.calls.indexOf(call) + 1)) {
        const known = best.get(stop.station);
        if (known && known.time <= stop.arr) continue;
        best.set(stop.station, { time: stop.arr, legs: [...reached.legs, { train, from: station, to: stop.station, dep: call.dep, arr: stop.arr }] });
      }
    }
  }
}
