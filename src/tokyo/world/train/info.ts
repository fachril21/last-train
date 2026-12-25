import * as THREE from 'three';
import { CARS, CAR_LENGTH, DOOR_OFFSETS, type Kind } from '../../types.ts';
import { Mesher, type Paint, type V3 } from './builder.ts';
import { facePoint, HALF } from './front.ts';
import { IN } from './interior.ts';
import { canvasTexture, context } from './materials.ts';

const W = 1024, H = 512, FONT = '"Yu Gothic UI", "Noto Sans JP", "Segoe UI", sans-serif';
const uv = (x0: number, y0: number, x1: number, y1: number) => [x0 / W, 1 - y1 / H, x1 / W, 1 - y1 / H, x1 / W, 1 - y0 / H, x0 / W, 1 - y0 / H];
const DEST = uv(0, 0, 512, 128), NEXT = uv(0, 128, 1024, 288), ROUND = uv(0, 296, 208, 504);
const NUMBERS = [0, 1, 2, 3].map((i) => uv(216 + i * 112, 296, 216 + (i + 1) * 112, 408));
const FULL: Paint = { color: 0xffffff };

/** Papan tujuan muka dan samping, lambang jalur, nomor gerbong. */
export function buildInfoOuter(kind: Kind): Mesher {
  const m = new Mesher();
  for (const back of [false, true]) {
    m.at(0).turn(back);
    const face = (u: number, y0: number, y1: number, map: number[]) => {
      const p = (a: number, y: number): V3 => facePoint(kind, a, y, 0.03);
      const N = 6, [ua, va, ub, , , vb] = map as [number, number, number, number, number, number];
      for (let i = 0; i < N; i++) { // dipecah supaya mengikuti lengkung muka
        const f = i / N, h = (i + 1) / N, uf = u - 2 * u * f, uh = u - 2 * u * h, tf = ua + (ub - ua) * f, th = ua + (ub - ua) * h;
        m.quad(p(uf, y0), p(uh, y0), p(uh, y1), p(uf, y1), FULL, [tf, va, th, va, th, vb, tf, vb]);
      }
    };
    face(0.42, 2.24, 2.56, DEST);
    face(0.15, kind === 'lokal' ? 0.4 : 0.47, kind === 'lokal' ? 0.83 : 0.87, ROUND);
  }
  m.turn(false);
  for (let car = 0; car < CARS; car++) for (const s of [-1, 1]) {
    m.at(car * CAR_LENGTH);
    side(m, s, 5.03, 5.97, 2.05, 2.285, DEST);
    side(m, s, 1.76, 2.16, 1.12, 1.52, ROUND); side(m, s, 13.84, 14.24, 1.12, 1.52, ROUND);
    side(m, s, 1.84, 2.08, 0.9, 1.1, NUMBERS[car]!); side(m, s, 13.92, 14.16, 0.9, 1.1, NUMBERS[car]!);
  }
  return m;
}
function side(m: Mesher, s: number, z0: number, z1: number, y0: number, y1: number, map: number[]): void {
  const x = s * (HALF + 0.024);
  if (s > 0) m.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], FULL, map);
  else m.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], FULL, map);
}
/** Layar pemberhentian berikutnya di atas tiap pintu + di atas lorong ujung gerbong. */
export function buildInfoInner(): Mesher {
  const m = new Mesher();
  for (let car = 0; car < CARS; car++) {
    m.at(car * CAR_LENGTH);
    for (const o of DOOR_OFFSETS) for (const s of [-1, 1]) {
      const x = s * (IN - 0.02), z0 = o - 0.56, z1 = o + 0.56, y0 = 2.035, y1 = 2.21;
      if (s > 0) m.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], FULL, NEXT);
      else m.quad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], FULL, NEXT);
    }
    for (const [z, d] of [[0.2 + (car === 0 ? 1.32 : 0), 1], [CAR_LENGTH - 0.2 - (car === CARS - 1 ? 1.32 : 0), -1]] as const) {
      m.quad([-0.6 * d, 2.215, z], [0.6 * d, 2.215, z], [0.6 * d, 2.4, z], [-0.6 * d, 2.4, z], FULL, NEXT);
    }
  }
  return m;
}

export interface Info { readonly material: THREE.MeshBasicMaterial; destination(text: string): void; next(text: string): void; dispose(): void }
export function createInfo(o: { color: string; letter: string; kind: Kind }): Info {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = context(canvas), texture = canvasTexture(canvas);
  const material = new THREE.MeshBasicMaterial({ map: texture });
  drawBadge(c, o.color, o.letter);
  const box = (x: number, y: number, w: number, h: number) => { c.fillStyle = '#06080d'; c.fillRect(x, y, w, h); };
  let dest: string | null = null, next: string | null = null;
  const destination = (text: string) => {
    if (text === dest) return;
    dest = text; box(0, 0, 512, 128);
    c.fillStyle = o.kind === 'cepat' ? '#ff5a3c' : '#2fae6b'; c.fillRect(10, 18, 112, 92);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 44px ${FONT}`; c.fillText(o.kind === 'cepat' ? '快速' : '各停', 66, 52); c.font = `700 24px ${FONT}`; c.fillText(o.kind.toUpperCase(), 66, 92);
    c.fillStyle = '#ffb13d'; c.font = `800 74px ${FONT}`; c.fillText(text, 318, 66, 370);
    texture.needsUpdate = true;
  };
  const nextStop = (text: string) => {
    if (text === next) return;
    next = text; box(0, 128, 1024, 160);
    c.fillStyle = o.color; c.fillRect(0, 128, 1024, 10); c.fillRect(20, 158, 116, 112);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 74px ${FONT}`; c.fillText(o.letter, 78, 216, 104);
    c.fillStyle = '#eaf6ff'; c.textAlign = 'left'; c.font = `800 92px ${FONT}`; c.fillText(text, 166, 216, 836);
    texture.needsUpdate = true;
  };
  destination(''); nextStop('');
  return { material, destination, next: nextStop, dispose: () => { texture.dispose(); material.dispose(); } };
}

function drawBadge(c: CanvasRenderingContext2D, color: string, letter: string): void {
  c.fillStyle = '#ffffff'; c.fillRect(0, 288, W, H - 288);
  c.fillStyle = color; c.fillRect(0, 296, 208, 208);
  c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(14, 310, 180, 180, 34); c.fill();
  c.fillStyle = '#151a28'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `900 128px ${FONT}`; c.fillText(letter, 104, 408, 150);
  for (let i = 0; i < CARS; i++) { c.fillStyle = '#242b38'; c.fillRect(216 + i * 112, 296, 112, 112); c.fillStyle = '#ffffff'; c.font = `800 84px ${FONT}`; c.fillText(String(i + 1), 272 + i * 112, 356); }
}
