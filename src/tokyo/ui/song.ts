import type { Song } from '../game/song.ts';
import { h, setText, show } from './dom.ts';
import './song.css';

export interface SongCard { readonly name: string; readonly kanji: string; readonly color: string; readonly beats: readonly number[]; readonly length: number; readonly owned: boolean }
export interface SongView { show(card: SongCard): void; update(song: Song): void; tapped(verdict: 'pas' | 'oke' | null): void; stamp(count: number, total: number): void; hide(): void }

const SPEED = 130, WORDS = { pas: 'Pas!', oke: 'Oke', kosong: '' } as const; // piksel per detik

/** Ulangi animasi CSS dari awal. */
function replay(node: Element, name: string): void { node.removeAttribute(name); void (node as HTMLElement).offsetWidth; node.setAttribute(name, ''); }

/** Bulatan nada berjalan di garis jalur menuju lingkaran stasiun. Seluruh panel adalah tombolnya. */
export function createSongView(root: Element, onTap: () => void): SongView {
  const title = h('span', { class: 'kt-song-title' }), hint = h('span', { class: 'kt-song-hint' }), word = h('b', { class: 'kt-song-word' }), ring = h('i', { class: 'kt-song-ring' }), dots = h('span', { class: 'kt-song-dots' });
  const kanji = h('b', { lang: 'ja' }), stampName = h('span'), stamp = h('span', { class: 'kt-stamp', hidden: true }, kanji, stampName);
  const el = h('button', { type: 'button', class: 'kt-song kt-panel', hidden: true }, title, h('span', { class: 'kt-song-track kt-jendela', 'aria-hidden': 'true' }, dots, ring, word), hint, stamp);
  root.append(el);
  // pointerdown, bukan click: klik baru datang saat jari diangkat dan ketukannya jadi telat.
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.button === 0) onTap(); });
  el.addEventListener('click', (e) => { if (e.detail === 0) onTap(); }); // Enter dari keyboard
  return {
    show(card) {
      el.style.setProperty('--line', card.color);
      setText(title, `Melodi ${card.name}`); setText(kanji, card.kanji); setText(stampName, card.name); setText(word, '');
      hint.replaceChildren(card.owned ? 'Ketuk pas masuk lingkaran buat isi semangat. ' : 'Ketuk pas masuk lingkaran buat dapat stempel. ', h('kbd', {}, 'Spasi'));
      dots.replaceChildren(...[...card.beats, ...card.beats].map(() => h('i')));
      show(stamp, false); show(el, true);
    },
    update(song) {
      const n = song.beats.length;
      for (let k = 0; k < n * 2; k++) { // putaran ini dan awal putaran berikutnya
        const dot = dots.children[k] as HTMLElement, i = k % n, x = (song.beats[i]!.at + (k < n ? 0 : song.length) - song.time) * SPEED, verdict = k < n ? song.verdicts[i] : null;
        dot.style.transform = `translateX(${x.toFixed(1)}px)`;
        dot.dataset.v = verdict ?? '';
      }
    },
    tapped(verdict) {
      replay(ring, 'data-hit');
      setText(word, WORDS[verdict ?? 'kosong']);
      if (verdict) replay(word, 'data-pop');
    },
    stamp(count, total) {
      show(stamp, true);
      setText(hint, `Stempel baru! ${count} dari ${total}`);
    },
    hide() { show(el, false); },
  };
}
