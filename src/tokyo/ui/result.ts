import type { Actions, LegView, Mode, ResultView } from './model.ts';
import { clock, h, minutesBetween, setText } from './dom.ts';
import type { Child } from './dom.ts';
import { inkOn } from './parts.ts';
import type { PatternOf } from './parts.ts';

export interface ResultScreen { readonly el: HTMLElement; update(v: ResultView): void; focus(): void }

const MODE_NAME: Readonly<Record<Mode, string>> = { perjalanan: 'Perjalanan', harian: 'Rute Harian', terakhir: 'Kereta Terakhir', tantangan: 'Tantangan teman' };

function versus(v: ResultView): string {
  if (v.lost) return `HP tiba ${clock(v.target)}`;
  const gap = minutesBetween(v.arrive, v.target);
  if (gap === 0) return `Sama persis dengan HP, ${clock(v.target)}`;
  return gap > 0 ? `${gap} menit lebih cepat dari HP` : `${-gap} menit di belakang HP`;
}

/** Dua rute di satu sumbu waktu: beda menit terlihat sebagai beda panjang. */
function timeline(v: ResultView, patternOf: PatternOf): readonly Child[] {
  const start = v.trip.start, arrive = Number.isFinite(v.arrive) ? v.arrive : v.target;
  const end = Math.max(arrive, v.target, v.best, start + 60), at = (t: number) => `${(Math.min(1, Math.max(0, (t - start) / (end - start))) * 100).toFixed(2)}%`;
  const row = (name: string, legs: readonly LegView[], finish: number, note: string) => h('div', { class: 'kt-lane' },
    h('p', {}, h('b', {}, name), h('span', {}, note)),
    h('div', { class: 'kt-lane-track', role: 'img', 'aria-label': `${name}: ${legs.map((l) => `${l.lineName} dari ${l.from} ke ${l.to}`).join(', lalu ')}` },
      h('i', { class: 'kt-walked', '--to': at(finish) }),
      ...legs.map((l) => h('span', { class: `kt-block kt-p-${patternOf(l.lineId)}`, title: `${l.lineName}, ${l.from} ke ${l.to}`, '--line': l.color, '--on-line': inkOn(l.color), '--at': at(l.dep), '--to': at(l.arr) }, h('b', {}, l.letter))),
      h('i', { class: 'kt-phone-line', '--at': at(v.target) })));
  return [
    row('Rute lu', v.mine, arrive, v.lost ? 'tidak sampai' : `tiba ${clock(v.arrive)}`),
    row('Paling cepat', v.bestLegs, v.best, `tiba ${clock(v.best)}`),
    h('p', { class: 'kt-axis' }, h('span', {}, `Mulai ${clock(start)}`), h('span', {}, h('i'), `HP ${clock(v.target)}`)),
  ];
}

function lossList(v: ResultView): Child {
  if (v.losses.length === 0) return h('p', {}, v.lost ? 'Tidak ada catatan menit yang hilang.' : 'Tidak ada menit yang terbuang.');
  return h('ul', { class: 'kt-losses' }, ...v.losses.map((x) => h('li', {}, h('b', {}, `${x.minutes} mnt`), h('span', {}, x.text))));
}

/** Salin dengan cadangan: kalau clipboard ditolak, teks dipilih supaya bisa disalin sendiri. */
async function copyFrom(node: HTMLElement, text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    getSelection()?.selectAllChildren(node);
    return false;
  }
}

export function createResult(actions: Actions, patternOf: PatternOf, toast: (text: string) => void): ResultScreen {
  const mode = h('p', { class: 'kt-mode-name' }), title = h('h2', { id: 'kt-result-title' }), summary = h('p', { class: 'kt-summary' }), arrive = h('p', { class: 'kt-big' }), facts = h('p', { class: 'kt-versus' });
  const lanes = h('section', { class: 'kt-lanes', 'aria-label': 'Perbandingan rute' }), losses = h('section'), learned = h('section'), share = h('p', { class: 'kt-share' }), code = h('code'), dare = h('div'), stamps = h('section'), visited = h('p', { class: 'kt-visited' });
  const copier = (name: string, node: HTMLElement, done: string) => h('button', { type: 'button', class: 'kt-plain', click: () => {
    void copyFrom(node, node.textContent ?? '').then((ok) => toast(ok ? done : 'Belum bisa menyalin otomatis. Teksnya sudah dipilih.'));
  } }, name);
  const retry = h('button', { type: 'button', class: 'kt-go', click: () => actions.retry() }, 'Lagi');
  const board = h('div', { class: 'kt-result-board' },
    h('header', {}, h('div', {}, mode, title, summary), h('div', { class: 'kt-score' }, arrive, facts)), lanes,
    h('div', { class: 'kt-result-cols' }, losses, h('div', {}, stamps, learned),
      h('section', {}, h('h3', {}, 'Ajak teman'), share, copier('Salin hasil', share, 'Hasil disalin'), dare)));
  dare.append(h('p', { class: 'kt-challenge' }, 'Kode tantangan ', code), copier('Salin kode', code, 'Kode disalin'));
  const el = h('section', { class: 'kt-result', 'aria-labelledby': 'kt-result-title', tabindex: -1 }, h('div', { class: 'kt-result-panel' }, board,
    h('footer', {}, visited, h('button', { type: 'button', class: 'kt-plain', click: () => actions.title() }, 'Judul'), h('button', { type: 'button', class: 'kt-plain', click: () => actions.next() }, 'Tujuan baru'), retry)));
  return {
    el,
    update(v) {
      setText(mode, `${MODE_NAME[v.trip.mode]}: ${v.trip.from.name} ke ${v.trip.to.name}`);
      setText(title, v.title); setText(summary, v.summary); setText(facts, versus(v));
      arrive.replaceChildren(h('small', {}, v.lost ? 'Berhenti' : 'Tiba'), clock(v.arrive));
      el.dataset.state = v.lost ? 'lost' : v.won ? 'won' : 'late';
      lanes.replaceChildren(...timeline(v, patternOf).filter((c): c is Node => c instanceof Node));
      losses.replaceChildren(h('h3', {}, 'Menit yang hilang'), lossList(v) || '');
      learned.hidden = v.learned.length === 0;
      learned.replaceChildren(h('h3', {}, 'Baru di Catatan'), h('ul', { class: 'kt-learned' }, ...v.learned.map((x) => h('li', {}, x))));
      stamps.hidden = v.stamps.fresh.length === 0;
      stamps.replaceChildren(h('h3', {}, `Stempel baru, total ${v.stamps.total}`), h('p', { class: 'kt-stamps' }, ...v.stamps.fresh.map((x) => h('span', { class: 'kt-stamp' }, h('b', { lang: 'ja' }, x.kanji), h('span', {}, x.name)))));
      setText(share, v.shareText); setText(code, v.challengeCode); dare.hidden = v.challengeCode === '';
      setText(visited, `${v.visited} dari ${v.totalStations} stasiun dikunjungi`);
      board.scrollTop = 0;
    },
    focus: () => retry.focus({ preventScroll: true }),
  };
}
