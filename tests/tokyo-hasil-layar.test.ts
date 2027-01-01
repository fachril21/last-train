import { expect, test } from 'vitest';
import { catatanKosong, selisih, sumbu } from '../src/tokyo/ui/hasil/hitung.ts';

const JANJI = 10 * 3600, tiba = (arrive: number) => ({ lost: false, won: arrive <= JANJI, arrive, target: JANJI, summary: 'Dari Ueno, sudah tidak ada kereta ke Ginza.' });

test('selisih dengan janji: sebelum, pas, lewat, dan tidak sampai', () => {
  expect(selisih(tiba(JANJI - 13 * 60))).toBe('13 menit sebelum janji');
  expect(selisih(tiba(JANJI))).toBe('Pas di jam janji');
  expect(selisih(tiba(JANJI - 20))).toBe('Pas di jam janji');
  expect(selisih(tiba(JANJI + 20))).toBe('Kurang dari semenit lewat dari janji');
  expect(selisih(tiba(JANJI + 150))).toBe('3 menit lewat dari janji'); // dibulatkan sama dengan teks yang dibagikan
  expect(selisih({ ...tiba(JANJI), lost: true })).toBe('Dari Ueno, sudah tidak ada kereta ke Ginza.');
});

test('sumbu waktu memuat janji, rute lu, dan rute tercepat', () => {
  const at = sumbu({ start: 0, arrive: 1200, target: 2400, best: 1000 });
  expect([at(0), at(1200), at(2400)]).toEqual([0, 0.5, 1]);
  expect(at(9999)).toBe(1);
  expect(at(-5)).toBe(0);
  expect(sumbu({ start: 0, arrive: 9600, target: 2400, best: 1000 })(2400)).toBe(0.25); // telat jauh: janjinya di tengah
  expect(sumbu({ start: 0, arrive: 0, target: 0, best: 0 })(0)).toBe(0); // tidak membagi nol
});

test('tanpa catatan: hanya bilang tidak ada yang terbuang kalau memang secepat rute tercepat', () => {
  expect(catatanKosong({ lost: false, arrive: 1030, best: 1000 })).toBe('Nggak ada menit yang terbuang.');
  expect(catatanKosong({ lost: false, arrive: 1400, best: 1000 })).toBe('Nggak ada catatan menit yang hilang.');
  expect(catatanKosong({ lost: true, arrive: 900, best: 1000 })).toBe('Nggak ada catatan menit yang hilang.');
});
