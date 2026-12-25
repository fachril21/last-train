import type { Actions, PlayView } from './model.ts';
import { clock, h, icon, keyed, setAttr, setIcon, setText, setVar, show, span } from './dom.ts';
import type { IconName } from './dom.ts';
import { badge, inkOn, kindLabel } from './parts.ts';
import { createRide } from './ride.ts';

export interface PlayScreen { readonly el: HTMLElement; readonly phoneButton: HTMLElement; update(v: PlayView): void; stop(): void }

const NORMAL_SPEED = 5, LATE_SOON = 180, WAIT_ROWS = 4;
const WHERE = { aula: 'aula stasiun', peron: 'di peron', kereta: 'di kereta' } as const;

/** Tahan untuk lari. Dilepas juga saat jari keluar layar atau HUD ditutup. */
function runButton(actions: Actions) {
  const button = h('button', { type: 'button', class: 'kt-run', 'aria-pressed': 'false' }, icon('lari'), 'Lari');
  let on = false;
  const set = (next: boolean) => {
    if (next === on) return;
    on = next;
    button.setAttribute('aria-pressed', String(on));
    actions.run(on);
  };
  button.addEventListener('pointerdown', (e) => { button.setPointerCapture(e.pointerId); set(true); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'] as const) button.addEventListener(type, () => set(false));
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  return { button, release: () => set(false) };
}

function destination() {
  const name = h('strong'), kanji = h('span', { lang: 'ja', 'aria-hidden': 'true' }), exit = h('small'), target = h('b'), margin = h('span', { class: 'kt-margin' }), deadline = h('p', { class: 'kt-deadline' });
  const el = h('section', { class: 'kt-dest', 'aria-label': 'Tujuan' }, exit, h('p', { class: 'kt-dest-name' }, name, kanji), h('p', { class: 'kt-target' }, 'HP tiba ', target, margin), deadline);
  return {
    el,
    update(v: PlayView): void {
      const left = v.target - v.time;
      setText(exit, `Tujuan, pintu ${v.trip.exit}`); setText(name, v.trip.to.name); setText(kanji, v.trip.to.kanji); setText(target, clock(v.target));
      setText(margin, left >= 0 ? `sisa ${span(left)}` : `lewat ${span(-left)}`);
      setAttr(margin, 'data-state', left < 0 ? 'lewat' : left < LATE_SOON ? 'mepet' : null);
      show(deadline, v.trip.deadline !== null);
      if (v.trip.deadline !== null) setText(deadline, `Paling telat berangkat ${clock(v.trip.deadline)}`);
    },
  };
}

function stepSign() {
  const mark = h('span', { class: 'kt-badge' }), text = h('strong'), detail = h('span');
  const el = h('section', { class: 'kt-step', 'aria-live': 'polite', 'aria-atomic': 'true' }, mark, h('p', {}, text, detail));
  return {
    el,
    update({ step }: PlayView): void {
      const color = step.color ?? '#101a38';
      show(mark, step.letter !== null);
      setText(mark, step.letter ?? '');
      setVar(el, '--line', color);
      setVar(el, '--on-line', inkOn(color));
      setText(text, step.text);
      setText(detail, step.detail);
    },
  };
}

function sideBlocks() {
  const rivals = h('ul', { class: 'kt-rivals', 'aria-label': 'Lawan' }), board = h('table', { class: 'kt-departures' }), putRivals = keyed(rivals), body = h('tbody'), putBoard = keyed(body);
  board.append(h('caption', {}, 'Kereta berikutnya'), body);
  const placeName = h('strong'), placeKanji = h('span', { lang: 'ja' }), where = h('small'), place = h('p', { class: 'kt-place' }, placeName, placeKanji, where);
  return {
    rivals, board, place,
    update(v: PlayView): void {
      show(rivals, v.rivals.length > 0);
      putRivals(JSON.stringify(v.rivals), () => v.rivals.map((r) => h('li', { '--line': r.color }, h('b', {}, r.label), h('span', {}, r.stationName), h('small', {}, r.status))));
      const rows = v.waiting && !v.riding ? v.departures.slice(0, WAIT_ROWS) : [];
      show(board, rows.length > 0);
      putBoard(JSON.stringify(rows), () => rows.map((d) => h('tr', {}, h('td', {}, h('b', {}, d.time)), h('td', {}, badge(d.letter, d.color)), h('td', {}, `${kindLabel(d.kind)} arah ${d.toward}`), h('td', {}, `Peron ${d.trackNumber}`), h('td', {}, d.note))));
      show(place, !v.riding);
      setText(placeName, v.place); setText(placeKanji, v.placeKanji); setText(where, WHERE[v.where]);
    },
  };
}

function toolbar(actions: Actions) {
  const tool = (glyph: IconName, name: string, key: string | null, run: () => void) => h('button', { type: 'button', class: 'kt-tool', 'aria-label': name, title: key ? `${name} (${key})` : name, click: run }, icon(glyph), key && h('kbd', {}, key));
  const phone = tool('hp', 'Buka HP', 'M', () => actions.openPhone(true)), top = tool('atas', 'Lihat dari atas', 'V', () => actions.toggleTop()), sound = tool('suara', 'Matikan suara', null, () => actions.mute());
  return {
    phone, el: h('div', { class: 'kt-tools' }, phone, top, sound),
    update(v: PlayView): void {
      setAttr(top, 'aria-pressed', String(v.topView));
      setAttr(sound, 'aria-label', v.muted ? 'Nyalakan suara' : 'Matikan suara');
      setIcon(sound, v.muted ? 'bisu' : 'suara');
    },
  };
}

function actionBar(actions: Actions) {
  const label = h('span'), main = h('button', { type: 'button', class: 'kt-go kt-primary', click: () => actions.primary() }, h('kbd', {}, 'E'), label);
  const wait = h('button', { type: 'button', class: 'kt-plain', click: () => actions.wait() }), run = runButton(actions);
  const stamina = h('div', { class: 'kt-stamina', role: 'meter', 'aria-label': 'Tenaga', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i')), tired = h('span');
  stamina.append(tired);
  return {
    el: h('div', { class: 'kt-actions' }, stamina, wait, main, run.button), release: run.release,
    update(v: PlayView): void {
      const energy = Math.min(1, Math.max(0, v.stamina));
      show(main, v.primary !== null);
      if (v.primary !== null) setText(label, v.primary);
      show(wait, v.canWait || v.waiting);
      setText(wait, v.waiting ? 'Berhenti menunggu' : 'Tunggu');
      show(run.button, !v.riding);
      show(stamina, !v.riding && (energy < 0.995 || v.exhausted));
      setVar(stamina, '--fill', energy.toFixed(2));
      setAttr(stamina, 'aria-valuenow', String(Math.round(energy * 100)));
      setAttr(stamina, 'data-tired', v.exhausted ? '' : null);
      setText(tired, v.exhausted ? 'Ngos-ngosan' : '');
    },
  };
}

export function createPlay(actions: Actions): PlayScreen {
  const dest = destination(), step = stepSign(), side = sideBlocks(), tools = toolbar(actions), bar = actionBar(actions), ride = createRide(actions);
  const time = h('b'), fast = h('small', {}, 'waktu dipercepat'), notice = h('p', { class: 'kt-notice', role: 'alert', hidden: true });
  const el = h('div', { class: 'kt-play' }, dest.el, h('div', { class: 'kt-center' }, step.el, notice), h('p', { class: 'kt-clock', 'aria-label': 'Jam' }, time, fast), tools.el, side.place, side.rivals,
    h('div', { class: 'kt-bottom' }, side.board, ride.el, bar.el));
  // Klik mouse tidak mencuri fokus, supaya Spasi/Enter setelahnya tetap milik game.
  el.addEventListener('mousedown', (e) => e.preventDefault());
  return {
    el, phoneButton: tools.phone,
    stop: bar.release,
    update(v) {
      dest.update(v); step.update(v); side.update(v); tools.update(v); bar.update(v); ride.update(v.riding);
      setText(time, clock(v.time));
      setAttr(fast, 'data-on', v.speed > NORMAL_SPEED ? '' : null);
      show(notice, v.notice !== null);
      if (v.notice !== null) setText(notice, v.notice);
      setAttr(el, 'data-riding', v.riding ? '' : null);
    },
  };
}
