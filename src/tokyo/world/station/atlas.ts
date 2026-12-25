import * as THREE from 'three';
import type { UV } from './batch.ts';

export type Ctx = CanvasRenderingContext2D;
export type Draw = (c: Ctx, w: number, h: number) => void;
interface Item { readonly key: string; readonly w: number; readonly h: number; readonly draw: Draw }
const SIZE = 2048, PAD = 4;

export const FONT = '"Yu Gothic UI", "Noto Sans JP", "Hiragino Sans", Meiryo, sans-serif';

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia');
  return { canvas, ctx };
}

export function toTexture(canvas: HTMLCanvasElement, isRepeating = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (isRepeating) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export interface Atlas { readonly texture: THREE.CanvasTexture; readonly white: UV; uv(key: string): UV }

/** Semua papan, iklan, dan muka toko dalam satu tekstur. Dipesan dulu, lalu dikemas menurut tinggi. */
export function packAtlas(items: readonly Item[]): Atlas {
  const spots = new Map<string, readonly [number, number, number, number]>();
  let x = 32, y = 0, shelf = 32;
  for (const it of [...items].sort((a, b) => b.h - a.h)) {
    if (x + it.w + PAD > SIZE) { x = 0; y += shelf; shelf = 0; }
    spots.set(it.key, [x, y, it.w, it.h]);
    x += it.w + PAD; shelf = Math.max(shelf, it.h + PAD);
  }
  const height = y + shelf <= 1024 ? 1024 : y + shelf <= 2048 ? 2048 : 4096;
  const { canvas, ctx } = makeCanvas(SIZE, height);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 28, 28);
  for (const it of items) {
    const [sx, sy] = spots.get(it.key)!;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath(); ctx.rect(0, 0, it.w, it.h); ctx.clip();
    it.draw(ctx, it.w, it.h);
    ctx.restore();
  }
  return {
    texture: toTexture(canvas),
    white: [10 / SIZE, 1 - 14 / height, 14 / SIZE, 1 - 10 / height],
    uv(key) {
      const s = spots.get(key);
      if (!s) throw new Error(`Gambar atlas tidak ada: ${key}`);
      return [(s[0] + 0.5) / SIZE, 1 - (s[1] + s[3] - 0.5) / height, (s[0] + s[2] - 0.5) / SIZE, 1 - (s[1] + 0.5) / height];
    },
  };
}

export class AtlasOrder {
  private readonly items = new Map<string, Item>();
  add(key: string, w: number, h: number, draw: Draw): void { if (!this.items.has(key)) this.items.set(key, { key, w, h, draw }); }
  pack(): Atlas { return packAtlas([...this.items.values()]); }
}

// ---- alat gambar kecil ----
export function fill(c: Ctx, color: string, x: number, y: number, w: number, h: number, r = 0): void {
  c.fillStyle = color;
  if (r === 0) { c.fillRect(x, y, w, h); return; }
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
}
export function text(c: Ctx, s: string, x: number, y: number, px: number, color: string, o: { align?: CanvasTextAlign; max?: number; weight?: number } = {}): void {
  c.font = `${o.weight ?? 700} ${px}px ${FONT}`;
  c.textAlign = o.align ?? 'left'; c.textBaseline = 'middle'; c.fillStyle = color;
  c.fillText(s, x, y, o.max);
}
export function ring(c: Ctx, letter: string, color: string, x: number, y: number, r: number): void {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
  c.lineWidth = r * 0.3; c.strokeStyle = color;
  c.beginPath(); c.arc(x, y, r * 0.84, 0, Math.PI * 2); c.stroke();
  text(c, letter, x, y + r * 0.06, r * (letter.length > 1 ? 0.78 : 1.05), '#10182e', { align: 'center', weight: 800 });
}
