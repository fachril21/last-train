import type { CreateUi } from './model.ts';
import { h, setText, show } from './dom.ts';
import { patternLookup } from './parts.ts';
import { onSettings, reducedMotion } from '../game/setelan.ts';
import { createPause } from './jeda.ts';
import { createSettings, menuKeys } from './pengaturan.ts';
import { createPhone } from './phone.ts';
import { createPlay } from './play.ts';
import { createResult } from './result.ts';
import { createTitle } from './title.ts';
import './ui.css';
import './title.css';
import './phone.css';
import './play.css';
import './result.css';
import './karcis.css';

const TOAST_MS = 2800, READ_MS = 65; // per huruf, supaya terjemahan pengumuman sempat dibaca

/** Lapisan UI di atas kanvas 3D. Hanya layar teratas yang menerima fokus dan klik. */
export const createUi: CreateUi = (root, data, actions) => {
  const toastBox = h('p', { class: 'kt-toast', role: 'status', 'data-off': true });
  let toastTimer = 0, toastEnd = 0, toastLeft = 0; // toastLeft: sisa waktu baca yang ditahan selama jeda
  const keepToast = (ms: number) => { toastEnd = performance.now() + ms; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toastBox.dataset.off = ''; }, ms); };
  const toast = (text: string) => {
    setText(toastBox, text);
    delete toastBox.dataset.off;
    keepToast(Math.max(TOAST_MS, text.length * READ_MS));
  };
  const settings = createSettings(() => closeSettings()), pause = createPause(actions, () => openSettings());
  const title = createTitle(actions, () => { actions.unlockSound(); openSettings(); }), phone = createPhone(data, actions), play = createPlay(actions), result = createResult(actions, patternLookup(data.lines), toast);
  const screens = [title, play, phone, result], ui = h('div', { class: 'kt-ui' }, ...screens.map((x) => x.el), toastBox, pause.el, settings.el);
  for (const x of [...screens, pause, settings]) x.el.hidden = true;
  // Putaran roda dan sentuhan di panel penuh jangan sampai memutar kamera game.
  for (const el of [phone.el, result.el]) for (const type of ['wheel', 'pointerdown', 'touchstart'] as const) el.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  root.append(ui);

  const isCovered = () => !pause.el.hidden || !settings.el.hidden;
  const layer = () => {
    const menu = isCovered(), covered = menu || !phone.el.hidden || !result.el.hidden;
    if (play.el.inert !== covered) play.el.inert = covered;
    if (title.el.inert !== menu) title.el.inert = menu;
    if (phone.el.inert === result.el.hidden) phone.el.inert = !result.el.hidden;
  };
  const close = (el: HTMLElement) => { show(el, false); layer(); };

  // Pengaturan menggantikan layar di bawahnya, lalu fokus pulang ke tombol yang membukanya.
  let opener: HTMLElement | null = null, pausedUnder = false;
  function openSettings(): void {
    opener = document.activeElement as HTMLElement | null;
    pausedUnder = !pause.el.hidden;
    show(pause.el, false); show(settings.el, true); layer();
    settings.focus();
  }
  function closeSettings(): void {
    show(settings.el, false); show(pause.el, pausedUnder); layer();
    opener?.focus({ preventScroll: true });
  }
  const onKey = (e: KeyboardEvent) => { if (isCovered()) menuKeys(settings.el.hidden ? pause.el : settings.el, e); };
  addEventListener('keydown', onKey);
  // Enter yang masih ditahan dari layar sebelumnya jangan memencet tombol layar berikutnya.
  const onHeld = (e: KeyboardEvent) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); };
  addEventListener('keydown', onHeld, true);
  onSettings(() => document.documentElement.toggleAttribute('data-kurangi-gerak', reducedMotion()));

  return {
    showPause(v) {
      show(settings.el, false); show(pause.el, v !== null); layer();
      if (v) { toastLeft = 'off' in toastBox.dataset ? 0 : toastEnd - performance.now(); clearTimeout(toastTimer); pause.open(v); pause.focus(); }
      else if (toastLeft > 0) { keepToast(toastLeft); toastLeft = 0; }
    },
    get covered() { return isCovered(); },
    back() { if (settings.el.hidden) return !pause.el.hidden && pause.back(); closeSettings(); return true; },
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
    dispose() { clearTimeout(toastTimer); removeEventListener('keydown', onKey); removeEventListener('keydown', onHeld, true); phone.dispose(); ui.remove(); },
  };
};
