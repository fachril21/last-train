import type { Kind, Line, LinePattern } from '../types.ts';
import { h } from './dom.ts';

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
