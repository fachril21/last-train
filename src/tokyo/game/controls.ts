import type { Point } from '../types.ts';

const MOVES: Readonly<Record<string, readonly [number, number]>> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const TAP_SLOP = 8, TAP_MS = 350;

export interface Handlers { primary(): void; wait(): void; phone(): void; top(): void; car(delta: 1 | -1): void; escape(): void; tap(x: number, y: number): void; drag(dx: number, dy: number): void }

export function createControls(canvas: HTMLElement, isRiding: () => boolean, h: Handlers) {
  const held = new Set<string>(), KEYS: Readonly<Record<string, () => void>> = { KeyE: h.primary, KeyT: h.wait, Space: h.wait, KeyM: h.phone, KeyV: h.top, Escape: h.escape };
  let runHeld = false, down: { x: number; y: number; at: number; id: number; moved: boolean } | null = null;

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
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
  const release = () => { held.clear(); runHeld = false; down = null; };
  window.addEventListener('blur', release);
  canvas.addEventListener('pointerdown', (e) => { if (e.button === 0 && !down) { down = { x: e.clientX, y: e.clientY, at: performance.now(), id: e.pointerId, moved: false }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < TAP_SLOP) return;
    h.drag(e.clientX - down.x, e.clientY - down.y);
    down = { ...down, x: e.clientX, y: e.clientY, moved: true };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (!down.moved && performance.now() - down.at < TAP_MS) h.tap(e.clientX, e.clientY);
    down = null;
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
  return {
    release,
    setRun(on: boolean): void { runHeld = on; },
    running: (): boolean => runHeld || held.has('ShiftLeft') || held.has('ShiftRight'),
    axes(): { right: number; forward: number } {
      const sum: Point = [...held].reduce((a, code) => { const m = MOVES[code]; return m ? { x: a.x + m[0], z: a.z + m[1] } : a; }, { x: 0, z: 0 });
      return { right: sum.x, forward: sum.z };
    },
  };
}
