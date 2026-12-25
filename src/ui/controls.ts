import type { Input } from '../core/night.ts';
import type { Point } from '../core/layout.ts';
import { screenToWorld } from '../world/world.ts';

type Action = NonNullable<Input['action']>;
const DIRECTIONS: Readonly<Record<string, readonly [number, number]>> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};

export interface Handlers { primary(): void; map(): void; sit(): void }

export function createControls(runButton: HTMLElement, handlers: Handlers) {
  const held = new Set<string>();
  let runHeld = false;
  let pending: { action?: Action; target?: Point } = {};
  const KEYS: Readonly<Record<string, () => void>> = { KeyE: handlers.primary, KeyM: handlers.map, KeyT: handlers.sit };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code in DIRECTIONS || event.code.startsWith('Shift')) {
      held.add(event.code);
      if (event.code.startsWith('Arrow')) event.preventDefault();
    } else if (!event.repeat) KEYS[event.code]?.();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  const release = () => { held.clear(); runHeld = false; };
  window.addEventListener('blur', release);
  runButton.addEventListener('pointerdown', (event) => { runHeld = true; runButton.setPointerCapture(event.pointerId); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) runButton.addEventListener(type, () => { runHeld = false; });

  return {
    queue(next: { action?: Action; target?: Point }): void { pending = { ...pending, ...next }; },
    clear(): void { pending = {}; release(); },
    /** Aksi sekali tekan hanya ikut di langkah pertama. */
    take(): Input {
      const [right, up] = [...held].reduce(([r, u], code) => { const d = DIRECTIONS[code]; return d ? [r + d[0], u + d[1]] : [r, u]; }, [0, 0] as [number, number]);
      const input: Input = { move: screenToWorld(right, up), run: runHeld || held.has('ShiftLeft') || held.has('ShiftRight'), ...pending };
      pending = {};
      return input;
    },
  };
}
