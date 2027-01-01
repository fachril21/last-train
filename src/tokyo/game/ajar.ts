import type { Journey } from '../core/journey.ts';
import type { Trip } from '../core/trips.ts';
import type { PlayView, Step } from '../ui/model.ts';

// Tanpa huruf tombol: M dan E sudah tertulis di tombolnya, dan pemain sentuh tidak punya papan ketik.
const say = (text: string, detail: string): Step => ({ text, detail, color: null, letter: null });
const HALL = say('Cari huruf jalurnya di papan', 'Lupa jalurnya? Buka HP. Bingung? Tanya petugas');
const PLATFORM = say('Cek arah keretanya', 'Harus searah dengan tujuan lu di peta');
const RIDING = say('Perhatikan stasiun berikutnya', 'Kalau itu tujuan lu, pencet tombol turun');
const ARRIVED = say('Sampai!', 'Keluar lewat gerbang mana saja');
const ASTRAY = say('Ini bukan tujuan lu', 'Buka HP dan cari jalan dari sini');

/** Cara bermain, bukan jawaban: tidak pernah menyebut jalur, peron, arah, atau tempat turun. */
export function lessonOf(trip: Trip, j: Journey, where: PlayView['where']): Step {
  if (where === 'kereta') return RIDING;
  if (j.station === trip.to) return ARRIVED;
  if (j.ridden.length > 0) return ASTRAY;
  return where === 'peron' ? PLATFORM : HALL;
}
