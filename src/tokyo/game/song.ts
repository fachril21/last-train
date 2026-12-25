import { type Note, melodyFor } from '../audio/melody.ts';
import type { StationId } from '../types.ts';

/** Minigame menunggu: pemain memainkan melodi khas stasiun, satu ketukan per bulatan. Semua waktu dalam detik nyata. */
export const PERFECT = 0.09, GOOD = 0.2, LEAD = 1.4;
const TEMPO = 1.3, MIN_GAP = 0.42, REST = 1.1, STAMP_RATIO = 0.6;
export const CHEER = { pas: 0.05, oke: 0.035 } as const; // semangat per ketukan

export type Verdict = 'pas' | 'oke' | 'lewat';
export interface Tone { readonly midi: number; readonly delay: number; readonly length: number; readonly gain: number }
/** Satu ketukan, bersama nada cepat yang ikut berbunyi sesudahnya supaya melodinya tetap utuh. */
export interface Beat { readonly at: number; readonly tones: readonly Tone[] }
export interface Song { readonly station: StationId; readonly beats: readonly Beat[]; readonly length: number; readonly bright: number; readonly time: number; readonly round: number; readonly verdicts: readonly (Verdict | null)[]; readonly combo: number }

const toBeats = (notes: readonly Note[]): Beat[] => {
  const beats: { at: number; tones: Tone[] }[] = [];
  for (const n of notes.filter((x) => x.voice === 'lonceng').sort((a, b) => a.at - b.at)) {
    const at = n.at * TEMPO, last = beats.at(-1), tone = (delay: number): Tone => ({ midi: n.midi, delay, length: n.length * TEMPO, gain: n.gain });
    if (last && at - last.at < MIN_GAP) last.tones.push(tone(at - last.at));
    else beats.push({ at, tones: [tone(0)] });
  }
  return beats;
};

export function createSong(station: StationId): Song {
  const { notes, bright } = melodyFor(station), beats = toBeats(notes);
  return { station, beats, bright, length: beats.at(-1)!.at + REST, time: -LEAD, round: 0, verdicts: beats.map(() => null), combo: 0 };
}

const judge = (s: Song, i: number, v: Verdict): Song => ({ ...s, verdicts: s.verdicts.map((x, k) => (k === i ? v : x)), combo: v === 'lewat' ? 0 : s.combo + 1 });

/** Majukan waktu. `stamped` = putaran baru saja selesai dan cukup rapi. */
export function tickSong(song: Song, dt: number): { song: Song; stamped: boolean } {
  let s: Song = { ...song, time: song.time + dt };
  s.beats.forEach((b, i) => { if (s.verdicts[i] === null && s.time > b.at + GOOD) s = judge(s, i, 'lewat'); });
  if (s.time < s.length) return { song: s, stamped: false };
  const hits = s.verdicts.filter((v) => v === 'pas' || v === 'oke').length;
  return { song: { ...s, time: s.time - s.length, round: s.round + 1, verdicts: s.beats.map(() => null) }, stamped: hits / s.beats.length >= STAMP_RATIO };
}

/** Ketukan pemain. Mengetuk di saat kosong tidak dihukum. */
export function tapSong(s: Song): { song: Song; verdict: 'pas' | 'oke'; beat: Beat } | null {
  const near = s.beats.map((b, i) => ({ i, off: Math.abs(b.at - s.time) })).filter(({ i, off }) => s.verdicts[i] === null && off <= GOOD).sort((a, b) => a.off - b.off)[0];
  if (!near) return null;
  const verdict = near.off <= PERFECT ? 'pas' : 'oke';
  return { song: judge(s, near.i, verdict), verdict, beat: s.beats[near.i]! };
}
