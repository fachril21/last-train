import { reducedMotion } from '../../game/setelan.ts';
import type { Pt } from './geometry.ts';

/** Kamera peta: geser, zoom, dan luncuran ke sekumpulan titik. */
export interface View { readonly k: number; readonly x: number; readonly y: number }
export interface Size { readonly w: number; readonly h: number }

const FIT_MS = 320, MAX_SCALE = 260, TOOLS_ROOM = 64;
const ease = (t: number) => 1 - (1 - t) ** 3;

export function fitView(points: readonly Pt[], size: Size, cap: number): View | null {
  if (points.length === 0 || size.w === 0) return null;
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const h = size.h - TOOLS_ROOM; // baris tombol di bawah tidak boleh menutupi posisi dan tujuan
  const padX = Math.min(120, size.w * 0.27), padY = Math.min(80, Math.max(48, h * 0.2)); // papan nama melebar ke dua sisi titiknya
  const k = Math.min(cap, (size.w - padX * 2) / Math.max(0.5, x1 - x0), (h - padY * 2) / Math.max(0.5, y1 - y0));
  return { k, x: size.w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
}

export class MapCamera {
  view: View = { k: 0, x: 0, y: 0 };
  size: Size = { w: 0, h: 0 };
  minScale = 1;
  private tween = 0;
  private frame = 0;
  constructor(private readonly paint: (view: View) => void) {}

  set(view: View): void {
    this.view = view;
    if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.paint(this.view); });
  }
  pan(dx: number, dy: number): void {
    cancelAnimationFrame(this.tween);
    this.set({ ...this.view, x: this.view.x + dx, y: this.view.y + dy });
  }
  zoom(factor: number, px = this.size.w / 2, py = this.size.h / 2): void {
    cancelAnimationFrame(this.tween);
    const { k, x, y } = this.view, next = Math.min(MAX_SCALE, Math.max(this.minScale, k * factor)), f = next / (k || 1);
    this.set({ k: next, x: px - (px - x) * f, y: py - (py - y) * f });
  }
  /** Titik tengah layar bergerak lurus di ruang peta, jadi tidak terasa melompat. */
  glide(to: View): void {
    cancelAnimationFrame(this.tween);
    if (reducedMotion() || this.view.k === 0) { this.set(to); return; }
    const from = this.view, began = performance.now(), cx = this.size.w / 2, cy = this.size.h / 2;
    const tick = (now: number) => {
      const t = ease(Math.min(1, Math.max(0, now - began) / FIT_MS)), k = from.k * (to.k / from.k) ** t;
      const mx = ((cx - from.x) / from.k) * (1 - t) + ((cx - to.x) / to.k) * t, my = ((cy - from.y) / from.k) * (1 - t) + ((cy - to.y) / to.k) * t;
      this.set({ k, x: cx - mx * k, y: cy - my * k });
      if (t < 1) this.tween = requestAnimationFrame(tick);
    };
    this.tween = requestAnimationFrame(tick);
  }
  dispose(): void {
    cancelAnimationFrame(this.tween);
    cancelAnimationFrame(this.frame);
  }
}
