import { type Point, SPAWN, STAFF, distance, doors, findPath, nearest, platformAt, slide } from './layout.ts';
import { type Call, type Service, type StationId, type Train, buildTimetable, callAt, planRoute, upcoming } from './network.ts';
import { SCALE_FAST, SCALE_NORMAL } from './time.ts';

export const WALK_SPEED = 3.4; // meter per detik nyata
export const RUN_SPEED = 6;
export const STAMINA_SECONDS = 6;
export const STAMINA_RECOVERY_SECONDS = 10;
export const ASK_SECONDS = 120; // detik game yang habis untuk bertanya
export const ASK_RANGE = 2.2;
export const DOOR_RANGE = 1.3;
export const APPROACH_SECONDS = 20; // detik game kereta terlihat sebelum dan sesudah berhenti

export interface NightSpec {
  readonly start: StationId;
  readonly home: StationId;
  readonly startTime: number;
  readonly line: readonly StationId[];
  readonly services: readonly Service[];
}
export interface Night extends NightSpec { readonly trains: readonly Train[] }

export type LostReason = 'terlewat' | 'salah-arah';
export interface Stats { readonly wrongTrains: number; readonly asks: number; readonly runSeconds: number; readonly moveSeconds: number; readonly realSeconds: number }
export interface Advice { readonly train: Train; readonly dep: number }

export interface NightState {
  readonly phase: 'station' | 'riding' | 'won' | 'lost';
  readonly time: number;
  readonly station: StationId;
  readonly pos: Point;
  readonly path: readonly Point[];
  readonly stamina: number; // 0..1
  readonly exhausted: boolean;
  readonly running: boolean;
  readonly sitting: boolean;
  readonly askUntil: number | null;
  readonly advice: Advice | null;
  readonly trainId: string | null;
  readonly lostReason: LostReason | null;
  readonly stats: Stats;
}

export interface Input {
  readonly move: Point; // arah di sumbu dunia, panjang maksimal 1
  readonly run: boolean;
  readonly target?: Point;
  readonly action?: 'board' | 'alight' | 'sit' | 'ask';
}
export const IDLE: Input = { move: { x: 0, z: 0 }, run: false };

export function createNight(spec: NightSpec): Night { return { ...spec, trains: buildTimetable(spec.services) }; }

export function initialState(night: Night): NightState {
  return {
    phase: 'station', time: night.startTime, station: night.start, pos: SPAWN, path: [], stamina: 1, exhausted: false, running: false,
    sitting: false, askUntil: null, advice: null, trainId: null, lostReason: null,
    stats: { wrongTrains: 0, asks: 0, runSeconds: 0, moveSeconds: 0, realSeconds: 0 },
  };
}

export function currentTrain(night: Night, state: NightState): Train | undefined {
  return night.trains.find((t) => t.id === state.trainId);
}

/** Pemberhentian yang pintunya sedang terbuka untuk kereta yang dinaiki. */
export function openCall(train: Train, time: number): Call | undefined {
  return train.calls.find((c) => time >= c.arr && time < c.dep);
}

export function boardable(night: Night, state: NightState): Train | undefined {
  if (state.phase !== 'station' || state.askUntil !== null) return undefined;
  const platform = platformAt(state.pos);
  if (!platform || distance(state.pos, nearest(state.pos, doors(platform))) > DOOR_RANGE) return undefined;
  return upcoming(night.trains, state.station, state.time).find(({ train, call }) => train.platform === platform && call.arr <= state.time)?.train;
}

export function canAsk(state: NightState): boolean {
  return state.phase === 'station' && state.askUntil === null && distance(state.pos, STAFF) <= ASK_RANGE;
}

export function timeScale(night: Night, state: NightState): number {
  if (state.phase === 'riding') {
    const train = currentTrain(night, state);
    return train && openCall(train, state.time) ? SCALE_NORMAL : SCALE_FAST;
  }
  return state.sitting || state.askUntil !== null ? SCALE_FAST : SCALE_NORMAL;
}

/** Jam paling telat kereta dari stasiun ini yang masih sampai rumah. */
export function lastChance(night: Night, station: StationId, time: number): number | null {
  const useful = upcoming(night.trains, station, time).filter(({ train, call }) =>
    train.calls.some((c) => c.arr > call.dep && (c.station === night.home || planRoute(night.trains, c.station, night.home, c.arr) !== null)));
  return useful.at(-1)?.call.dep ?? null;
}

export function step(night: Night, state: NightState, input: Input, dt: number): NightState {
  if (state.phase === 'won' || state.phase === 'lost') return state;
  const time = state.time + dt * timeScale(night, state);
  const next = { ...state, time, stats: { ...state.stats, realSeconds: state.stats.realSeconds + dt } };
  return state.phase === 'riding' ? ride(night, next, input) : atStation(night, next, input, dt);
}

function ride(night: Night, state: NightState, input: Input): NightState {
  const train = currentTrain(night, state);
  if (!train) throw new Error(`Kereta tidak ditemukan: ${state.trainId}`);
  const reached = train.calls.filter((c) => c.arr <= state.time).at(-1);
  if (!reached || reached.station === state.station) return state;
  if (reached.station === night.home) return { ...state, phase: 'won', station: night.home, trainId: null };
  const doorsOpen = state.time < reached.dep;
  const terminus = reached.station === train.destination;
  if (terminus || (doorsOpen && input.action === 'alight')) return alight(state, train, reached.station);
  return state;
}

function alight(state: NightState, train: Train, station: StationId): NightState {
  const door = doors(train.platform)[1]!;
  return { ...state, phase: 'station', station, trainId: null, path: [], advice: null, pos: { x: door.x + (train.platform === 1 ? -1 : 1), z: door.z } };
}

function atStation(night: Night, state: NightState, input: Input, dt: number): NightState {
  if (planRoute(night.trains, state.station, night.home, state.time) === null) {
    return { ...state, phase: 'lost', lostReason: state.station === night.start ? 'terlewat' : 'salah-arah' };
  }
  if (state.askUntil !== null) return state.time < state.askUntil ? state : finishAsking(night, state);
  const train = input.action === 'board' ? boardable(night, state) : undefined;
  if (train) return board(night, state, train);
  if (input.action === 'ask' && canAsk(state)) {
    return { ...state, askUntil: state.time + ASK_SECONDS, sitting: false, path: [], running: false, stats: { ...state.stats, asks: state.stats.asks + 1 } };
  }
  return walk(sit(night, state, input), input, dt);
}

function board(night: Night, state: NightState, train: Train): NightState {
  const calls = train.calls;
  const here = calls.findIndex((c) => c.station === state.station);
  const goesHome = calls.slice(here + 1).some((c) => c.station === night.home);
  return {
    ...state, phase: 'riding', trainId: train.id, path: [], sitting: false, running: false, advice: null,
    stats: { ...state.stats, wrongTrains: state.stats.wrongTrains + (goesHome ? 0 : 1) },
  };
}

function finishAsking(night: Night, state: NightState): NightState {
  const leg = planRoute(night.trains, state.station, night.home, state.time)?.[0];
  return { ...state, askUntil: null, advice: leg ? { train: leg.train, dep: leg.dep } : null };
}

/** Kereta yang masuk atau berhenti. Di peron, hanya kereta peron itu yang dianggap urusan pemain. */
export function trainsToNotice(night: Night, state: NightState): readonly Train[] {
  const platform = platformAt(state.pos);
  return night.trains.filter((t) => {
    const call = callAt(t, state.station);
    return call && t.destination !== state.station && (!platform || t.platform === platform) && state.time >= call.arr - APPROACH_SECONDS && state.time < call.dep;
  });
}

/** Duduk mempercepat waktu, dan berhenti sendiri begitu ada kereta masuk. */
function sit(night: Night, state: NightState, input: Input): NightState {
  const trainNear = trainsToNotice(night, state).length > 0;
  const wantsMove = input.move.x !== 0 || input.move.z !== 0 || input.target !== undefined;
  const sitting = (input.action === 'sit' ? !state.sitting : state.sitting) && !trainNear && !wantsMove;
  return sitting === state.sitting ? state : { ...state, sitting, path: sitting ? [] : state.path };
}

function walk(state: NightState, input: Input, dt: number): NightState {
  const manual = Math.hypot(input.move.x, input.move.z) > 0.01;
  const path = manual ? [] : input.target ? findPath(state.pos, input.target) : state.path;
  const moving = manual || path.length > 0;
  const running = input.run && moving && !state.exhausted;
  const stamina = running ? Math.max(0, state.stamina - dt / STAMINA_SECONDS) : Math.min(1, state.stamina + dt / STAMINA_RECOVERY_SECONDS);
  const exhausted = stamina === 0 || (state.exhausted && stamina < 0.3);
  const reach = (running ? RUN_SPEED : WALK_SPEED) * dt;
  const moved = manual ? { pos: slide(state.pos, input.move.x * reach, input.move.z * reach), path } : follow(state.pos, path, reach);
  return {
    ...state, ...moved, stamina, exhausted, running,
    stats: { ...state.stats, runSeconds: state.stats.runSeconds + (running ? dt : 0), moveSeconds: state.stats.moveSeconds + (moving ? dt : 0) },
  };
}

function follow(pos: Point, path: readonly Point[], reach: number): { pos: Point; path: readonly Point[] } {
  const goal = path[0];
  if (!goal) return { pos, path };
  const d = distance(pos, goal);
  if (d <= reach) return follow(goal, path.slice(1), reach - d);
  return { pos: { x: pos.x + ((goal.x - pos.x) / d) * reach, z: pos.z + ((goal.z - pos.z) / d) * reach }, path };
}
