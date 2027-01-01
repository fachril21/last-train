import type { Scene } from './ambience.ts';
import { level } from './engine.ts';

/** Rekaman stasiun asli. Asal dan izinnya di dev/suara/README.md. */
export const RECORDINGS = ['aula', 'peron', 'ramai'] as const;
export type Recording = (typeof RECORDINGS)[number];

const FOLDER = `${import.meta.env.BASE_URL}suara/suasana/`, DECODE_RATE = 32000; // mp3-nya berhenti di sekitar 16 kHz; laju ini menghemat sepertiga memori
const SILENT = 0.002, EDGE = 0.15; // batas sampel hening, dan detik tepi yang diperiksa
const RUSH = 0.7; // bagian daya untuk lapisan ramai saat paling penuh

const isTrain = (place: Scene['place']): boolean => place === 'kereta' || place === 'terowongan';

export const murmurLevel = (place: Scene['place'], crowd: number): number => place === 'aula' ? 0.04 + crowd * 0.17 : place === 'peron' ? 0.03 + crowd * 0.16 : isTrain(place) ? crowd * 0.05 : 0;

/** Suara orang per lapisan. Rekaman membagi daya gumam, jadi jumlahnya tetap sekeras gumam. Setelah level(), tiap rekaman terukur kurang dari 0,6 dB dari gumam (bobot K). */
export function crowdLevels(place: Scene['place'], crowd: number, recorded: boolean): Record<Recording | 'murmur', number> {
  const total = murmurLevel(place, crowd), base = total * Math.sqrt(1 - RUSH * crowd), rush = total * Math.sqrt(RUSH * crowd);
  if (!recorded) return { murmur: total, aula: 0, peron: 0, ramai: 0 };
  return { murmur: 0, aula: place === 'aula' ? base : 0, peron: place === 'peron' ? base : 0, ramai: isTrain(place) ? total : rush };
}

/** mp3 bisa menambah hening di kedua ujung; putar di antara sampel pertama dan terakhir yang berbunyi. */
export function loopBounds(buffer: AudioBuffer): [start: number, end: number] {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)), edge = Math.floor(buffer.sampleRate * EDGE);
  const silent = (i: number) => channels.every((d) => Math.abs(d[i] ?? 0) < SILENT);
  let a = 0, b = buffer.length;
  while (a < edge && silent(a)) a++;
  while (buffer.length - b < edge && silent(b - 1)) b--;
  return [a / buffer.sampleRate, b / buffer.sampleRate];
}

export interface Loop { readonly buffer: AudioBuffer; readonly bounds: [start: number, end: number] }

/** Semua atau tidak sama sekali: satu berkas gagal = ditolak, dan gumam buatan tetap dipakai. */
export async function loadRecordings(): Promise<Record<Recording, Loop>> {
  const decoder = new OfflineAudioContext(2, 1, DECODE_RATE);
  const loops = await Promise.all(RECORDINGS.map(async (id) => {
    const r = await fetch(`${FOLDER}${id}.mp3`);
    if (!r.ok) throw new Error(`suasana ${id}: ${r.status}`);
    const buffer = await decoder.decodeAudioData(await r.arrayBuffer()), bounds = loopBounds(buffer);
    return [id, { buffer: level(buffer), bounds }] as const;
  }));
  return Object.fromEntries(loops) as Record<Recording, Loop>;
}
