import { type Engine, burst, tone } from './engine.ts';
import { melodyFor, midiToHz } from './melody.ts';

/** Lonceng/marimba lembut: nada dasar panjang, dua parsial cepat hilang. bright 0 marimba .. 1 lonceng. */
export function bell(e: Engine, at: number, hz: number, gain: number, length: number, bright: number): void {
  tone(e, { at, hz, length, gain, wet: 0.35, attack: 0.004 });
  tone(e, { at, hz: hz * 2, length: length * 0.6, gain: gain * 0.16 * (0.4 + bright) });
  tone(e, { at, hz: hz * (bright > 0.5 ? 2.76 : 3.98), length: 0.09 + bright * 0.2, gain: gain * 0.17 });
}

export function departureMelody(e: Engine, at: number, stationId: string): void {
  const m = melodyFor(stationId);
  for (const n of m.notes) {
    if (n.voice === 'lonceng') bell(e, at + n.at, midiToHz(n.midi), 0.17 * n.gain, Math.max(0.55, n.length * 1.6), m.bright);
    else tone(e, { at: at + n.at, hz: midiToHz(n.midi), length: Math.max(0.8, n.length), gain: 0.085 * n.gain, type: 'triangle', attack: 0.02, wet: 0.3 });
  }
}

export function trainArriving(e: Engine, at: number): void {
  const { ctx } = e, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), wet = ctx.createGain();
  src.buffer = e.brown; src.loop = true;
  f.type = 'lowpass'; f.frequency.setValueAtTime(90, at); f.frequency.exponentialRampToValueAtTime(620, at + 3); f.frequency.exponentialRampToValueAtTime(130, at + 6.2);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.75, at + 2.8); g.gain.linearRampToValueAtTime(0.42, at + 4.4); g.gain.exponentialRampToValueAtTime(0.0001, at + 6.6);
  wet.gain.value = 0.25;
  src.connect(f).connect(g).connect(e.sfx); g.connect(wet).connect(e.reverb);
  src.start(at); src.stop(at + 6.8);
  burst(e, { at: at + 1.4, length: 3.2, gain: 0.1, hz: 420, to: 240, filter: 'bandpass', q: 0.6, attack: 1.4 }); // angin yang didorong kereta
  for (let i = 0; i < 9; i++) for (const d of [0, 0.075]) burst(e, { at: at + 0.9 + 3.4 * (1 - (1 - i / 9) ** 0.75) + d, length: 0.12, gain: 0.16, hz: 190, brown: true, q: 1.5 });
  // Rem: tiga pita sempit yang turun pelan, sengaja pelan supaya tidak menusuk.
  for (const [hz, gain] of [[1480, 0.1], [2130, 0.07], [2890, 0.035]] as const) burst(e, { at: at + 3.7, length: 2.3, gain, hz, to: hz * 0.8, filter: 'bandpass', q: 38, attack: 0.7, wet: 0.5 });
  burst(e, { at: at + 6, length: 0.7, gain: 0.05, hz: 3200, to: 1100, filter: 'bandpass', q: 0.6, attack: 0.03 });
}

export function doorChime(e: Engine, at: number): void {
  [83, 79, 76, 83, 79, 76].forEach((midi, i) => bell(e, at + i * 0.21 + (i > 2 ? 0.22 : 0), midiToHz(midi), 0.11, 0.5, 0.2));
  burst(e, { at: at + 1.6, length: 0.75, gain: 0.05, hz: 1500, to: 600, filter: 'bandpass', q: 0.8, attack: 0.08 });
  burst(e, { at: at + 2.35, length: 0.13, gain: 0.32, hz: 240, brown: true });
}

export function footstep(e: Engine, at: number, running: boolean): void {
  const v = 0.85 + e.rng() * 0.3, loud = running ? 1.45 : 1;
  burst(e, { at, length: 0.07, gain: 0.4 * loud * v, hz: 340 * v, brown: true, q: 1.2 });
  burst(e, { at: at + 0.004, length: 0.035, gain: 0.05 * loud * v, hz: 1500 * v, filter: 'bandpass', q: 0.8, wet: 0.35 });
  if (e.rng() < 0.5) burst(e, { at: at + 0.045, length: 0.05, gain: 0.018 * loud, hz: 2300 * v, filter: 'bandpass', q: 1 });
}

export function ticketGate(e: Engine, at: number): void {
  tone(e, { at, hz: 1568, length: 0.13, gain: 0.12, type: 'triangle', wet: 0.2 });
  tone(e, { at: at + 0.09, hz: 2093, length: 0.2, gain: 0.09, wet: 0.2 });
  burst(e, { at: at + 0.16, length: 0.1, gain: 0.25, hz: 420, brown: true }); // palang terbuka
}

export function notify(e: Engine, at: number): void {
  bell(e, at, midiToHz(76), 0.14, 0.5, 0.7);
  bell(e, at + 0.13, midiToHz(83), 0.13, 0.8, 0.7);
}

export function success(e: Engine, at: number): void {
  [67, 71, 74, 79, 83].forEach((m, i) => bell(e, at + i * 0.11, midiToHz(m), 0.15, 0.9, 0.5));
  [55, 62, 71, 79].forEach((m) => tone(e, { at: at + 0.56, hz: midiToHz(m), length: 2.2, gain: 0.07, type: 'triangle', attack: 0.05, wet: 0.5 }));
}

export function fail(e: Engine, at: number): void {
  [71, 67, 64, 59].forEach((m, i) => tone(e, { at: at + i * 0.24, hz: midiToHz(m), length: 0.8 + i * 0.25, gain: 0.14, type: 'triangle', attack: 0.02, wet: 0.5 }));
  [52, 55, 59].forEach((m) => tone(e, { at: at + 0.8, hz: midiToHz(m), length: 2, gain: 0.06, attack: 0.1, wet: 0.5 }));
}

/** Cap menekan kertas: hentakan kayu, lalu kertasnya. */
export function stamp(e: Engine, at: number): void {
  burst(e, { at, length: 0.16, gain: 0.5, hz: 420, to: 90, brown: true, wet: 0.15 });
  burst(e, { at: at + 0.012, length: 0.05, gain: 0.07, hz: 2400, filter: 'bandpass', q: 0.8 });
}
