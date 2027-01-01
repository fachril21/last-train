import type { Point } from '../types.ts';
import { STICK_IDLE, type StickState, inStickZone, readStick, runDistance, stickOrigin } from './stick.ts';

const MOVES: Readonly<Record<string, readonly [number, number]>> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const TAP_SLOP = 8, TAP_MS = 350;

export interface Handlers { primary(): void; wait(): void; beat(): void; skip(): void; phone(): void; top(): void; car(delta: 1 | -1): void; escape(): void; tap(x: number, y: number): void; drag(dx: number, dy: number): void; stick(origin: { x: number; y: number } | null, dx: number, dy: number, state: StickState): void }
interface Finger { readonly x: number; readonly y: number; readonly at: number; readonly id: number; readonly moved: boolean }

/** isCovered: jeda atau pengaturan terbuka. Tombol keyboard milik menunya, kecuali Escape. */
export function createControls(canvas: HTMLElement, isRiding: () => boolean, isCovered: () => boolean, h: Handlers) {
  const held = new Set<string>(), KEYS: Readonly<Record<string, () => void>> = { KeyE: h.primary, KeyT: h.wait, Space: h.beat, KeyM: h.phone, KeyV: h.top, KeyN: h.skip, Escape: h.escape };
  // Dua jari terpisah: satu di analog (kiri), satu memutar kamera.
  let down: Finger | null = null, thumb: { x: number; y: number; id: number } | null = null, stick: StickState = STICK_IDLE;
  const dropStick = () => { if (!thumb) return; thumb = null; stick = STICK_IDLE; h.stick(null, 0, 0, stick); };

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.code !== 'Escape' && isCovered())) return;
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.code === 'Space' && onButton) return; // spasi pada tombol = klik tombol
    if (e.code in MOVES || e.code.startsWith('Shift')) {
      if (isRiding() && !e.repeat && MOVES[e.code]?.[0]) h.car(MOVES[e.code]![0] as 1 | -1);
      held.add(e.code);
      if (e.code.startsWith('Arrow') && !onButton) e.preventDefault();
    } else if (KEYS[e.code]) {
      if (e.code === 'Space') e.preventDefault();
      if (!e.repeat) KEYS[e.code]!();
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  const release = () => { held.clear(); down = null; dropStick(); };
  window.addEventListener('blur', release);
  screen.orientation?.addEventListener('change', dropStick); // titik pusatnya milik posisi layar yang lama
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (e.pointerType === 'touch' && !thumb && !isRiding() && inStickZone(e.clientX, e.clientY, innerWidth, innerHeight)) {
      thumb = { ...stickOrigin(e.clientX, e.clientY, innerWidth, innerHeight), id: e.pointerId };
      h.stick(thumb, 0, 0, stick);
    } else if (!down) down = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId, moved: false };
    else return;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (thumb?.id === e.pointerId) {
      const dx = e.clientX - thumb.x, dy = e.clientY - thumb.y;
      stick = readStick(dx, dy, stick.run, runDistance({ x: thumb.x, z: thumb.y }, dx, dy, { w: innerWidth, h: innerHeight }));
      h.stick(thumb, dx, dy, stick);
      return;
    }
    if (!down || e.pointerId !== down.id) return;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < TAP_SLOP) return;
    h.drag(e.clientX - down.x, e.clientY - down.y);
    down = { ...down, x: e.clientX, y: e.clientY, moved: true };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (thumb?.id === e.pointerId) { dropStick(); return; }
    if (!down || e.pointerId !== down.id) return;
    // Di layar sentuh karakter hanya digerakkan analog; ketuk lantai khusus mouse.
    if (!down.moved && e.pointerType !== 'touch' && performance.now() - down.at < TAP_MS) h.tap(e.clientX, e.clientY);
    down = null;
  });
  canvas.addEventListener('pointercancel', (e) => { if (thumb?.id === e.pointerId) dropStick(); else if (down?.id === e.pointerId) down = null; });
  return {
    release, dropStick,
    running: (): boolean => stick.run || held.has('ShiftLeft') || held.has('ShiftRight'),
    axes(): { right: number; forward: number } {
      const sum: Point = [...held].reduce((a, code) => { const m = MOVES[code]; return m ? { x: a.x + m[0], z: a.z + m[1] } : a; }, { x: 0, z: 0 });
      return { right: sum.x + stick.right, forward: sum.z + stick.forward };
    },
  };
}
