import type { StationId } from '../types.ts';
import type { TitleView, Verdict } from '../ui/model.ts';

export interface Progress { readonly visited: readonly StationId[]; readonly learned: readonly string[]; readonly stamps: readonly StationId[]; readonly trips: number; readonly wins: number; readonly daily: string; readonly dailyVerdict: Verdict | null; readonly pace: 1 | 5 } // daily: tanggal rute harian terakhir, dailyVerdict: hasil percobaan pertamanya
export type GhostSample = readonly [time: number, station: StationId, x: number, z: number];
const PROGRESS = 'kereta-terakhir/tokyo-1', GHOST = 'kereta-terakhir/bayangan-1';
const EMPTY: Progress = { visited: [], learned: [], stamps: [], trips: 0, wins: 0, daily: '', dailyVerdict: null, pace: 1 };
const VERDICTS: readonly Verdict[] = ['tepat', 'mepet', 'telat', 'kehabisan'];

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

export function load(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch (error) { console.warn('Simpanan tidak terbaca, mulai dari kosong.', error); return null; }
}
/** false = penyimpanan penuh atau diblokir. */
export function save(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (error) { console.warn('Simpanan gagal ditulis.', error); return false; }
}

let progress: Progress | null = null; // tetap ada di memori kalau penyimpanan diblokir

export function readProgress(): Progress {
  if (progress) return progress;
  const raw = load(PROGRESS);
  progress = isRecord(raw) ? { visited: strings(raw.visited), learned: strings(raw.learned), stamps: strings(raw.stamps), trips: count(raw.trips), wins: count(raw.wins), daily: typeof raw.daily === 'string' ? raw.daily : '', dailyVerdict: VERDICTS.find((v) => v === raw.dailyVerdict) ?? null, pace: raw.pace === 5 ? 5 : 1 } : EMPTY;
  return progress;
}

export function saveProgress(next: Progress): void { progress = next; save(PROGRESS, next); }
export function dailyResult(today: string): TitleView['daily'] { const p = readProgress(); return p.daily === today ? p.dailyVerdict ?? 'sudah' : null; }

/** Jejak langkah percobaan terakhir untuk satu perjalanan. */
export function readGhost(tripKey: string): readonly GhostSample[] {
  const raw = load(GHOST);
  if (!isRecord(raw) || raw.trip !== tripKey || !Array.isArray(raw.samples)) return [];
  return raw.samples.filter((s): s is GhostSample => Array.isArray(s) && typeof s[0] === 'number' && typeof s[1] === 'string' && typeof s[2] === 'number' && typeof s[3] === 'number');
}
export function saveGhost(tripKey: string, samples: readonly GhostSample[]): void { save(GHOST, { trip: tripKey, samples }); }
