import { h, setText, show } from './dom.ts';
import './skip.css';

export interface SkipCard { readonly from: string; readonly to: string; readonly toKanji: string; readonly color: string }
const CLOSE = 520, TRAVEL = 1100, OPEN = 560; // milidetik

/** Transisi lompat: pintu kereta menutup layar, titik berjalan di garis jalur ke stasiun berikutnya, lalu pintu terbuka lagi. */
export function createSkip(root: Element): { play(card: SkipCard, onCovered: () => void): void; stop(): void; readonly active: boolean } {
  const from = h('span'), to = h('strong'), kanji = h('span', { lang: 'ja', 'aria-hidden': 'true' });
  const el = h('div', { class: 'kt-skip kt-skala', role: 'status', hidden: true }, h('i', { class: 'kt-door' }), h('i', { class: 'kt-door' }), h('div', { class: 'kt-hop kt-panel' }, from, h('i', { class: 'kt-hop-line' }, h('i')), h('p', {}, to, kanji)));
  root.append(el);
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stop = () => { timers.forEach(clearTimeout); timers = []; show(el, false); delete el.dataset.step; };
  return {
    stop,
    get active() { return !el.hidden; },
    play(card, onCovered) {
      stop();
      el.style.setProperty('--line', card.color);
      setText(from, card.from); setText(to, card.to); setText(kanji, card.toKanji);
      show(el, true);
      void el.offsetWidth; // keadaan awal harus tergambar dulu supaya pintunya bergerak
      el.dataset.step = 'tutup';
      timers = [setTimeout(onCovered, CLOSE), setTimeout(() => { el.dataset.step = 'buka'; }, CLOSE + TRAVEL), setTimeout(stop, CLOSE + TRAVEL + OPEN)];
    },
  };
}
