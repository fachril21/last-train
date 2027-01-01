import { load, save } from './storage.ts';

export type Quality = 'otomatis' | 'tajam' | 'ringan';
export interface Settings { readonly utama: number; readonly suasana: number; readonly efek: number; readonly pengumuman: number; readonly kualitas: Quality; readonly kurangiGerak: boolean } // suara 0..100
export const DEFAULTS: Settings = { utama: 80, suasana: 70, efek: 80, pengumuman: 80, kualitas: 'otomatis', kurangiGerak: false };
const KEY = 'kereta-terakhir/setelan-1', STEP = 10, QUALITIES: readonly Quality[] = ['otomatis', 'tajam', 'ringan'];

/** Isi yang rusak diganti nilai bawaan satu per satu, supaya setelan lain tidak ikut hilang. */
export function parseSettings(raw: unknown): Settings {
  const from = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const volume = (name: 'utama' | 'suasana' | 'efek' | 'pengumuman') => { const v = from[name]; return typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v / STEP) * STEP)) : DEFAULTS[name]; };
  return {
    utama: volume('utama'), suasana: volume('suasana'), efek: volume('efek'), pengumuman: volume('pengumuman'),
    kualitas: QUALITIES.find((q) => q === from.kualitas) ?? DEFAULTS.kualitas,
    kurangiGerak: typeof from.kurangiGerak === 'boolean' ? from.kurangiGerak : DEFAULTS.kurangiGerak,
  };
}

const device = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null, listeners = new Set<(s: Settings) => void>();
let settings: Settings | null = null, loudness = DEFAULTS.utama; // loudness: suara utama sebelum dibisukan
const tell = () => listeners.forEach((cb) => cb(readSettings()));
device?.addEventListener('change', tell);

export function readSettings(): Settings {
  if (!settings) { settings = parseSettings(load(KEY)); if (settings.utama) loudness = settings.utama; }
  return settings;
}
/** Langsung berlaku. false = browser menolak menyimpan, jadi hanya berlaku sampai halaman ditutup. */
export function saveSettings(change: Partial<Settings>): boolean {
  settings = { ...readSettings(), ...change };
  if (settings.utama) loudness = settings.utama;
  const kept = save(KEY, settings);
  tell();
  return kept;
}
/** Dipanggil sekali sekarang juga, lalu tiap kali setelan berubah. */
export function onSettings(cb: (s: Settings) => void): void { listeners.add(cb); cb(readSettings()); }

export const toggleMute = (): void => { saveSettings({ utama: readSettings().utama ? 0 : loudness }); };
/** Perangkat yang meminta gerak dikurangi selalu dituruti. */
export const deviceCalm = (): boolean => device?.matches === true;
export const reducedMotion = (): boolean => deviceCalm() || readSettings().kurangiGerak;
