import { reducedMotion } from '../game/setelan.ts';
import { clock, h, icon, keyed, s, show } from './dom.ts';
import type { Child } from './dom.ts';
import type { Actions, PauseView } from './model.ts';
import { MODE_NAME } from './result.ts';

export interface PauseScreen { readonly el: HTMLElement; open(v: PauseView): void; focus(): void; /** Mundur dari pertanyaan "Akhiri?". false = tidak sedang bertanya. */ back(): boolean }

const DROP_MS = 340;

/** Waktu sampai janji: [label, angka, satuan]. */
export function remaining(target: number, time: number): readonly [string, string, string] {
  const left = Math.floor(Math.abs(target - time)), label = target >= time ? 'Sisa' : 'Lewat';
  return left < 60 ? [label, String(left), ' detik'] : [label, String(Math.floor(left / 60)), ' menit'];
}

const fact = (label: string, value: string, unit = '') => h('div', {}, h('dt', {}, label), h('dd', {}, value, unit && h('small', {}, unit)));

function ticket({ trip, time }: PauseView): readonly Child[] {
  const place = (at: { readonly name: string; readonly kanji: string }) => [h('b', {}, at.name), h('span', { lang: 'ja', 'aria-hidden': 'true' }, at.kanji)];
  return [
    h('p', { class: 'kt-jeda-kepala' }, h('b', {}, 'Karcis perjalanan'), h('span', {}, MODE_NAME[trip.mode])),
    h('p', { class: 'kt-jeda-dari' }, 'Dari ', ...place(trip.from), h('span', {}, `berangkat ${clock(trip.start)}`)),
    h('p', { class: 'kt-jeda-ke', '--huruf-nama': trip.to.name.length }, s('svg', { viewBox: '0 0 24 24', 'aria-label': 'ke', role: 'img' }, s('path', { d: 'M4 3l16 9-16 9z' })), ...place(trip.to)),
    h('dl', {}, fact('Janji', clock(trip.target)), fact(...remaining(trip.target, time)), trip.deadline !== null && fact('Paling telat berangkat', clock(trip.deadline)),
      h('div', { class: 'kt-jeda-henti' }, h('dt', {}, `Jam berhenti di ${clock(time)}`), h('dd', {}, 'Peta tertutup sampai lu lanjut'))),
  ];
}

export function createPause(actions: Actions, openSettings: () => void): PauseScreen {
  const button = (text: string, kind: string, click: () => void, ...rest: Node[]) => h('button', { type: 'button', class: `kt-tombol ${kind}`, click }, text, ...rest);
  const resume = button('Lanjut', 'kt-tombol-utama', () => actions.resume(), h('kbd', {}, 'Esc'));
  const end = button('Akhiri perjalanan', 'kt-tombol-awas', () => ask(true));
  const cancel = button('Batal', 'kt-tombol-utama', () => ask(false), h('kbd', {}, 'Esc'));
  const choices = h('div', { role: 'group', 'aria-labelledby': 'kt-jeda-judul' }, h('h2', { id: 'kt-jeda-judul' }, 'Jeda'), resume, button('Pengaturan', '', openSettings), end);
  // Batal menempati bekas tombol Akhiri, supaya klik ganda tidak mengakhiri perjalanan.
  const sure = h('div', { role: 'alertdialog', 'aria-labelledby': 'kt-jeda-yakin', 'aria-describedby': 'kt-jeda-akibat', hidden: true }, h('h3', { id: 'kt-jeda-yakin' }, 'Akhiri perjalanan?'),
    h('p', { id: 'kt-jeda-akibat' }, 'Karcis ini hangus. Lu tidak bisa lanjut dari sini lagi.'), button('Ya, akhiri', 'kt-tombol-awas', () => actions.title(), icon('tutup')), cancel);
  const body = h('div', { class: 'kt-karcis-badan' }), putBody = keyed(body), card = h('div', { class: 'kt-karcis' }, body, h('div', { class: 'kt-karcis-potong' }, choices, sure));
  const el = h('section', { class: 'kt-menu kt-jeda', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Jeda' }, card, h('div', { class: 'kt-jeda-celah', 'aria-hidden': 'true' }));

  const setAsking = (on: boolean) => { show(sure, on); show(choices, !on); card.toggleAttribute('data-sobek', on); };
  function ask(on: boolean): void { setAsking(on); (on ? cancel : end).focus({ preventScroll: true }); }
  return {
    el,
    open(v) {
      putBody(`${v.trip.from.id}>${v.trip.to.id}|${v.trip.mode}|${v.trip.target}|${v.time}`, () => ticket(v));
      setAsking(false);
      // Terlempar keluar dari celah gerbang, lalu tertahan sebentar di ujungnya.
      const out = getComputedStyle(card).getPropertyValue('--keluar') || 'translateX(-101%)';
      if (!reducedMotion()) card.animate([{ transform: out, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'none' }], DROP_MS);
    },
    focus: () => resume.focus({ preventScroll: true }),
    back() { if (sure.hidden) return false; ask(false); return true; },
  };
}
