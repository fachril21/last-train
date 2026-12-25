import type { Station } from '../../types.ts';
import { BAY, CORES, ISLANDS, PARKS, RIVERS } from './geography.ts';
import type { LonLat, Projection } from './proj.ts';

export const MASK_EXTENT = 320, MASK_SIZE = 1024;
/** Peta bidang miniatur. Kanal: merah = air, hijau = taman, biru = kepadatan kota. */
export interface CityMask { readonly canvas: HTMLCanvasElement; readonly read: (x: number, z: number) => { water: number; park: number; urban: number } }

export function createMask(stations: readonly Station[], proj: Projection): CityMask {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MASK_SIZE;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('Canvas 2D tidak tersedia');
  const k = MASK_SIZE / MASK_EXTENT, px = (at: LonLat): [number, number] => { const p = proj.at(...at); return [(p.x + MASK_EXTENT / 2) * k, (p.z + MASK_EXTENT / 2) * k]; };
  const metres = (m: number) => (m / proj.metresPerUnit) * k;
  const shape = (pts: readonly LonLat[]) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...px(p)) : c.moveTo(...px(p)))); };
  c.fillStyle = '#000'; c.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
  paintUrban(c, stations, px, metres);
  const water = '#f00';
  c.fillStyle = c.strokeStyle = water; c.lineJoin = c.lineCap = 'round';
  shape(BAY); c.closePath(); c.fill();
  c.fillStyle = '#000060';
  for (const island of ISLANDS) { shape(island); c.closePath(); c.fill(); }
  for (const p of PARKS) {
    const [x, y] = px(p.at), r = metres(p.r);
    if (p.moat) { c.fillStyle = water; c.beginPath(); c.ellipse(x, y, r * 1.32, r * 1.45, 0, 0, 7); c.fill(); }
    c.fillStyle = '#0f0'; c.beginPath(); c.ellipse(x, y, r, r * 1.15, 0.3, 0, 7); c.fill();
  }
  for (const river of RIVERS) { c.lineWidth = metres(river.width * 1.9); c.strokeStyle = '#007000'; if (river.width > 300) { shape(river.path); c.stroke(); } c.lineWidth = metres(river.width); c.strokeStyle = water; shape(river.path); c.stroke(); }
  const data = c.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data;
  return {
    canvas,
    read(x, z) {
      const i = Math.floor((x + MASK_EXTENT / 2) * k), j = Math.floor((z + MASK_EXTENT / 2) * k);
      if (i < 0 || j < 0 || i >= MASK_SIZE || j >= MASK_SIZE) return { water: 0, park: 0, urban: 0 };
      const o = (j * MASK_SIZE + i) * 4;
      return { water: data[o]! / 255, park: data[o + 1]! / 255, urban: data[o + 2]! / 255 };
    },
  };
}

function paintUrban(c: CanvasRenderingContext2D, stations: readonly Station[], px: (at: LonLat) => [number, number], metres: (m: number) => number): void {
  c.globalCompositeOperation = 'lighter';
  const dab = (at: LonLat, r: number, a: number) => {
    const [x, y] = px(at), g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,255,${a})`); g.addColorStop(0.5, `rgba(0,0,255,${a * 0.38})`); g.addColorStop(1, 'rgba(0,0,255,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  dab([139.745, 35.69], metres(24_000), 0.34);
  for (const s of stations) dab([s.lon, s.lat], metres(900 + s.crowd * 900), 0.1 + s.crowd * 0.3);
  for (const s of CORES) dab(s.at, metres(s.r * 1.9), 0.4);
  c.globalCompositeOperation = 'source-over';
}
