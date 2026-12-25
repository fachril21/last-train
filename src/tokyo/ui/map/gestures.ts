/** Geser, cubit, roda mouse, dan tombol panah untuk peta. */
export interface GestureTarget { pan(dx: number, dy: number): void; zoom(factor: number, x: number, y: number): void; zoomCentre(factor: number): void; tap(x: number, y: number): void }

const TAP_SLOP = 7, KEY_PAN = 70, KEY_ZOOM = 1.4, WHEEL_MAX = 120, WHEEL_RATE = 0.0022;

function attachPointers(svg: SVGSVGElement, target: GestureTarget, on: { readonly signal: AbortSignal }): void {
  const fingers = new Map<number, { readonly x: number; readonly y: number }>();
  let travelled = 0;
  const local = (e: MouseEvent) => { const b = svg.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return a && b ? { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  };
  svg.addEventListener('pointerdown', (e) => {
    if (fingers.size === 0) travelled = 0;
    fingers.set(e.pointerId, local(e));
    svg.setPointerCapture(e.pointerId);
  }, on);
  svg.addEventListener('pointermove', (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    const now = local(e), before = spread();
    travelled += Math.hypot(now.x - last.x, now.y - last.y);
    fingers.set(e.pointerId, now);
    const after = spread();
    if (before && after) {
      target.zoom(after.d / before.d, after.x, after.y);
      target.pan(after.x - before.x, after.y - before.y);
    } else target.pan(now.x - last.x, now.y - last.y);
  }, on);
  const lift = (e: PointerEvent) => {
    const p = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (p && e.type === 'pointerup' && fingers.size === 0 && travelled < TAP_SLOP) target.tap(p.x, p.y);
  };
  svg.addEventListener('pointerup', lift, on);
  svg.addEventListener('pointercancel', lift, on);
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    target.zoom(Math.exp(-Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, e.deltaY)) * WHEEL_RATE), p.x, p.y);
  }, { ...on, passive: false });
}

export function attachGestures(svg: SVGSVGElement, target: GestureTarget): () => void {
  const stop = new AbortController(), on = { signal: stop.signal };
  attachPointers(svg, target, on);
  const keys: Readonly<Record<string, () => void>> = {
    ArrowLeft: () => target.pan(KEY_PAN, 0), ArrowRight: () => target.pan(-KEY_PAN, 0), ArrowUp: () => target.pan(0, KEY_PAN), ArrowDown: () => target.pan(0, -KEY_PAN),
    '+': () => target.zoomCentre(KEY_ZOOM), '=': () => target.zoomCentre(KEY_ZOOM), '-': () => target.zoomCentre(1 / KEY_ZOOM),
  };
  svg.addEventListener('keydown', (e) => {
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    e.stopPropagation();
    run();
  }, on);
  return () => stop.abort();
}
