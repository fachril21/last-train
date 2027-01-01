import { expect, test } from 'vitest';
import { sisaWaktu, tandaUntuk } from '../src/tokyo/ui/gambar.ts';
import type { PlayView } from '../src/tokyo/ui/model.ts';

test('sisa waktu dibulatkan ke bawah, dan batas menit serta jamnya benar', () => {
  expect([0, 59, 60, 179, 3599, 3600, 5820, -1, -60, -400].map(sisaWaktu)).toEqual(['sisa < 1 menit', 'sisa < 1 menit', 'sisa 1 menit', 'sisa 2 menit', 'sisa 59 menit', 'sisa 1j 0m', 'sisa 1j 37m', 'lewat < 1 menit', 'lewat 1 menit', 'lewat 6 menit']);
});

test('gambar petunjuk hanya mengikuti tempat pemain', () => {
  const at = (where: PlayView['where'], place: string, primary: string | null = null) => tandaUntuk({ where, place, primary, trip: { to: { name: 'Yoyogi' } } } as PlayView);
  expect([at('aula', 'Gotokuji'), at('peron', 'Gotokuji'), at('peron', 'Gotokuji', 'Naik'), at('kereta', 'Yoyogi'), at('peron', 'Yoyogi')]).toEqual(['peron', 'tunggu', 'naik', 'naik', 'gerbang']);
});
