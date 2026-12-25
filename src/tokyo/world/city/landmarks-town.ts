import type { Kit } from './kit.ts';
import { litFloors } from './landmarks-towers.ts';

/** Stasiun bata merah panjang, pita putih, tiga kubah. */
export function stasiunBata(k: Kit): void {
  const brick = 0xa8492f, stone = 0xf0e6d6, slate = 0x4a5560;
  const wing = (x: number, w: number, h: number, d: number) => {
    k.box(x, 0, 0, w, h, d, brick); k.roof(x, h, 0, w + 1.5, 6, d + 1.5, w - 8, slate);
    for (const y of [0.2, h * 0.36, h * 0.68, h - 1.4]) k.box(x, y, 0, w + 0.5, 1, d + 0.5, stone);
    for (let i = 0; i < Math.floor(w / 5); i++) for (const s of [-1, 1]) for (const y of [2, h * 0.43, h * 0.74]) k.box(x - w / 2 + 3 + i * 5, y, (s * d) / 2, 2.4, h * 0.19, 0.6, 0xffd592, { glow: 1.25 });
  };
  wing(0, 172, 19, 22);
  for (const x of [-60, 0, 60]) {
    wing(x, 26, 24, 30);
    if (x) { k.tube(x, 24, 0, 13, 12.5, 7, 8, brick); k.tube(x, 31, 0, 13.6, 9, 6, 8, slate); k.tube(x, 37, 0, 9, 3, 4.5, 8, slate); k.tube(x, 41.5, 0, 2, 0, 6, 6, stone, { glow: 0.6 }); }
    else k.roof(x, 24, 0, 28, 11, 32, 8, slate);
    k.box(x, 0, 15.6, 10, 7, 1.4, 0xffe2b0, { glow: 1.4 });
  }
}

/** Kastel bertingkat di atas batu dan parit. */
export function istana(k: Kit): void {
  const roof = 0x2f4f4a, wall = 0xf3efe6;
  k.tube(0, 0, 0, 44, 34, 15, 4, 0x8b8577, { shade: 0.5 });
  let y = 15;
  for (const [w, d, h] of [[42, 36, 9], [33, 28, 8], [24, 20, 7.5], [15, 13, 7]] as const) {
    k.box(0, y, 0, w, h, d, wall, { glow: 0.42 });
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) { k.box(i * w * 0.28, y + h * 0.35, (s * d) / 2, w * 0.11, h * 0.36, 0.7, 0x3b332c); k.box((s * w) / 2, y + h * 0.35, i * d * 0.28, 0.7, h * 0.36, d * 0.11, 0x3b332c); }
    y += h;
    k.roof(0, y, 0, w + 9, 5.6, d + 9, w * 0.45, roof); y += 2.6;
  }
  k.box(0, y + 2, 0, 5, 1.4, 1.2, 0xe8c25a, { glow: 0.7 });
  for (const [x, z] of [[-36, 24], [36, -24]] as const) { k.box(x, 0, z, 16, 14, 13, wall, { glow: 0.3 }); k.roof(x, 14, z, 21, 5, 18, 7, roof); }
}

/** Gerbang kuil merah dengan lampion besar. */
export function gerbangKuil(k: Kit): void {
  const red = 0xc73a28, roof = 0x3c4650;
  for (const x of [-9, -4, 4, 9]) for (const z of [-3, 3]) { k.tube(x, 0, z, 0.95, 0.85, 9.5, 8, red, { glow: 0.3 }); k.tube(x, 0, z, 1.3, 1.2, 0.8, 8, 0x8b8577); }
  for (const z of [-3, 3]) { k.box(0, 7.6, z, 21, 0.9, 0.8, red, { glow: 0.3 }); k.box(0, 9, z, 23, 0.8, 1, 0xe2b64a, { glow: 0.4 }); }
  k.roof(0, 9.6, 0, 27, 3, 13, 19, roof); k.box(0, 11, 0, 18, 3, 6.4, 0xefe5d2, { glow: 0.5 });
  for (let i = -4; i <= 4; i++) k.box(i * 2.1, 11, 0, 0.45, 3, 6.8, red, { glow: 0.3 });
  k.roof(0, 14, 0, 26, 5.4, 13.5, 17, roof); k.box(0, 19, 0, 17, 0.7, 0.9, 0x59646e);
  for (const x of [-8.5, 8.5]) k.beam([x, 19, 0], [x * 1.12, 21, 0], 0.7, 0xe2b64a, 0.5);
  k.tube(0, 3, 0, 1.3, 2, 0.8, 12, 0x221a18); k.tube(0, 3.8, 0, 2, 2.1, 3, 12, 0xff4a2e, { glow: 1.3 }); k.tube(0, 6.8, 0, 2, 1.3, 0.8, 12, 0x221a18);
  for (const x of [-6.5, 6.5]) { k.tube(x, 4.4, 0, 0.8, 0.8, 2.2, 8, 0xffc46b, { glow: 1.5 }); }
  k.box(0, -0.2, 0, 28, 0.5, 14, 0xa39b8c);
}

/** Jendela menyala acak mengelilingi menara bundar. */
function litRing(k: Kit, x: number, z: number, r: number, h: number, sides: number, seed: number): void {
  let n = seed * 991 + 17;
  for (let y = 6; y < h - 3; y += 4) for (let i = 0; i < sides; i++) {
    n = (Math.imul(n, 48271) + 11) & 0x7fffffff;
    const a = (i + 0.06) / sides * Math.PI * 2, b = (i + 0.94) / sides * Math.PI * 2, on = n % 100 < 62, c = Math.cos(Math.PI / sides) / Math.cos(0.44 * 2 * Math.PI / sides) + 0.004;
    k.quad([x + Math.sin(a) * r * c, y, z + Math.cos(a) * r * c], [x + Math.sin(b) * r * c, y, z + Math.cos(b) * r * c], [x + Math.sin(b) * r * c, y + 2.3, z + Math.cos(b) * r * c], [x + Math.sin(a) * r * c, y + 2.3, z + Math.cos(a) * r * c], on ? (n % 3 ? 0xffdca6 : 0xd6eaff) : 0x3b4a62, on ? 0.6 + (n % 5) * 0.12 : 0.08);
  }
}

/** Muka toko berwarna di kaki menara. */
function shopRing(k: Kit, x: number, z: number, r: number, seed: number): void {
  const band = [0xe8413a, 0x2f8f63, 0xf2b92f, 0x3b6fd0, 0xf07fae, 0xf4efe2];
  for (let i = 0; i < 14; i++) k.place({ x, z, ry: ((i + 0.5) / 14) * Math.PI * 2 }, () => {
    const f = r * Math.cos(Math.PI / 14) + 0.05, panel = (x0: number, x1: number, y0: number, y1: number, hex: number, glow: number, d = 0) => k.quad([x0, y0, f + d], [x1, y0, f + d], [x1, y1, f + d], [x0, y1, f + d], hex, glow, 0.75);
    panel(-2.7, 2.7, 3.6, 4.7, band[(i + seed) % 6]!, 0.9, 0.25); panel(-1.4, 1.4, 3.95, 4.35, 0xffffff, 1.2, 0.3); panel(-2.6, 0.7, 0.5, 3.4, 0xffdda2, 1); panel(0.95, 2.6, 0.1, 3.4, 0xffeecb, 0.8);
    for (let j = 0; j < 5; j++) panel(-2.4 + j * 0.62, -1.95 + j * 0.62, 0.7, 1.4 + ((i * 3 + j * 5) % 4) * 0.3, band[(i + j) % 6]!, 0.5, 0.06);
  });
}

/** Persimpangan besar: zebra segala arah dan gedung layar raksasa. */
export function simpangBesar(k: Kit): void {
  k.flat(-22, -22, 22, 22, 0.06, 0x3a3f49);
  const stripe = (ry: number, off: number, len: number) => k.place({ ry }, () => { for (let i = -len; i <= len; i++) k.flat(i * 1.5 - 0.4, off - 2.4, i * 1.5 + 0.4, off + 2.4, 0.11, 0xf2f2ee, 0.18); });
  for (let i = 0; i < 4; i++) stripe((i * Math.PI) / 2, 18, 9);
  stripe(Math.PI / 4, 0, 12); stripe(-Math.PI / 4, 0, 12);
  const screens = [0xff5fa8, 0x57d2ff, 0xffd257, 0x8d7bff];
  [[-32, -32, 48], [32, -32, 66], [32, 32, 40], [-32, 32, 56]].forEach(([x, z, h], i) => {
    k.tube(x!, 0, z!, 13, 13, h!, 14, i % 2 ? 0xe2e5ea : 0xb9bfca); litRing(k, x!, z!, 13.15, h!, 14, i); k.tube(x!, 0, z!, 13.3, 13.3, 4.9, 14, 0x3a3230, { glow: 0.2 }); shopRing(k, x!, z!, 13.42, i);
    k.place({ x: x!, z: z!, y: h! - 17, ry: Math.atan2(-x!, -z!) }, () => {
      k.box(0, -3, 13, 19, 15, 1.4, 0x10131c); k.box(0, -2.2, 13.8, 17.6, 13.4, 0.3, screens[i]!, { glow: 1.4, shade: 0.35 });
      k.box(-3, 1, 14, 4.5, 7, 0.2, 0xffffff, { glow: 1.3 }); k.blob(-3, 9, 14, 2.1, 2.1, screens[(i + 2) % 4]!, 1.3); k.box(4, 3, 14, 6, 1.6, 0.2, 0xffffff, { glow: 1.5 }); k.box(4, 6, 14, 4, 1.2, 0.2, screens[(i + 1) % 4]!, { glow: 1.5 });
    });
  });
}

/** Kota listrik: menara toko penuh papan warna. */
export function kotaListrik(k: Kit): void {
  const hue = [0xff3f7a, 0x31d3ff, 0xffe04a, 0x54f2a0, 0xff8a3c, 0xa77bff];
  [[-30, 0, 20, 46], [-9, 3, 18, 62], [11, -2, 19, 52], [32, 2, 18, 70]].forEach(([x, z, w, h], i) => {
    k.box(x!, 0, z!, w!, h!, 18, [0x6a7183, 0x545b70, 0x7b7585, 0x4c5468][i]!); litFloors(k, x!, z!, w!, 18, 7, h! - 5, 5, 0xe6f1ff, 0.8);
    for (const s of [-1, 1]) for (let j = 0; j < 6; j++) {
      const y = 6 + j * ((h! - 10) / 6), c = hue[(i * 2 + j + (s > 0 ? 3 : 0)) % 6]!;
      k.box(x! + ((j % 3) - 1) * w! * 0.27, y, z! + s * 9.3, w! * (j % 2 ? 0.36 : 0.5), 5.4, 1, c, { glow: 1.3, shade: 0.55 });
      k.box(x! + s * (w! / 2 + 0.8), y, z! + ((j % 3) - 1) * 5, 1.2, 6.5, 4, c, { glow: 1.2, shade: 0.55 });
    }
    k.box(x!, h!, z!, w! * 0.8, 8, 1.6, hue[(i + 1) % 6]!, { glow: 1.4, shade: 0.4 }); k.box(x!, 0, z!, w! + 1, 4.2, 19, 0xfff0cf, { glow: 1.1 });
  });
}

/** Stadion oval, tepi atap kayu berlapis. */
export function stadion(k: Kit): void {
  const n = 28, sz = 0.78;
  for (let i = 0; i < 4; i++) {
    const r = 62 + i * 2.4, y = i * 9;
    k.tube(0, y, 0, r - 3, r - 3, 6.4, n, 0x5b5148, { sz }); k.tube(0, y + 2, 0, r - 2.8, r - 2.8, 3, n, 0xffd9a0, { sz, glow: 0.95, open: true });
    k.tube(0, y + 6, 0, r + 3, r + 1, 2.6, n, 0xc39a68, { sz });
  }
  k.tube(0, 38, 0, 71, 50, 7, n, 0xe9ecef, { sz, open: true, glow: 0.18 });
  k.tube(0, 44.6, 0, 50, 49, 0.5, n, 0x4c9a55, { sz, glow: 0.7 }); k.tube(0, 45.2, 0, 34, 33, 0.3, n, 0x6fbf6b, { sz, glow: 0.8 });
  k.tube(0, 45, 0, 51, 51, 1.6, n, 0xffffff, { sz, glow: 1.4, open: true });
}

/** Pasar ikan: aula beratap lengkung dan ikan besar. */
export function pasarIkan(k: Kit): void {
  for (let i = 0; i < 4; i++) {
    const x = -27 + i * 18, pts = Array.from({ length: 7 }, (_, j) => { const t = (j / 6) * Math.PI; return [x - Math.cos(t) * 8.6, 7 + Math.sin(t) * 5] as const; });
    k.box(x, 0, 0, 16.6, 7, 42, 0xd9d3c4); k.box(x, 0.4, 0, 14, 4.6, 42.6, 0xffe0a8, { glow: 1.1 }); k.box(x, 5.2, 21.6, 16, 1.5, 1.6, [0x2f7fc1, 0xd94a3a][i % 2]!, { glow: 0.6 });
    for (let j = 0; j < 6; j++) { const [ax, ay] = pts[j]!, [bx, by] = pts[j + 1]!; k.quad([ax, ay, -22], [ax, ay, 22], [bx, by, 22], [bx, by, -22], 0x6fa9bd); for (const z of [-21, 21]) k.quad([x, 7, z], [bx, by, z], [ax, ay, z], [x, 7, z], 0xeee8da, 0.4); }
  }
  k.place({ y: 19, z: 20 }, () => {
    k.blob(0, 0, 0, 5.5, 3.4, 0xff7a4a, 0.9); k.blob(4, 0, 0, 3.4, 2.6, 0xffa36e, 0.9); k.tri([-4, 0, 0], [-10, 4, 0], [-10, -4, 0], 0xff7a4a, 1); k.tri([-4, 0, 0], [-10, -4, 0], [-10, 4, 0], 0xff7a4a, 1);
    k.box(5, 0.6, 2.2, 0.9, 0.9, 0.9, 0x15181f); k.box(0, -8, 0, 1, 5, 1, 0x596270);
  });
}

export function pohonSakura(k: Kit, x: number, z: number, s: number, hex: number): void {
  k.tube(x, 0, z, 0.35 * s, 0.22 * s, 2.6 * s, 5, 0x5a4338);
  k.blob(x, 3.8 * s, z, 2.2 * s, 1.7 * s, hex, 0.22); k.blob(x + 1.3 * s, 3.2 * s, z + 0.6 * s, 1.5 * s, 1.1 * s, hex, 0.2); k.blob(x - 1.2 * s, 3.3 * s, z - 0.7 * s, 1.5 * s, 1.2 * s, hex, 0.2);
}

/** Taman sakura: kolam, jembatan kecil, lampion. */
export function tamanSakura(k: Kit): void {
  k.tube(0, 0, 0, 24, 24, 0.25, 20, 0x5f8f55); k.tube(0, 0.25, 0, 11, 11, 0.08, 16, 0x3f7f9f, { glow: 0.15 });
  k.beam([-12, 0.6, 0], [0, 2.4, 0], 1.6, 0xc73a28, 0.4); k.beam([0, 2.4, 0], [12, 0.6, 0], 1.6, 0xc73a28, 0.4);
  for (let i = 0; i < 13; i++) {
    const t = i * 2.4, r = 14.5 + ((i * 37) % 8);
    pohonSakura(k, Math.sin(t) * r, Math.cos(t) * r, 1.1 + ((i * 13) % 5) / 9, i % 3 ? 0xffb3cb : 0xffd3df);
    k.box(Math.sin(t + 0.3) * 13, 1.6, Math.cos(t + 0.3) * 13, 0.7, 1, 0.7, 0xffb45e, { glow: 1.6 });
  }
}

/** Kebun binatang: gapura, jerapah, dan gajah. */
export function kebunBinatang(k: Kit): void {
  k.tube(0, 0, 0, 25, 25, 0.25, 18, 0x6d9c5a);
  for (const x of [-9, 9]) { k.box(x, 0, 18, 3, 9, 3, 0xe8d9b8); k.roof(x, 9, 18, 4.6, 2.4, 4.6, 0, 0x3f8f6a); }
  k.box(0, 7, 18, 16, 2.6, 1, 0x3f8f6a, { glow: 0.5 }); k.box(0, 7.5, 18.6, 13, 1.6, 0.2, 0xfff0c2, { glow: 1.3 });
  k.place({ x: 8, z: 2, scale: 1.5, ry: -0.6 }, () => { // jerapah
    const c = 0xe9a83f; k.box(0, 3.4, 0, 1.4, 1.7, 3, c); for (const [x, z] of [[-0.5, -1.2], [0.5, -1.2], [-0.5, 1.2], [0.5, 1.2]] as const) k.box(x, 0, z, 0.36, 3.5, 0.36, c);
    k.beam([0, 4.6, 1.3], [0, 8.6, 2.3], 0.7, c); k.box(0, 8.4, 2.8, 0.8, 0.8, 1.6, c); for (const x of [-0.25, 0.25]) k.box(x, 9.2, 2.4, 0.14, 0.6, 0.14, 0x6b4423); k.box(0, 4, 0.3, 1.5, 0.7, 0.9, 0x9a5a28);
  });
  k.place({ x: -8, z: 1, scale: 1.5, ry: 0.5 }, () => { // gajah
    const c = 0x8b95a5; k.blob(0, 2.9, 0, 2, 1.7, c); k.blob(0, 3.5, 2.1, 1.2, 1.2, c); for (const [x, z] of [[-0.9, -1], [0.9, -1], [-0.9, 1], [0.9, 1]] as const) k.tube(x, 0, z, 0.5, 0.5, 2.2, 6, c);
    k.beam([0, 3.2, 3], [0, 0.9, 3.9], 0.5, c); for (const x of [-1.3, 1.3]) k.blob(x, 3.7, 1.7, 0.8, 1, 0x9da7b7);
  });
  for (let i = 0; i < 9; i++) { const t = i * 0.7 + 1.9; k.tube(Math.sin(t) * 20, 0, Math.cos(t) * 20, 0.4, 0.3, 3, 5, 0x5a4338); k.blob(Math.sin(t) * 20, 4.6, Math.cos(t) * 20, 2.6, 2.4, i % 2 ? 0x4f8f4f : 0x6aa552); }
}

/** Patung anjing setia (duduk) di alas batu. */
export function patungAnjing(k: Kit): void {
  const c = 0x9a7048, d = 0x7d5838;
  k.box(0, 0, 0, 4.4, 0.5, 5, 0xb9b2a5); k.box(0, 0.5, 0, 3.2, 2.4, 3.8, 0x8f8a82); k.box(0, 1.2, 1.95, 2, 0.9, 0.1, 0xe8c25a, { glow: 0.8 });
  k.place({ y: 2.9 }, () => {
    k.blob(0, 0.95, -0.7, 1.05, 0.95, c, 0.3); k.beam([0, 0.8, -0.6], [0, 2.3, 0.35], 1.25, c, 0.3); k.blob(0, 1.9, 0.45, 0.8, 0.8, d, 0.3);
    for (const x of [-0.42, 0.42]) { k.box(x, 0, 0.75, 0.36, 1.7, 0.4, c, { glow: 0.3 }); k.box(x, 0, 1, 0.4, 0.26, 0.7, c, { glow: 0.3 }); k.blob(x * 1.9, 0.45, -0.3, 0.5, 0.5, d, 0.3); }
    k.blob(0, 3.05, 0.55, 0.78, 0.74, c, 0.3); k.box(0, 2.65, 1.3, 0.56, 0.46, 0.8, 0xc49a6c, { glow: 0.3 }); k.box(0, 2.98, 1.66, 0.26, 0.2, 0.16, 0x241a14);
    for (const x of [-0.45, 0.45]) { k.tube(x, 3.5, 0.45, 0.3, 0, 0.7, 4, d, { glow: 0.3 }); k.box(x * 0.65, 3.12, 1.2, 0.13, 0.15, 0.1, 0x241a14); }
    k.beam([0, 0.6, -1.5], [0.7, 1.4, -1.9], 0.45, d, 0.3); k.box(0, 2.35, 0.55, 1.15, 0.22, 1.1, 0xc73a28, { glow: 0.5 });
  });
  for (const [x, z] of [[-3, 2.6], [3, 2.6], [-3, -2.6], [3, -2.6]] as const) { k.box(x, 0, z, 0.24, 1.1, 0.24, 0x596270); k.box(x, 1.1, z, 0.4, 0.4, 0.4, 0xffd9a0, { glow: 1.6 }); }
}
