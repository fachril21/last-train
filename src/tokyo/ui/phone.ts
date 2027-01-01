import type { Line, Station } from '../types.ts';
import type { Actions, TripCard, Ui } from './model.ts';
import { clock, h, icon, keyed, setAttr, setText, show } from './dom.ts';
import type { Child } from './dom.ts';
import { createNetworkMap } from './map/index.ts';

export type PhoneView = NonNullable<Parameters<Ui['showPhone']>[0]>;
export interface PhoneScreen { readonly el: HTMLElement; update(v: PhoneView, playing: boolean): void; opened(): void; dispose(): void }

const tripHead = (trip: TripCard, here: string, playing: boolean): readonly Child[] => [
  h('p', { class: 'kt-from' }, h('small', {}, playing ? 'Posisi sekarang' : 'Dari'), h('strong', {}, here)),
  h('p', { class: 'kt-to' }, h('small', {}, 'Tujuan'), h('strong', {}, trip.to.name), h('span', { lang: 'ja', 'aria-hidden': 'true' }, trip.to.kanji)),
  h('p', { class: 'kt-promise' }, h('small', {}, 'Janji'), h('strong', {}, clock(trip.target))),
  trip.deadline !== null && h('p', { class: 'kt-leave' }, h('small', {}, 'Paling telat berangkat'), h('strong', {}, clock(trip.deadline))),
];

/** Tab dan Escape ditangani di dalam HP supaya fokus tidak lari ke HUD di belakang. */
function trapKeys(el: HTMLElement, close: () => void): void {
  el.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key !== 'Tab') return;
    event.stopPropagation();
    const items = [...el.querySelectorAll<HTMLElement | SVGElement>('button:not(:disabled),[tabindex="0"]')].filter((n) => n.getClientRects().length > 0);
    const first = items[0], last = items[items.length - 1], active = document.activeElement;
    if (event.shiftKey && (active === first || active === el)) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first?.focus(); }
  });
}

/** HP: tujuan, jam janji, dan peta. Rutenya dicari sendiri oleh pemain. */
export function createPhone(data: { stations: readonly Station[]; lines: readonly Line[] }, actions: Actions): PhoneScreen {
  const names = new Map(data.stations.map((x) => [x.id, x.name])), map = createNetworkMap(data.stations, data.lines);
  let playing = false, focusKey = '';
  const leave = () => (playing ? actions.openPhone(false) : actions.title());
  const time = h('b'), head = h('div', { class: 'kt-trip' }), mood = h('p', { class: 'kt-mood' }), putHead = keyed(head);
  const go = h('button', { type: 'button', class: 'kt-tombol kt-tombol-utama', click: () => actions.depart() }, 'Berangkat');
  const foot = h('div', { class: 'kt-phone-foot' }, go), close = h('button', { type: 'button', class: 'kt-close', click: leave }, icon('tutup'));
  const el = h('div', { class: 'kt-phone', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'HP, peta jaringan', tabindex: -1 }, h('div', { class: 'kt-device' }, h('div', { class: 'kt-screen' },
    h('div', { class: 'kt-bar' }, time, h('i', { class: 'kt-lens', 'aria-hidden': 'true' }), h('i', { class: 'kt-battery', 'aria-hidden': 'true' })),
    h('div', { class: 'kt-phone-head' }, head, mood), close, map.el, foot)));
  trapKeys(el, leave);
  return {
    el,
    update(v, isPlaying) {
      playing = isPlaying;
      const here = v.hereId === null ? 'Di dalam kereta' : names.get(v.hereId) ?? v.hereId, goal = v.trip.to.id;
      setText(time, clock(v.time));
      putHead(`${here}>${goal}|${v.trip.target}|${v.trip.deadline}|${playing}`, () => tripHead(v.trip, here, playing));
      setText(mood, v.firstTime ? `${v.mood} Cari garis yang lewat posisi dan tujuan lu, lalu ingat hurufnya dan stasiun ujungnya.` : v.mood);
      setAttr(mood, 'data-first', v.firstTime ? '' : null);
      show(foot, !playing);
      setAttr(close, 'aria-label', playing ? 'Tutup HP' : 'Kembali ke judul');
      if (focusKey === `${v.hereId}>${goal}`) return;
      focusKey = `${v.hereId}>${goal}`;
      map.setFocus({ here: v.hereId, goal });
    },
    opened() {
      map.opened();
      (playing ? map.svg : go).focus({ preventScroll: true });
    },
    dispose: () => map.dispose(),
  };
}
