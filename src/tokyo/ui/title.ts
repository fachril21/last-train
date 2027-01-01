import type { Actions, Mode, TitleView } from './model.ts';
import { h, setText, show } from './dom.ts';
import { nama } from './judul/keping.ts';
import latarDiam from './judul/latar-diam.webp';

/** Layar pertama: papan nama dan papan jadwal lipat yang menggantung di peron. Tiap mode satu baris keberangkatan. Latarnya game/latar-judul.ts. */
const CODE_MIN = 4, CODE_MAX = 1200, INPUT_MAX = 1300; // input lebih longgar supaya pesan "kepanjangan" bisa muncul
const CODE_CHARS = /^[A-Za-z0-9._-]+$/, CODE_HINT = 'Tempel kode dari teman';

/** null = kode boleh dipakai; selain itu kalimat untuk pemain. */
export function codeProblem(raw: string): string | null {
  const code = raw.trim();
  if (!code) return 'Tempel dulu kode dari teman.';
  if (!CODE_CHARS.test(code)) return 'Kode cuma berisi huruf, angka, titik, dan strip.';
  if (code.length < CODE_MIN) return 'Kodenya kependekan. Coba salin ulang.';
  if (code.length > CODE_MAX) return 'Kodenya kepanjangan. Coba salin ulang.';
  return null;
}

const DAILY: Readonly<Record<NonNullable<TitleView['daily']>, string>> = { tepat: 'tepat waktu', mepet: 'mepet', telat: 'telat', kehabisan: 'kehabisan kereta', sudah: 'sudah main' };
/** Keterangan Rute Harian: tanggalnya, atau hasil percobaan pertama hari ini. */
export function dailyNote(day: string, daily: TitleView['daily']): string {
  return daily ? `${day}: ${DAILY[daily]}. Boleh ulang` : `${day}, sama buat semua orang`;
}
/** null sebelum perjalanan pertama selesai. */
export function progressNote(v: TitleView): string | null {
  return v.trips > 0 ? `${v.stamps} stempel, ${v.visited} dari ${v.stationCount} stasiun, tepat waktu ${v.wins} dari ${v.trips}` : null;
}

type Start = (mode: Mode, code?: string) => string | null;
function modeRow(start: Start, o: { mode: Mode; when: string; name: string; note: HTMLElement; kanji?: string }): HTMLButtonElement {
  const n = nama(o.name, o.kanji), big = o.mode === 'perjalanan';
  return h('button', { type: 'button', class: `kt-judul-baris${big ? ' kt-judul-besar' : ''}`, focus: n.putar, click: () => { start(o.mode); } },
    h('span', { class: 'kt-judul-waktu', 'aria-hidden': 'true' }, o.when), n.el, o.note, big && h('span', { class: 'kt-judul-enter', 'aria-hidden': 'true' }, 'Berangkat', h('kbd', {}, 'Enter')));
}
const note = (text = '') => h('span', { class: 'kt-judul-ket' }, text);

function codeRow(start: Start) {
  const n = nama('Tantang teman'), message = h('span', { id: 'kt-code-msg', class: 'kt-judul-pesan', role: 'status' }, CODE_HINT);
  const input = h('input', { id: 'kt-code', type: 'text', maxlength: INPUT_MAX, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'KT2...', 'aria-label': 'Tantang teman. Kode dari teman', 'aria-describedby': 'kt-code-msg', focus: n.putar });
  const say = (text: string | null) => { setText(message, text ?? CODE_HINT); input.setAttribute('aria-invalid', String(text !== null)); };
  const form = h('form', { class: 'kt-judul-baris kt-judul-tantang', novalidate: true },
    h('label', { for: 'kt-code' }, h('span', { class: 'kt-judul-waktu', 'aria-hidden': 'true' }, 'Khusus'), n.el), h('span', { class: 'kt-judul-kode' }, input, h('button', { type: 'submit' }, 'Lawan')), message);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const problem = codeProblem(input.value) ?? start('tantangan', input.value.trim());
    say(problem);
    if (problem) input.focus();
  });
  input.addEventListener('input', () => say(null));
  return { form, input, clear: () => { input.value = ''; say(null); } };
}

/** Panah berpindah di semua pilihan dan berputar; di kolom kode, kiri dan kanan tetap milik kursor. */
function arrowKeys(el: HTMLElement, form: HTMLElement, choices: readonly HTMLElement[]): void {
  el.addEventListener('keydown', (e) => {
    const now = document.activeElement, i = choices.findIndex((x) => x === now || (x instanceof HTMLInputElement && form.contains(now))), n = choices.length;
    const to = e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowUp' ? (i < 0 ? n - 1 : (i - 1 + n) % n) : e.key === 'Escape' && form.contains(now) ? 0 : null;
    if (to === null) return;
    e.preventDefault(); choices[to]!.focus({ preventScroll: true });
  });
  for (const x of choices) x.addEventListener('pointerenter', () => { if (x instanceof HTMLButtonElement && !(document.activeElement instanceof HTMLInputElement)) x.focus({ preventScroll: true }); });
}

const nameBoard = () => h('header', { class: 'kt-judul-papan-nama' }, h('span', { class: 'kt-judul-bulan', 'aria-hidden': 'true' }),
  h('h1', {}, 'Kereta Terakhir'), h('span', { class: 'kt-judul-shuden', lang: 'ja', 'aria-hidden': 'true' }, '終電'),
  h('p', {}, h('span', {}, 'Ada janji di ujung kota.'), ' ', h('span', {}, 'HP lu cuma punya peta.')));

export interface TitleScreen { readonly el: HTMLElement; update(v: TitleView): void; focus(): void }

export function createTitle(actions: Actions, openSettings: () => void): TitleScreen {
  let last: Mode = 'perjalanan', trips = 0;
  const start: Start = (mode, code) => {
    const problem = actions.start(mode, code);
    if (problem === null) { last = mode; hang.classList.add('kt-judul-pergi'); hang.inert = true; } // kalau peronnya siap, layar ini masih terlihat selagi kamera maju ke pintu
    return problem;
  };
  const daily = note(), code = codeRow(start), progress = h('p', { class: 'kt-judul-plat kt-judul-catatan' });
  const main = modeRow(start, { mode: 'perjalanan', when: 'Sekarang', name: 'Perjalanan', note: note('Tujuan baru, sekitar 3-5 menit') });
  const everyday = modeRow(start, { mode: 'harian', when: 'Hari ini', name: 'Rute Harian', note: daily });
  const night = modeRow(start, { mode: 'terakhir', when: 'Malam', name: 'Kereta Terakhir', kanji: '終電', note: note('Sampai sebelum kereta habis') });
  const settings = h('button', { type: 'button', class: 'kt-judul-plat', click: openSettings }, 'Pengaturan');
  const board = h('nav', { class: 'kt-judul-papan', 'aria-label': 'Pilih mode' },
    h('p', { class: 'kt-judul-kepala', 'aria-hidden': 'true' }, h('span', {}, 'Berangkat'), h('span', {}, 'Tujuan'), h('span', {}, 'Keterangan')), main, everyday, night, code.form);
  const hang: HTMLElement = h('div', { class: 'kt-judul-gantungan' }, nameBoard(), h('div', { class: 'kt-judul-jadwal' }, board, h('div', { class: 'kt-judul-bawah' }, settings, progress)));
  const el = h('main', { class: 'kt-title kt-skala' }, h('img', { class: 'kt-judul-diam', src: latarDiam, alt: '' }), hang);
  arrowKeys(el, code.form, [main, everyday, night, code.input, settings]);
  // Huruf yang diketik tidak boleh menggerakkan game.
  for (const type of ['keydown', 'keyup', 'keypress'] as const) el.addEventListener(type, (e) => { if (code.form.contains(e.target as Node)) e.stopPropagation(); });
  return {
    el,
    update(v) {
      hang.classList.remove('kt-judul-pergi'); hang.inert = false;
      code.clear();
      if (v.trips !== trips) { trips = v.trips; last = 'perjalanan'; } // baru selesai main: ajakan utamanya tujuan baru
      setText(daily, dailyNote(new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long' }).format(new Date()), v.daily));
      const done = progressNote(v);
      setText(progress, done ?? ''); show(progress, done !== null);
    },
    focus: () => (last === 'harian' ? everyday : last === 'terakhir' ? night : main).focus({ preventScroll: true }), // pulang dari peta: di mode yang tadi dipilih
  };
}
