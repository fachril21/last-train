import type { Actions, PlayView } from './model.ts';
import { clock, h, icon, keyed, setAttr, setText, setVar, show } from './dom.ts';
import { inkOn, kindLabel } from './parts.ts';

export type Riding = NonNullable<PlayView['riding']>;
export interface RidePanel { readonly el: HTMLElement; update(r: Riding | null, pace: 1 | 5): void }

const stopsThatFit = () => (innerWidth < 900 ? 4 : 6);

function stopItems(r: Riding, fit: number): readonly HTMLElement[] {
  const ahead = r.stops.findIndex((x) => !x.passed), from = Math.max(0, Math.min(ahead < 0 ? r.stops.length : ahead - 1, r.stops.length - fit));
  const shown = r.stops.slice(from, from + fit), left = r.stops.length - from - shown.length;
  return [
    ...shown.map((stop, i) => h('li', { 'data-passed': stop.passed, 'aria-current': from + i === ahead ? 'true' : null }, h('time', {}, clock(stop.time)), h('i'), h('span', {}, stop.name))),
    ...(left > 0 ? [h('li', { class: 'kt-more' }, h('time', {}, `+${left}`), h('i'), h('span', {}, 'lagi'))] : []),
  ];
}

/** Papan di dalam kereta: jalur, arah, pemberhentian, dan gerbong. car & nearExitCar dihitung dari 0. */
export function createRide(actions: Actions): RidePanel {
  const letter = h('span', { class: 'kt-badge' }), line = h('strong'), kind = h('span', { class: 'kt-kind' }), toward = h('span', { class: 'kt-toward' });
  const next = h('p', { class: 'kt-next kt-jendela', role: 'status' }), nextLabel = h('small'), nextName = h('strong');
  next.append(nextLabel, nextName);
  const stops = h('ol', { class: 'kt-stops', 'aria-label': 'Pemberhentian' }), cars = h('div', { class: 'kt-cars', 'aria-hidden': 'true' }), carText = h('p');
  const step = (delta: 1 | -1, name: string) => h('button', { type: 'button', class: 'kt-tombol', 'aria-label': name, title: name, click: () => actions.changeCar(delta) }, icon(delta < 0 ? 'kiri' : 'kanan'));
  const back = step(-1, 'Pindah ke gerbong sebelumnya'), forth = step(1, 'Pindah ke gerbong berikutnya');
  const paces = ([1, 5] as const).map((pace) => h('button', { type: 'button', class: 'kt-pace kt-tombol', click: () => actions.ridePace(pace) }, `${pace}x`));
  const speed = h('div', { class: 'kt-speed', role: 'group', 'aria-label': 'Kecepatan waktu' }, ...paces, h('button', { type: 'button', class: 'kt-pace kt-tombol', click: () => actions.skip() }, 'Lompat ke stasiun berikutnya', h('kbd', {}, 'N')));
  const el = h('section', { class: 'kt-ride kt-panel', hidden: true, 'aria-label': 'Di kereta' },
    h('header', {}, letter, line, kind, toward), next, stops,
    h('div', { class: 'kt-car' }, back, h('div', {}, cars, carText), forth), speed);
  const putStops = keyed(stops), putCars = keyed(cars);
  return {
    el,
    update(r, pace) {
      show(el, r !== null);
      if (!r) return;
      paces.forEach((b, i) => setAttr(b, 'aria-pressed', String(i === (pace === 1 ? 0 : 1))));
      setVar(el, '--line', r.color);
      setVar(el, '--on-line', inkOn(r.color));
      setText(letter, r.letter); setText(line, r.line); setText(kind, kindLabel(r.kind)); setText(toward, `arah ${r.toward}`);
      setAttr(kind, 'data-kind', r.kind);
      setAttr(el, 'data-alight', r.alighting ? '' : null);
      setText(nextLabel, r.alighting ? 'Turun di' : 'Berikutnya');
      setText(nextName, r.next);
      const fit = stopsThatFit();
      putStops(`${fit}${r.stops.map((x) => `${x.name}${x.time}${x.passed}`).join()}`, () => stopItems(r, fit));
      putCars(`${r.car}/${r.cars}/${r.nearExitCar}`, () => Array.from({ length: r.cars }, (_, i) => h('i', { 'data-me': i === r.car, 'data-exit': i === r.nearExitCar }, String(i + 1))));
      const near = r.nearExitCar;
      setText(carText, near === null ? `Gerbong ${r.car + 1}` : near === r.car ? 'Pas dekat tangga' : `Gerbong ${near + 1} dekat tangga`);
      if (back.disabled !== r.car <= 0) back.disabled = r.car <= 0;
      if (forth.disabled !== r.car >= r.cars - 1) forth.disabled = r.car >= r.cars - 1;
    },
  };
}
