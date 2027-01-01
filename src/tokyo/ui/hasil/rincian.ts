import { gambarCap } from '../cap.ts';
import { clock, h } from '../dom.ts';
import type { LegView, ResultView } from '../model.ts';
import { type PatternOf, badge, inkOn } from '../parts.ts';
import { catatanKosong, sumbu } from './hitung.ts';

const MINE = 'Rute lu', BEST = 'Paling cepat';

/** Dua rute di satu sumbu waktu: beda menit terlihat sebagai beda panjang. */
function garisWaktu(v: ResultView, patternOf: PatternOf): HTMLElement {
  const { start } = v.trip, arrive = Number.isFinite(v.arrive) ? v.arrive : v.target, at = sumbu({ start, arrive, target: v.target, best: v.best }), di = (t: number) => `${(at(t) * 100).toFixed(2)}%`;
  const baris = (nama: string, ket: string, legs: readonly LegView[], akhir: number, kelas: string) => h('div', { class: `rute ${kelas}` },
    h('p', {}, h('b', {}, nama), h('span', {}, ket)),
    h('div', { class: 'rel', role: 'img', 'aria-label': `${nama}: ${legs.map((l) => `${l.lineName} dari ${l.from} ke ${l.to}`).join(', lalu ') || 'belum naik kereta'}` },
      h('i', { class: 'jalan', '--ke': di(akhir) }),
      ...legs.map((l) => h('span', { class: `gerbong kt-p-${patternOf(l.lineId)}`, title: `${l.lineName}, ${l.from} ke ${l.to}`, '--line': l.color, '--on-line': inkOn(l.color), '--dari': di(l.dep), '--ke': di(l.arr) }, h('b', {}, l.letter))),
      h('i', { class: 'ujung', '--ke': di(akhir) })));
  return h('div', { class: 'waktu', '--janji': at(v.target).toFixed(4), 'data-awal': at(v.target) < 0.5 },
    baris(MINE, v.lost ? 'tidak sampai' : `tiba ${clock(v.arrive)}`, v.mine, arrive, 'rute-lu'), baris(BEST, `tiba ${clock(v.best)}`, v.bestLegs, v.best, 'rute-cepat'),
    h('p', { class: 'sumbu' }, h('span', {}, `Berangkat ${clock(start)}`), h('span', { class: 'janji' }, `Janji ${clock(v.target)}`)), h('i', { class: 'garis-janji' }));
}

function hilang(v: ResultView): HTMLElement {
  if (!v.losses.length) return h('p', { class: 'bagian bersih' }, catatanKosong(v));
  return h('div', { class: 'bagian' }, h('h3', {}, h('b', {}, String(v.losses.reduce((n, x) => n + x.minutes, 0))), ' menit hilang'),
    h('ul', { class: 'hilang' }, ...v.losses.map((x) => h('li', {}, h('b', {}, `${x.minutes} mnt`), h('span', {}, x.text)))));
}

/** Kertas kedua yang keluar dari bawah karcis. Hanya kertas ini yang digulir. */
export function rincian(v: ResultView, patternOf: PatternOf): HTMLElement {
  return h('section', { class: 'rincian', 'aria-label': 'Rincian perjalanan' }, h('div', { class: 'kt-result-board' }, garisWaktu(v, patternOf), hilang(v),
    v.learned.length > 0 && h('div', { class: 'bagian' }, h('h3', {}, 'Baru di Catatan'), h('ul', {}, ...v.learned.map((x) => h('li', {}, x))))));
}

const SEBARIS = 2; // lebih dari ini capnya mengecil, dan namanya pindah ke bawah semuanya
export function stempelBaru({ stamps: { fresh, total }, visited, totalStations }: ResultView): HTMLElement {
  const rapat = fresh.length > SEBARIS;
  return h('section', { class: 'stempel', 'aria-label': 'Stempel' }, fresh.length > 0 && h('h3', {}, fresh.length > 1 ? `${fresh.length} stempel baru` : 'Stempel baru'),
    fresh.length > 0 && h('ul', { 'aria-hidden': rapat && 'true' }, ...fresh.map((x, i) => h('li', { '--i': i }, gambarCap(x), !rapat && h('span', {}, x.name)))),
    rapat && h('p', {}, fresh.map((x) => x.name).join(', ')),
    h('p', { class: 'total' }, h('span', {}, `${total} stempel`), h('span', {}, `${visited} dari ${totalStations} stasiun`)));
}

/** Arti garis di kota 3D: pita warna jalur = rute pemain, garis putus putih = rute tercepat. */
export function legenda(v: ResultView): readonly Node[] {
  const item = (name: string, line: string, legs: readonly LegView[]) => h('p', {}, h('i', { class: line }), h('b', {}, name), ...legs.map((l) => badge(l.letter, l.color)));
  const stripes = v.mine.map((l, i) => `${l.color} ${(i / v.mine.length) * 100}% ${((i + 1) / v.mine.length) * 100}%`).join();
  const mine = item(MINE, 'kt-line-mine', v.mine);
  mine.style.setProperty('--legs', `linear-gradient(90deg, ${stripes})`);
  return v.mine.length ? [mine, item(BEST, 'kt-line-best', v.bestLegs)] : [item(BEST, 'kt-line-best', v.bestLegs)];
}
