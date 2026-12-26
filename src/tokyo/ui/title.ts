import type { Actions, Mode, TitleView } from './model.ts';
import { h, setText, show } from './dom.ts';

const CODE_MIN = 4, CODE_MAX = 1200, INPUT_MAX = 1300; // input lebih longgar supaya pesan "kepanjangan" bisa muncul
const CODE_CHARS = /^[A-Za-z0-9._-]+$/;

/** null = kode boleh dipakai; selain itu kalimat untuk pemain. */
export function codeProblem(raw: string): string | null {
  const code = raw.trim();
  if (!code) return 'Tempel dulu kode dari teman.';
  if (!CODE_CHARS.test(code)) return 'Kode cuma berisi huruf, angka, titik, dan strip.';
  if (code.length < CODE_MIN) return 'Kodenya kependekan. Coba salin ulang.';
  if (code.length > CODE_MAX) return 'Kodenya kepanjangan. Coba salin ulang.';
  return null;
}

function codeForm(actions: Actions, onClose: () => void) {
  const input = h('input', { id: 'kt-code', type: 'text', maxlength: INPUT_MAX, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'kt-code-msg', placeholder: 'Tempel di sini' });
  const message = h('p', { id: 'kt-code-msg', role: 'alert' });
  const form = h('form', { class: 'kt-code', hidden: true, novalidate: true },
    h('label', { for: 'kt-code' }, 'Kode dari teman'),
    h('div', {}, input, h('button', { class: 'kt-go', type: 'submit' }, 'Main'), h('button', { class: 'kt-plain', type: 'button', click: onClose }, 'Batal')),
    message);
  const say = (text: string | null) => {
    setText(message, text ?? '');
    input.setAttribute('aria-invalid', String(text !== null));
  };
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const problem = codeProblem(input.value);
    say(problem);
    if (problem) input.focus(); else actions.start('tantangan', input.value.trim());
  });
  input.addEventListener('input', () => say(null));
  // Huruf yang diketik tidak boleh menggerakkan game.
  for (const type of ['keydown', 'keyup', 'keypress'] as const) form.addEventListener(type, (event) => {
    event.stopPropagation();
    if (type === 'keydown' && event.key === 'Escape') onClose();
  });
  return { form, open: () => { say(null); input.focus(); } };
}

export interface TitleScreen { readonly el: HTMLElement; update(v: TitleView): void; focus(): void }

export function createTitle(actions: Actions): TitleScreen {
  const mode = (name: string, note: HTMLElement, run: () => void) =>
    h('button', { class: 'kt-mode', type: 'button', click: run }, h('strong', {}, name), note);
  const start = (id: Mode) => () => actions.start(id);
  const daily = h('span');
  const main = mode('Perjalanan', h('span', {}, 'Tujuan baru tiap main'), start('perjalanan'));
  const dare = mode('Tantang teman', h('span', {}, 'Punya kode? Lawan catatannya'), () => toggle(true));
  const modes = h('nav', { class: 'kt-modes', 'aria-label': 'Pilih mode' }, main,
    mode('Rute Harian', daily, start('harian')), mode('Kereta Terakhir', h('span', {}, 'Sampai sebelum kereta habis'), start('terakhir')), dare);
  const code = codeForm(actions, () => { toggle(false); dare.focus(); });
  function toggle(open: boolean): void {
    show(code.form, open);
    show(modes, !open);
    if (open) code.open();
  }
  const facts = h('p', { class: 'kt-facts' }), progress = h('p');
  const el = h('main', { class: 'kt-title' },
    h('header', { class: 'kt-name' }, h('span', { lang: 'ja', 'aria-hidden': 'true' }, '終電'),
      h('h1', {}, 'Kereta ', h('br'), 'Terakhir'), h('p', {}, 'HP lu bilang sampai jam sekian. ', h('b', {}, 'Buktikan lu bisa lebih cepat.'))),
    h('div', { class: 'kt-counts' }, facts, progress),
    h('div', { class: 'kt-board' }, modes, code.form, h('p', { class: 'kt-credit' }, 'Suara: Kokoro-82M oleh hexgrad (Apache 2.0). Suara jf_tebukuro memakai data ', h('a', { href: 'https://github.com/koniwa/koniwa/blob/master/source/tnc/tnc__tebukurowokaini.txt', target: '_blank', rel: 'noopener' }, 'Koniwa'), ' (CC BY). Jumlah penumpang: 国土交通省 ', h('a', { href: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-S12-2024.html', target: '_blank', rel: 'noopener' }, '国土数値情報'), ' 2024 (CC BY 4.0), diolah.')));
  return {
    el,
    update(v) {
      toggle(false);
      facts.replaceChildren(h('b', {}, String(v.stationCount)), ' stasiun ', h('b', {}, String(v.lineCount)), ' jalur');
      setText(progress, v.trips > 0 ? `${v.visited} stasiun dikunjungi, ${v.stamps} stempel, menang ${v.wins} dari ${v.trips} perjalanan` : 'Semuanya bisa didatangi');
      setText(daily, v.dailyDone ? 'Hari ini sudah. Boleh ulang' : 'Satu rute, sama buat semua');
    },
    focus: () => main.focus({ preventScroll: true }),
  };
}
