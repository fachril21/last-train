import type { Kit } from './kit.ts';

type V3 = readonly [number, number, number];

/** Pita jendela menyala di empat sisi menara kotak. */
export function litFloors(k: Kit, x: number, z: number, w: number, d: number, y0: number, y1: number, step: number, hex: number, glow: number): void {
  let n = Math.round(x * 7 + z * 13 + w) | 0;
  for (let y = y0; y < y1; y += step) {
    for (const [ry, face, reach] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]] as const) {
      const cols = Math.max(2, Math.round(face / (step * 2.2))), cw = face / cols;
      k.place({ x, y, z, ry }, () => {
        for (let i = 0; i < cols; i++) {
          n = (Math.imul(n, 48271) + 11) & 0x7fffffff;
          const a = -face / 2 + i * cw + cw * 0.1, b = a + cw * 0.8, f = reach / 2 + step * 0.03;
          k.quad([a, 0, f], [b, 0, f], [b, step * 0.5, f], [a, step * 0.5, f], n % 100 < 58 ? hex : 0x33425a, n % 100 < 58 ? glow * (0.5 + (n % 7) / 9) : 0.05);
        }
      });
    }
  }
}

function latticeSide(k: Kit, half: (y: number) => number, levels: readonly number[], color: (i: number) => number, t: number, glow: number): void {
  for (let i = 0; i + 1 < levels.length; i++) {
    const y0 = levels[i]!, y1 = levels[i + 1]!, a = half(y0), b = half(y1), hex = color(i), thick = t * (0.35 + a / half(0));
    for (let s = 0; s < 4; s++) k.place({ ry: (s * Math.PI) / 2 }, () => {
      k.beam([a, y0, a], [b, y1, b], thick * 1.6, hex, glow);
      k.beam([-a, y0, a], [b, y1, b], thick * 0.75, hex, glow);
      k.beam([a, y0, a], [-b, y1, b], thick * 0.75, hex, glow);
      k.beam([-b, y1, b], [b, y1, b], thick * 0.9, hex, glow);
    });
  }
}

/** Menara kisi merah-putih, kaki melengkung, dua dek pandang. */
export function menaraMerah(k: Kit): void {
  const half = (y: number) => 5 + 43 * Math.pow(Math.max(0, 1 - y / 262), 2.1);
  latticeSide(k, half, [0, 34, 64, 90, 112, 122], () => 0xf0482a, 6, 0.75);
  latticeSide(k, half, [134, 154, 174, 194, 214, 226], (i) => (i % 2 ? 0xf4f1ea : 0xf0482a), 5, 0.85);
  for (let s = 0; s < 4; s++) k.place({ ry: (s * Math.PI) / 2 }, () => {
    const arch: V3[] = Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI; return [Math.cos(t) * 33, 4 + Math.sin(t) * 26, 41]; });
    arch.slice(1).forEach((p, i) => k.beam(arch[i]!, p, 3.4, 0xffa04a, 1));
    k.box(43, 0, 43, 15, 7, 15, 0xc9c4ba);
  });
  k.box(0, 0, 0, 52, 15, 44, 0xb9b2a5); litFloors(k, 0, 0, 52, 44, 3, 13, 5, 0xffd9a0, 1);
  k.box(0, 118, 0, 34, 6, 34, 0xf4f1ea, { glow: 0.5 }); k.box(0, 124, 0, 38, 8, 38, 0x35455a); k.box(0, 125.5, 0, 38.6, 4.5, 38.6, 0xffe1a6, { glow: 1.4 }); k.box(0, 132, 0, 36, 3, 36, 0xf4f1ea, { glow: 0.5 });
  k.tube(0, 224, 0, 10, 12, 6, 10, 0xf4f1ea, { glow: 0.6 }); k.tube(0, 230, 0, 12.4, 12.4, 5, 10, 0xffe1a6, { glow: 1.5 }); k.tube(0, 235, 0, 11, 5, 4, 10, 0xf0482a, { glow: 0.6 });
  for (let i = 0; i < 5; i++) k.tube(0, 239 + i * 19, 0, 4.4 - i * 0.75, 3.7 - i * 0.75, 19, 6, i % 2 ? 0xf4f1ea : 0xf0482a, { glow: 0.9 });
}

/** Menara langit: ramping, kaki segitiga berpilin jadi bulat, dua mahkota cahaya. */
export function menaraLangit(k: Kit): void {
  const r = (y: number) => 10 + 27 * Math.pow(1 - y / 520, 1.5), H = 480, steps = 16;
  k.tube(0, 0, 0, 9, 7, H, 8, 0x8d9db2, { glow: 0.25 });
  for (let i = 0; i < steps; i++) {
    const y0 = (i / steps) * H, y1 = ((i + 1) / steps) * H, n = 9;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2, b = ((j + (i % 2 ? 1 : -1)) / n) * Math.PI * 2, hex = i > 11 ? 0xd9f2ff : 0xdfe8f2, glow = 0.3 + (i / steps) * 0.7;
      const p: V3 = [Math.sin(a) * r(y0), y0, Math.cos(a) * r(y0)];
      k.beam(p, [Math.sin(a) * r(y1), y1, Math.cos(a) * r(y1)], 3.2, hex, glow);
      k.beam(p, [Math.sin(b) * r(y1), y1, Math.cos(b) * r(y1)], 2, 0xa8cdf0, glow);
    }
  }
  for (const [y, w, h] of [[340, 31, 26], [445, 24, 20]] as const) {
    k.tube(0, y, 0, w * 0.55, w, h * 0.35, 16, 0xe8eef5, { glow: 0.3 }); k.tube(0, y + h * 0.35, 0, w, w, h * 0.4, 16, 0x6fd6ff, { glow: 1.6 });
    k.tube(0, y + h * 0.75, 0, w * 1.02, w * 0.7, h * 0.25, 16, 0xe8eef5, { glow: 0.4 });
  }
  k.tube(0, H, 0, 8, 5, 60, 8, 0xe8eef5, { glow: 0.6 }); k.tube(0, H + 60, 0, 4, 1.6, 94, 6, 0xb48cff, { glow: 1.3 });
  k.tube(0, 0, 0, 60, 58, 24, 14, 0xbfc7d2); k.tube(0, 9, 0, 60.4, 59.4, 7, 14, 0xffd9a0, { glow: 1, open: true });
}

/** Balai kota berpuncak kembar. */
export function gedungKembar(k: Kit): void {
  const stone = 0xb3aca2, dark = 0x7d7a7c;
  k.box(0, 0, 0, 108, 118, 38, stone); litFloors(k, 0, 0, 108, 38, 8, 114, 7.5, 0xffdca8, 0.9);
  for (const x of [-34, 34]) {
    k.box(x, 118, 0, 34, 92, 32, stone); litFloors(k, x, 0, 34, 32, 122, 204, 7.5, 0xffdca8, 0.9);
    k.box(x, 118, 0, 8, 96, 34, dark);
    for (const [dx, dz] of [[-10, -9], [10, -9], [-10, 9], [10, 9]] as const) k.box(x + dx, 210, dz, 12, 24, 12, stone);
    k.box(x, 210, 0, 22, 30, 20, dark); k.box(x, 214, 0, 34.5, 3, 32.5, 0x9fd0ff, { glow: 1.5 }); k.box(x, 240, 0, 6, 8, 6, 0xff4433, { glow: 1.6 });
  }
  k.box(0, 118, 0, 26, 22, 26, dark); k.box(0, 0, 0, 24, 122, 41, dark); k.box(0, 0, 34, 150, 14, 36, 0xc6bfb4); k.box(0, 5, 34, 150.6, 4, 36.6, 0xffd9a0, { glow: 0.9 });
}

/** Kincir raksasa dengan gondola berwarna; bidang roda menghadap z. */
export function rodaRaksasa(k: Kit): void {
  const R = 50, cy = 60, n = 24, hue = [0xff5b7f, 0xffb347, 0xfff07a, 0x6fe3a1, 0x5ec8ff, 0xb48cff];
  const at = (i: number, r: number, z: number): V3 => { const t = (i / n) * Math.PI * 2; return [Math.sin(t) * r, cy + Math.cos(t) * r, z]; };
  for (let i = 0; i < n; i++) {
    const hex = hue[i % 6]!, [gx, gy] = at(i, R + 5, 0);
    for (const z of [-3.5, 3.5]) {
      k.beam(at(i, R, z), at(i + 1, R, z), 1.6, hex, 1.5); k.beam(at(i, R - 9, z), at(i + 1, R - 9, z), 0.9, 0xe9eef5, 0.8);
      k.beam([0, cy, z], at(i, R, z), 0.9, hex, 1);
    }
    k.beam(at(i, R, -3.5), at(i, R, 3.5), 0.9, 0xe9eef5, 0.5); k.box(gx, gy - 3.4, 0, 5, 5.6, 5, hex, { glow: 0.55 }); k.box(gx, gy - 1.6, 0, 5.2, 2, 5.2, 0x35455a);
  }
  for (const z of [-9, 9]) for (const x of [-26, 26]) k.beam([x, 0, z * 1.6], [0, cy, z * 0.6], 3.4, 0xf4f6fa, 0.4);
  k.place({ y: cy, ry: 0 }, () => { k.box(0, -4, 0, 8, 8, 14, 0xf4f6fa, { glow: 0.8 }); });
  k.box(0, 0, 0, 74, 7, 34, 0xe2dccf); k.box(0, 3, 0, 74.4, 2.6, 34.4, 0xffd9a0, { glow: 1.1 });
}

/** Jembatan gantung putih dua tingkat; membentang sepanjang x. */
export function jembatanPelangi(k: Kit): void {
  const span = 190, deck = 46, top = 124, end = 330, hue = [0xff6b6b, 0xffb347, 0xfff07a, 0x6fe3a1, 0x5ec8ff, 0xb48cff];
  k.box(0, deck, 0, end * 2, 4, 26, 0xe6ebf2, { glow: 0.25 }); k.box(0, deck - 9, 0, end * 2, 2.6, 22, 0xcfd7e2, { glow: 0.15 });
  for (let x = -end; x < end; x += 22) for (const z of [-11, 11]) k.beam([x, deck - 7, z], [x + 22, deck, z], 1.5, 0xe6ebf2, 0.4);
  for (const x of [-span, span]) {
    for (const z of [-13, 13]) { k.box(x, 0, z, 11, top, 8, 0xf4f7fb, { glow: 0.65 }); }
    for (const y of [70, 98, 118]) k.box(x, y, 0, 8, 6, 26, 0xf4f7fb, { glow: 0.65 });
    k.box(x, 0, 0, 26, 12, 46, 0x9aa3ae);
  }
  const cable = (x: number): number => (Math.abs(x) <= span ? deck + 8 + (top - deck - 8) * (x / span) ** 2 : top - ((Math.abs(x) - span) / (end - span)) * (top - deck - 4));
  for (const z of [-13, 13]) for (let i = 0, x = -end; x < end; x += 20, i++) {
    k.beam([x, cable(x), z], [x + 20, cable(x + 20), z], 2.4, hue[i % 6]!, 1.6);
    k.beam([x, deck, z], [x, cable(x), z], 0.9, 0xf4f7fb, 0.5);
  }
  for (const x of [-end + 20, end - 20]) k.box(x, 0, 0, 18, deck, 22, 0xb4bcc6);
}
