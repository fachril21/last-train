import * as THREE from 'three';
import { mulberry32, type Rng } from '../../core/rng.ts';
import { makeCanvas, toTexture, type Ctx } from './atlas.ts';

/** Ciri khas satu stasiun: warna aksen, pola lantai, pola dinding, gaya plafon. */
export interface Theme {
  readonly accent: string; readonly accentDeep: string; readonly wall: string; readonly wallAlt: string; readonly floorA: string; readonly floorB: string;
  readonly wood: string; readonly floorPattern: number; readonly wallPattern: number; readonly ceiling: 'panel' | 'kisi';
}
const FLOORS = [['#cfc8ba', '#b9b1a3'], ['#c3cad2', '#a9b3bf'], ['#d3c4b2', '#bda78f'], ['#bfc9c2', '#a4b3aa']] as const;
const WALLS = ['#efe9dc', '#e6ecef', '#f1e4d6', '#e3ebe2'] as const;
const WOODS = ['#a8713f', '#8c5a36', '#c08a52'] as const;
const pick = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length) % list.length]!;

export function themeOf(seed: number): Theme {
  const rng = mulberry32(seed ^ 0x51a7);
  const hue = Math.floor(rng() * 360), floor = pick(FLOORS, rng());
  const css = (s: number, l: number, h = hue) => `#${new THREE.Color().setHSL(h / 360, s, l, THREE.SRGBColorSpace).getHexString()}`;
  return {
    accent: css(0.62, 0.5), accentDeep: css(0.55, 0.27), wall: pick(WALLS, rng()), wallAlt: css(0.3, 0.78), floorA: floor[0], floorB: floor[1],
    wood: pick(WOODS, rng()), floorPattern: Math.floor(rng() * 4), wallPattern: Math.floor(rng() * 4), ceiling: rng() < 0.5 ? 'panel' : 'kisi',
  };
}

function shadeTile(c: Ctx, color: string, x: number, y: number, w: number, h: number, rng: Rng): void {
  c.fillStyle = color; c.fillRect(x, y, w, h);
  const v = (rng() - 0.5) * 0.1;
  c.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(x, y, w, 1.5);
  c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(x, y + h - 1.5, w, 1.5);
}

const FLOOR_PX = 1024;
/** Ubin lantai 4 x 4 m, sambungan rapi di keempat sisi. */
export function floorTexture(t: Theme, seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(FLOOR_PX, FLOOR_PX), rng = mulberry32(seed ^ 0xf100);
  const n = 8, s = FLOOR_PX / n;
  ctx.fillStyle = '#85807a'; ctx.fillRect(0, 0, FLOOR_PX, FLOOR_PX);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const isAlt = [(i + j) % 2 === 0, j % 4 === 0, i % 4 === 0 || j % 4 === 0, (i % 4 < 2) === (j % 4 < 2)][t.floorPattern]!;
    shadeTile(ctx, isAlt ? t.floorB : t.floorA, i * s + 1, j * s + 1, s - 2, s - 2, rng);
  }
  ctx.fillStyle = t.accent; ctx.globalAlpha = 0.55;
  for (let j = 0; j < n; j += 4) for (let i = 0; i < n; i += 4) {
    ctx.save(); ctx.translate((i + 2) * s, (j + 2) * s); ctx.rotate(t.floorPattern % 2 ? Math.PI / 4 : 0); ctx.fillRect(-s * 0.16, -s * 0.16, s * 0.32, s * 0.32); ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 2600; i++) { // bintik teraso
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(40,36,48,.16)';
    ctx.fillRect(rng() * FLOOR_PX, rng() * FLOOR_PX, 1 + rng() * 3, 1 + rng() * 2);
  }
  return toTexture(canvas, true);
}

/** Ubin dinding 2 x 2 m. */
export function wallTexture(t: Theme, seed: number): THREE.CanvasTexture {
  const size = 512, { canvas, ctx } = makeCanvas(size, size), rng = mulberry32(seed ^ 0xa11);
  ctx.fillStyle = '#a9a49c'; ctx.fillRect(0, 0, size, size);
  const [tw, th] = ([[64, 32], [32, 64], [32, 32], [128, 64]] as const)[t.wallPattern]!;
  for (let j = 0; j * th < size; j++) for (let i = -1; i * tw < size; i++) {
    const shift = t.wallPattern === 0 || t.wallPattern === 3 ? (j % 2) * tw / 2 : 0;
    const isAlt = t.wallPattern === 2 ? (i + j * 3 + 8) % 7 === 0 : rng() < 0.07;
    shadeTile(ctx, isAlt ? t.wallAlt : t.wall, i * tw + shift + 1, j * th + 1, tw - 2, th - 2, rng);
  }
  return toTexture(canvas, true);
}

/** Ubin pemandu: u 0-0.5 garis (jalan), u 0.5-1 titik (awas). Berulang di v tiap 0.4 m. */
export function tactileTexture(): THREE.CanvasTexture {
  const s = 128, { canvas, ctx } = makeCanvas(s * 2, s);
  ctx.fillStyle = '#e9b81f'; ctx.fillRect(0, 0, s * 2, s);
  for (let i = 0; i < 4; i++) {
    const x = 16 + i * 32;
    ctx.fillStyle = '#a87c0c'; ctx.beginPath(); ctx.roundRect(x - 6, 7, 16, s - 12, 8); ctx.fill();
    ctx.fillStyle = '#ffdb55'; ctx.beginPath(); ctx.roundRect(x - 8, 4, 15, s - 12, 8); ctx.fill();
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = '#a87c0c'; ctx.beginPath(); ctx.arc(s + x + 2, 19 + j * 32, 10, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffdb55'; ctx.beginPath(); ctx.arc(s + x, 16 + j * 32, 9, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(80,60,10,.5)'; ctx.fillRect(0, 0, s * 2, 2);
  return toTexture(canvas, true);
}
