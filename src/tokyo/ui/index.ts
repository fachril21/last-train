import type { CreateUi } from './model.ts';
import { h, setText, show } from './dom.ts';
import { patternLookup } from './parts.ts';
import { createPhone } from './phone.ts';
import { createPlay } from './play.ts';
import { createResult } from './result.ts';
import { createTitle } from './title.ts';
import './ui.css';

const TOAST_MS = 2800, READ_MS = 65; // per huruf, supaya terjemahan pengumuman sempat dibaca

/** Lapisan UI di atas kanvas 3D. Hanya layar teratas yang menerima fokus dan klik. */
export const createUi: CreateUi = (root, data, actions) => {
  const toastBox = h('p', { class: 'kt-toast', role: 'status', 'data-off': true });
  let toastTimer = 0;
  const toast = (text: string) => {
    setText(toastBox, text);
    delete toastBox.dataset.off;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastBox.dataset.off = ''; }, Math.max(TOAST_MS, text.length * READ_MS));
  };
  const title = createTitle(actions), phone = createPhone(data, actions), play = createPlay(actions), result = createResult(actions, patternLookup(data.lines), toast);
  const screens = [title, play, phone, result], ui = h('div', { class: 'kt-ui' }, ...screens.map((x) => x.el), toastBox);
  for (const x of screens) x.el.hidden = true;
  // Putaran roda dan sentuhan di panel penuh jangan sampai memutar kamera game.
  for (const el of [phone.el, result.el]) for (const type of ['wheel', 'pointerdown', 'touchstart'] as const) el.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  root.append(ui);

  const layer = () => {
    const covered = !phone.el.hidden || !result.el.hidden;
    if (play.el.inert !== covered) play.el.inert = covered;
    if (phone.el.inert === result.el.hidden) phone.el.inert = !result.el.hidden;
  };
  const close = (el: HTMLElement) => { show(el, false); layer(); };

  return {
    showTitle(v) {
      for (const x of [play, phone, result]) show(x.el, false);
      layer();
      title.update(v);
      if (title.el.hidden) { show(title.el, true); title.focus(); }
    },
    showPhone(v) {
      if (!v) {
        const wasOpen = !phone.el.hidden;
        close(phone.el);
        if (wasOpen && !play.el.hidden && result.el.hidden) play.phoneButton.focus({ preventScroll: true });
        return;
      }
      const opening = phone.el.hidden;
      show(title.el, false);
      show(phone.el, true);
      phone.update(v, !play.el.hidden);
      layer();
      if (opening) phone.opened();
    },
    showPlay(v) {
      if (!v) { close(play.el); return; }
      show(title.el, false);
      play.update(v);
      if (play.el.hidden) { show(play.el, true); layer(); }
    },
    showResult(v) {
      if (!v) { close(result.el); return; }
      const opening = result.el.hidden;
      show(title.el, false);
      result.update(v);
      show(result.el, true);
      layer();
      if (opening) result.focus();
    },
    songSlot: play.songSlot,
    toast,
    dispose() { clearTimeout(toastTimer); phone.dispose(); ui.remove(); },
  };
};
