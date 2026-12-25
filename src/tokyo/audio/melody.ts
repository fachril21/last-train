import { type Rng, hash, mulberry32 } from '../core/rng.ts';

export interface Note { readonly at: number; readonly midi: number; readonly length: number; readonly gain: number; readonly voice: 'lonceng' | 'dasar' }
export interface Melody { readonly notes: readonly Note[]; readonly length: number; readonly bright: number }

const SCALE = [0, 2, 4, 7, 9]; // pentatonik mayor: semua kombinasi enak didengar
const CHORDS: Record<string, readonly number[]> = { I: [0, 4, 7], vi: [-3, 0, 4], IV: [5, 9, 12], ii: [2, 5, 9], V: [7, 11, 14], iii: [4, 7, 11] };
const PROGRESSIONS = [['I', 'vi', 'IV', 'V'], ['I', 'IV', 'ii', 'V'], ['IV', 'V', 'iii', 'vi'], ['vi', 'IV', 'I', 'V'], ['I', 'iii', 'IV', 'V'], ['IV', 'I', 'ii', 'V']] as const;
const RHYTHMS: readonly (readonly number[])[] = [[1, 1, 1, 1], [1.5, 0.5, 1, 1], [0.5, 0.5, 1, 2], [1, 0.5, 0.5, 2], [1, 1, 2], [0.5, 0.5, 0.5, 0.5, 1, 1], [1.5, 0.5, 2]]; // ketukan per birama
const BEATS = 4, BARS = 4, TAIL = 1.15;

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

const degree = (d: number): number => SCALE[((d % 5) + 5) % 5]! + 12 * Math.floor(d / 5);
const choose = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;

/** Nada tangga terdekat ke `near` yang juga nada akor, untuk ketukan kuat. */
function chordDegree(chord: readonly number[], near: number): number {
  let best = near, gap = 99;
  for (let d = near - 3; d <= near + 3; d++) {
    const fits = chord.some((c) => (((c - degree(d)) % 12) + 12) % 12 === 0), g = Math.abs(d - near);
    if (fits && g < gap) { best = d; gap = g; }
  }
  return best;
}

/** Melodi pendek asli untuk tiap stasiun, disusun dari hash id: motif, jawaban, motif bergeser, penutup ke nada dasar. */
export function melodyFor(stationId: string): Melody {
  const rng = mulberry32(hash(`melodi:${stationId}`)), root = 67 + Math.floor(rng() * 8), length = 5.3 + rng() * 1.5, beat = (length - TAIL) / (BEATS * BARS - 2);
  const chords = choose(rng, PROGRESSIONS), motif = choose(rng, RHYTHMS), answer = choose(rng, RHYTHMS), notes: Note[] = [];
  let d = Math.floor(rng() * 5), drift = rng() < 0.5 ? 1 : -1;
  for (let bar = 0; bar < BARS - 1; bar++) {
    const chord = CHORDS[chords[bar]!]!;
    let t = bar * BEATS;
    (bar % 2 ? answer : motif).forEach((beats, k) => {
      d = k === 0 ? chordDegree(chord, d) : d + (rng() < 0.72 ? drift : -drift) * (rng() < 0.25 ? 2 : 1);
      if (d > 7) { d = 6; drift = -1; } else if (d < -1) { d = 0; drift = 1; }
      notes.push({ at: t * beat, midi: root + degree(d), length: beats * beat, gain: k === 0 ? 1 : 0.8, voice: 'lonceng' });
      t += beats;
    });
    accompany(notes, chord, bar, root, beat, rng);
  }
  cadence(notes, root, beat, rng);
  return { notes, length, bright: rng() };
}

function accompany(notes: Note[], chord: readonly number[], bar: number, root: number, beat: number, rng: Rng): void {
  const broken = rng() < 0.6;
  chord.forEach((c, k) => notes.push({ at: (bar * BEATS + (broken ? k * 0.5 : 0)) * beat, midi: root - 12 + c - (c > 9 ? 12 : 0), length: 2 * beat, gain: k === 0 ? 0.5 : 0.32, voice: 'dasar' }));
}

/** Birama penutup: arpeggio tonika yang selesai di nada dasar, naik atau turun. */
function cadence(notes: Note[], root: number, beat: number, rng: Rng): void {
  const start = (BARS - 1) * BEATS, line = choose(rng, [[2, 3, 5], [7, 6, 5], [3, 4, 5], [4, 3, 0], [1, 2, 0]] as const);
  line.forEach((d, k) => notes.push({ at: (start + k * 0.5 + (k === 2 ? 0.5 : 0)) * beat, midi: root + degree(d), length: k === 2 ? 2 : beat, gain: k === 2 ? 1 : 0.75, voice: 'lonceng' }));
  [0, 7, 16].forEach((c, k) => notes.push({ at: (start + 1.5 + k * 0.04) * beat, midi: root - 12 + c, length: 2, gain: 0.4, voice: 'dasar' }));
}
