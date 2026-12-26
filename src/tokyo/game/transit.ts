import type { Point } from '../types.ts';

const PACE = 4.2, MAX_SECONDS = 1.6; // meter per detik nyata

/** Langkah lewat pintu kereta. Murni tampilan: aturan game sudah menganggap pemain di tempat baru. Titik = [melintang, sepanjang kereta]. */
export class Transit {
  private t = 0;
  private readonly seconds: number;
  readonly kind: 'naik' | 'turun';
  private readonly path: readonly [Point, Point, Point, Point];

  constructor(kind: 'naik' | 'turun', path: readonly [Point, Point, Point, Point]) {
    this.kind = kind;
    this.path = path;
    this.seconds = Math.min(MAX_SECONDS, length(path) / PACE);
  }

  /** null = selesai. `end` boleh bergerak: saat turun, pemain sudah bisa berjalan. */
  advance(dt: number, end: Point): (Point & { heading: number }) | null {
    this.t += dt;
    if (this.t >= this.seconds) return null;
    const points = [...this.path.slice(0, 3), end];
    let left = length(points) * (this.t / this.seconds);
    for (let i = 0; i < 3; i++) {
      const a = points[i]!, b = points[i + 1]!, d = Math.hypot(b.x - a.x, b.z - a.z);
      if (left > d && i < 2) { left -= d; continue; }
      const k = d > 0 ? Math.min(1, left / d) : 1;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    return null;
  }
}
const length = (p: readonly Point[]) => p.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - p[i]!.x, b.z - p[i]!.z), 0);
