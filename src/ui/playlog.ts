import type { NightState } from '../core/night.ts';
import { formatClock } from '../core/time.ts';

/** Catatan uji main G1. Hanya tersimpan di browser penguji; dikirim manual lewat tombol salin. */
const KEY = 'kereta-terakhir/uji-m1';
interface Attempt { readonly hasil: string; readonly jam: string; readonly detik: number; readonly salahNaik: number; readonly tanya: number; readonly porsiLari: number }
interface Log { readonly mulai: number; readonly percobaan: readonly Attempt[] }
const EMPTY: Log = { mulai: 0, percobaan: [] };

/** Salinan di memori, supaya data uji tetap ada kalau penyimpanan browser diblokir. */
let current: Log | null = null;

function read(): Log {
  current ??= load();
  return current;
}

function load(): Log {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (data && typeof data === 'object' && 'mulai' in data && 'percobaan' in data && typeof data.mulai === 'number' && Array.isArray(data.percobaan)) return data as Log;
  } catch (error) {
    console.warn('Catatan uji tidak terbaca, mulai dari kosong.', error);
  }
  return EMPTY;
}

function write(log: Log): void {
  current = log;
  try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (error) { console.warn('Catatan uji tidak tersimpan.', error); }
}

export function logStart(): void { const log = read(); write({ ...log, mulai: log.mulai + 1 }); }

export function logEnd(state: NightState): void {
  const { stats } = state;
  const attempt: Attempt = {
    hasil: state.lostReason ?? 'sampai', jam: formatClock(state.time), detik: Math.round(stats.realSeconds), salahNaik: stats.wrongTrains, tanya: stats.asks,
    porsiLari: Number((stats.moveSeconds ? stats.runSeconds / stats.moveSeconds : 0).toFixed(2)),
  };
  const log = read();
  write({ ...log, percobaan: [...log.percobaan, attempt] });
}

export function exportLog(): string { return JSON.stringify(read(), null, 2); }
