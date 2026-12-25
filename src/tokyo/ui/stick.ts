import { h, icon, setVar, show } from './dom.ts';
import { STICK_RADIUS, RUN_AT, type StickState } from '../game/stick.ts';
import './stick.css';

export interface StickView {
  /** Tampilkan analog (diam di pojok kiri bawah sampai disentuh). */
  setVisible(on: boolean): void;
  /** origin null = dilepas. */
  update(origin: { readonly x: number; readonly y: number } | null, dx: number, dy: number, state: StickState): void;
  setTired(on: boolean): void;
  /** Sembunyikan petunjuk saat minigame menempati tempatnya. */
  setQuiet(on: boolean): void;
}

export function createStickView(root: HTMLElement): StickView {
  const knob = h('div', { class: 'kt-stick-knob' }, icon('lari')), hint = h('p', { class: 'kt-stick-hint' }, 'Tarik jauh buat lari');
  const base = h('div', { class: 'kt-stick', 'aria-hidden': 'true', '--r': `${STICK_RADIUS}px`, '--run': `${STICK_RADIUS * RUN_AT}px`, hidden: true }, h('i', { class: 'kt-stick-run' }), h('i', { class: 'kt-stick-base' }), knob, hint);
  root.append(base);
  return {
    setVisible: (on) => show(base, on),
    setQuiet: (on) => { base.toggleAttribute('data-quiet', on); },
    setTired: (on) => { base.toggleAttribute('data-tired', on); },
    update(origin, dx, dy, state) {
      base.toggleAttribute('data-held', origin !== null);
      base.toggleAttribute('data-run', state.run);
      if (state.run) show(hint, false); // sudah paham
      base.style.transform = origin ? `translate(${origin.x}px, ${origin.y}px)` : '';
      const length = Math.hypot(dx, dy), runAt = state.pull > 0 ? length / state.pull : STICK_RADIUS * RUN_AT, scale = length > 0 ? Math.min(1, runAt / length) : 0;
      setVar(base, '--run', `${Math.round(runAt)}px`); // memendek di dekat tepi layar
      knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    },
  };
}
