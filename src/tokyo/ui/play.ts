import type { Actions, PlayView, Step } from './model.ts';
import { reducedMotion } from '../game/setelan.ts';
import { clock, h, keyed, setAttr, setText, setVar, show } from './dom.ts';
import { type ALAT, gambarAlat, gambarTanda, sisaWaktu, tandaUntuk } from './gambar.ts';
import { createRide } from './ride.ts';

export interface PlayScreen { readonly el: HTMLElement; readonly phoneButton: HTMLElement; readonly songSlot: HTMLElement; update(v: PlayView): void; }

const NORMAL_SPEED = 5, LATE_SOON = 180;
const WHERE = { aula: 'aula stasiun', peron: 'di peron', kereta: 'di kereta' } as const;

/** Karcis ringkas: jam, sisa waktu, dan tujuan. Tenaga dan tanda waktu dipercepat menggantung di bawahnya. */
function ticket() {
  const time = h('b'), margin = h('strong', { class: 'kt-margin' }), target = h('b'), name = h('strong'), kanji = h('span', { lang: 'ja', 'aria-hidden': 'true' }), deadline = h('p', { class: 'kt-deadline' });
  const track = h('div', { class: 'kt-track', 'aria-hidden': 'true' }, h('i'), h('i'));
  const meter = h('i', { role: 'meter', 'aria-label': 'Tenaga', 'aria-valuemin': 0, 'aria-valuemax': 100 }), energyText = h('span', { 'aria-hidden': 'true' });
  const stamina = h('div', { class: 'kt-stamina' }, h('span', { 'aria-hidden': 'true' }, 'Tenaga'), meter, energyText), fast = h('p', { class: 'kt-fast' }, 'waktu dipercepat');
  const dest = h('section', { class: 'kt-dest kt-panel', 'aria-label': 'Tujuan' }, h('p', { class: 'kt-clock', 'aria-label': 'Jam' }, time), h('p', { class: 'kt-target' }, margin, h('span', {}, 'Janji ', target)), track, h('p', { class: 'kt-dest-name' }, h('small', {}, 'ke'), name, kanji), deadline);
  return {
    el: h('div', { class: 'kt-tiket' }, dest, h('div', { class: 'kt-tabs' }, stamina, fast)),
    update(v: PlayView): void {
      const { trip } = v, left = trip.target - v.time, energy = Math.round(Math.min(1, Math.max(0, v.stamina)) * 100);
      setText(time, clock(v.time)); setText(name, trip.to.name); setText(kanji, trip.to.kanji); setText(target, clock(trip.target));
      setText(margin, sisaWaktu(left));
      setAttr(margin, 'data-state', left < 0 ? 'lewat' : left < LATE_SOON ? 'mepet' : null);
      setVar(track, '--lewat', Math.min(1, Math.max(0, (v.time - trip.start) / (trip.target - trip.start))).toFixed(2));
      show(deadline, trip.deadline !== null);
      if (trip.deadline !== null) setText(deadline, `Paling telat berangkat ${clock(trip.deadline)}`);
      show(stamina, v.riding === null && (energy < 100 || v.exhausted));
      setVar(meter, '--isi', `${energy}%`);
      setAttr(meter, 'aria-valuenow', String(energy));
      setAttr(stamina, 'data-tired', v.exhausted ? '' : null);
      setText(energyText, v.exhausted ? 'Ngos-ngosan' : `${energy}%`);
      show(fast, v.speed > NORMAL_SPEED);
    },
  };
}

/** Petunjuk baru: pintu di jendela menutup lalu membuka, tulisannya masuk dari bawah. */
function turnOver(window: HTMLElement, words: HTMLElement): void {
  if (reducedMotion()) return;
  for (const pseudoElement of ['::before', '::after']) window.animate({ scale: ['0 1', '1 1', '1 1', '0 1'], offset: [0, 0.4, 0.6, 1] }, { duration: 260, pseudoElement });
  words.animate({ translate: ['0 14px', '0 0'], opacity: [0, 1] }, { duration: 260, easing: 'cubic-bezier(.3, .8, .3, 1)' });
}

function guidePanel() {
  const mark = h('span', { class: 'kt-badge' }), text = h('strong'), detail = h('span'), window = h('div', { class: 'kt-jendela', 'aria-hidden': 'true' }), words = h('div', {}, text, h('p', {}, mark, detail)), putSign = keyed(window);
  const step = h('section', { class: 'kt-step kt-panel', 'aria-atomic': 'true', hidden: true }, window, words);
  const placeKanji = h('b', { lang: 'ja' }), placeName = h('strong'), where = h('small'), place = h('p', { class: 'kt-place' }, placeKanji, placeName, where);
  let last: Step['text'] | null = null;
  return {
    el: h('div', { class: 'kt-guide' }, h('div', { 'aria-live': 'polite' }, step), place),
    update(v: PlayView): void {
      const { step: now } = v;
      show(step, now !== null);
      show(place, !v.riding);
      setText(placeName, v.place); setText(placeKanji, v.placeKanji); setText(where, WHERE[v.where]);
      if (now && now.text !== last) turnOver(window, words);
      last = now?.text ?? null;
      if (!now) return;
      const sign = tandaUntuk(v);
      putSign(sign, () => [gambarTanda(sign)]);
      show(mark, now.letter !== null);
      setText(mark, now.letter ?? '');
      setVar(step, '--line', now.color ?? 'var(--tinta)');
      setText(text, now.text);
      setText(detail, now.detail);
    },
  };
}

function infoBlock() {
  const notice = h('p', { class: 'kt-notice', role: 'alert', hidden: true }), rivals = h('ul', { class: 'kt-rivals', 'aria-label': 'Lawan' }), putRivals = keyed(rivals);
  return {
    el: h('div', { class: 'kt-info' }, notice, rivals),
    update(v: PlayView): void {
      show(notice, v.notice !== null);
      if (v.notice !== null) setText(notice, v.notice);
      show(rivals, v.rivals.length > 0);
      putRivals(JSON.stringify(v.rivals), () => v.rivals.map((r) => h('li', { '--line': r.color }, h('b', {}, r.label), h('span', {}, r.status))));
    },
  };
}

function toolbar(actions: Actions) {
  const tool = (glyph: keyof typeof ALAT, name: string, key: string | null, run: () => void, labelled = false) => {
    const face = h('span', { class: 'kt-face' }, gambarAlat(glyph));
    return { face, button: h('button', { type: 'button', class: 'kt-tool', 'aria-label': name, title: key ? `${name} (${key})` : name, click: run }, (key || labelled) && h('span', { class: 'kt-label', 'aria-hidden': 'true' }, key && h('kbd', {}, key), labelled && name), face) };
  };
  const phone = tool('hp', 'Buka HP', 'M', () => actions.openPhone(true), true), top = tool('atas', 'Lihat dari atas', 'V', () => actions.toggleTop(), true), sound = tool('suara', 'Matikan suara', null, () => actions.mute()), pause = tool('jeda', 'Jeda', 'Esc', () => actions.pause());
  const putSound = keyed(sound.face);
  return {
    phone: phone.button, el: h('div', { class: 'kt-tools' }, h('div', { class: 'kt-look' }, phone.button, top.button), h('div', { class: 'kt-system' }, sound.button, pause.button)),
    update(v: PlayView): void {
      const name = v.muted ? 'Nyalakan suara' : 'Matikan suara';
      setAttr(top.button, 'aria-pressed', String(v.topView));
      setAttr(sound.button, 'aria-label', name); setAttr(sound.button, 'title', name);
      putSound(name, () => [gambarAlat(v.muted ? 'bisu' : 'suara')]);
    },
  };
}

function actionBar(actions: Actions) {
  const label = h('span'), main = h('button', { type: 'button', class: 'kt-primary', click: () => actions.primary() }, h('kbd', {}, 'E'), label);
  const wait = h('button', { type: 'button', class: 'kt-tombol', click: () => actions.wait() }), rest = h('button', { type: 'button', class: 'kt-tombol', click: () => actions.rest() }, 'Waktu normal');
  const spirit = h('p', { class: 'kt-spirit' });
  return {
    el: h('div', { class: 'kt-actions' }, spirit, rest, wait, main),
    update(v: PlayView): void {
      show(main, v.primary !== null);
      if (v.primary !== null) setText(label, v.primary);
      show(wait, v.canWait || v.waiting);
      show(rest, v.waiting);
      setText(wait, v.waiting ? 'Percepat' : 'Tunggu');
      show(spirit, v.spirit > 0);
      setVar(spirit, '--isi', `${Math.round(v.spirit * 100)}%`);
      setText(spirit, `Semangat +${Math.round(v.spirit * 100)}%`);
    },
  };
}

/** Browser hanya membuat "klik" dari jari pertama. Saat jempol kiri menahan analog, tombol dipencet jari kedua.
 *  Panel melodi tidak ikut: ia sudah mendengar pointerdown, jadi klik buatan akan menghitungnya dua kali. */
function secondFinger(el: HTMLElement): void {
  let pressed: { id: number; button: HTMLButtonElement } | null = null;
  const buttonAt = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLButtonElement>('button:not(.kt-song)') : null);
  el.addEventListener('pointerdown', (e) => { const button = buttonAt(e.target); if (e.pointerType === 'touch' && !e.isPrimary && button) pressed = { id: e.pointerId, button }; });
  el.addEventListener('pointercancel', () => { pressed = null; });
  el.addEventListener('pointerup', (e) => {
    if (pressed?.id !== e.pointerId) return;
    const { button } = pressed;
    pressed = null;
    if (buttonAt(document.elementFromPoint(e.clientX, e.clientY)) === button) button.click();
  });
}

export function createPlay(actions: Actions): PlayScreen {
  const trip = ticket(), guide = guidePanel(), info = infoBlock(), tools = toolbar(actions), bar = actionBar(actions), ride = createRide(actions);
  const songSlot = h('div', { class: 'kt-song-slot' });
  const el = h('div', { class: 'kt-play kt-skala' }, guide.el, trip.el, tools.el, info.el, h('div', { class: 'kt-bottom' }, songSlot, ride.el), bar.el);
  // Klik mouse tidak mencuri fokus, supaya Spasi/Enter setelahnya tetap milik game.
  el.addEventListener('mousedown', (e) => e.preventDefault());
  secondFinger(el);
  return {
    el, phoneButton: tools.phone, songSlot,
    update(v) {
      for (const part of [trip, guide, info, tools, bar]) part.update(v);
      ride.update(v.riding, v.pace);
      setAttr(el, 'data-riding', v.riding ? '' : null);
    },
  };
}
