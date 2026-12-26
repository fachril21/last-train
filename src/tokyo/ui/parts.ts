import type { Kind, Line, LinePattern } from '../types.ts';
import type { LegView } from './model.ts';
import { clock, h, minutesBetween } from './dom.ts';

const INK = '#101a38', INK_LUMINANCE = 0.0105;

/** Teks gelap atau terang di atas warna jalur, dipilih dari kontras WCAG. */
export function inkOn(color: string): string {
  const n = Number.parseInt(color.slice(1), 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (lum + 0.05) > (lum + 0.05) / (INK_LUMINANCE + 0.05) ? '#ffffff' : INK;
}

export function badge(letter: string, color: string): HTMLElement {
  return h('span', { class: 'kt-badge', '--line': color, '--on-line': inkOn(color) }, letter);
}

export const kindLabel = (kind: Kind): string => (kind === 'cepat' ? 'Cepat' : 'Lokal');

export type PatternOf = (lineId: string) => LinePattern;
export function patternLookup(lines: readonly Line[]): PatternOf {
  const map = new Map(lines.map((l) => [l.id, l.pattern]));
  return (id) => map.get(id) ?? 'polos';
}

/** Strip rute: tiap jalur satu blok, panjangnya mengikuti lama perjalanan; titik-titik = jalan kaki. */
export function legStrip(legs: readonly LegView[], patternOf: PatternOf): HTMLElement {
  const label = legs.map((l) => `${l.letter} dari ${l.from} ke ${l.to}`).join(', lalu ');
  const walk = () => h('i', { class: 'kt-walk' });
  return h('span', { class: 'kt-strip', role: 'img', 'aria-label': label || 'Jalan kaki' }, walk(),
    ...legs.flatMap((leg) => [
      h('span', { class: `kt-leg kt-p-${patternOf(leg.lineId)}`, '--line': leg.color, '--on-line': inkOn(leg.color), '--grow': Math.max(1, minutesBetween(leg.dep, leg.arr)) },
        h('b', {}, leg.letter)),
      walk(),
    ]));
}

/** Urutan naik-turun lengkap untuk rute yang sedang dibuka. */
export function legDetail(leg: LegView, patternOf: PatternOf, nameOf: (id: string) => string, help: boolean): HTMLElement {
  const between = leg.stopIds.slice(1, -1).map(nameOf), minutes = minutesBetween(leg.dep, leg.arr);
  return h('li', { '--line': leg.color, '--on-line': inkOn(leg.color) },
    h('i', { class: `kt-rail kt-p-${patternOf(leg.lineId)}` }),
    h('p', { class: 'kt-stop' }, h('time', {}, clock(leg.dep)), h('strong', {}, leg.from)),
    h('div', { class: 'kt-leg-info' },
      h('p', {}, badge(leg.letter, leg.color), h('span', {}, leg.lineName), h('span', { class: 'kt-kind', 'data-kind': leg.kind }, kindLabel(leg.kind))),
      h('p', {}, help && h('b', {}, `Peron ${leg.trackNumber} `), `arah ${leg.toward}`),
      between.length > 0
        ? h('details', {}, h('summary', {}, `Lewat ${between.length} stasiun, ${minutes} menit`), h('p', {}, between.join(', ')))
        : h('p', {}, `Langsung, ${minutes} menit`)),
    h('p', { class: 'kt-stop' }, h('time', {}, clock(leg.arr)), h('strong', {}, leg.to)));
}
