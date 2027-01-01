import { BONES, BONE_NAMES, type BoneName, PARENT } from '../dimas.ts';
import { Feet, type Foot, IDLE_SPEED, anklePoint } from '../feet.ts';
import { type LegPose, hipHeight, reachUp, solveLeg, strideOf } from '../gait.ts';

export const TULANG = BONE_NAMES.length; // matriks 4x4 per orang
/** Letak dan arah satu orang di stasiun. tinggi dan lebar adalah pengali ukuran model. */
export interface Tubuh { x: number; y: number; z: number; yaw: number; hp: number; tinggi: number; lebar: number }

const MAX_DT = 0.1, LOMPAT = 1, WALK_SPEED = 1.2, HIP_UP = 0.03, MAKS_SILANG = 0.25, N = 12; // LOMPAT: pindah sejauh ini dalam satu gambar = dipindahkan simulasi, bukan berjalan
const ID = Object.fromEntries(BONE_NAMES.map((n, i) => [n, i])) as Record<BoneName, number>, LETAK = BONE_NAMES.map((n) => BONES[n]), INDUK = BONE_NAMES.map((n) => (PARENT[n] ? ID[PARENT[n]] : -1));
const R = new Float64Array(TULANG * N); // per tulang: putaran 3x3 per kolom, lalu letak, semuanya dilihat dari badan
const kaki: [number, number, number] = [0, 0, 0], tekuk: LegPose = { hip: 0, knee: 0, foot: 0 };
const wrap = (a: number): number => a - Math.round(a / (Math.PI * 2)) * Math.PI * 2;

/** Kolom putaran Euler XYZ seperti THREE.Euler, dikalikan ke putaran induk `a`, ditulis di `o`. */
function putar(a: number, o: number, x: number, y: number, z: number): void {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  kolom(a, o, cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz);
  kolom(a, o + 3, -cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz);
  kolom(a, o + 6, sy, -sx * cy, cx * cy);
}
function kolom(a: number, o: number, x: number, y: number, z: number): void {
  if (a < 0) { R[o] = x; R[o + 1] = y; R[o + 2] = z; return; }
  for (let k = 0; k < 3; k++) R[o + k] = R[a + k]! * x + R[a + 3 + k]! * y + R[a + 6 + k]! * z;
}
/** Letak sendi dari induknya, lalu putarannya. */
function sendi(b: number, x: number, y: number, z: number): void { letak(b); putar(INDUK[b]! * N, b * N, x, y, z); }
function letak(b: number): void {
  const p = INDUK[b]!, o = b * N, a = p * N, u = LETAK[b]!, v = LETAK[p]!, x = u[0] - v[0], y = u[1] - v[1], z = u[2] - v[2];
  for (let k = 0; k < 3; k++) R[o + 9 + k] = R[a + k]! * x + R[a + 3 + k]! * y + R[a + 6 + k]! * z + R[a + 9 + k]!;
}

/** Tulang satu orang dari geraknya di lantai. Rumus badannya sama dengan character.ts, tanpa objek three dan tanpa lari atau duduk. */
export class Langkah {
  feet = new Feet();
  private x = NaN;
  private z = 0;
  private yaw = 0;
  private speed = 0;
  private move = 0; // 0 diam .. 1 berjalan
  private swing = 0;
  private sink = 0;
  private readonly silang = [0, 0]; // kiri, kanan: selisih letak telapak dari yang diizinkan Feet, supaya orang yang menepi boleh menyilangkan kaki
  private dt = 0;
  private time: number;
  constructor(private readonly awal: number) { this.time = awal * 20; this.mulai(); }

  private mulai(): void { this.feet = new Feet(); this.feet.phase += this.awal < 0.5 ? 0 : Math.PI; this.speed = this.move = this.sink = 0; this.silang.fill(0); }

  /** Menulis TULANG matriks kulit (dunia) ke `out` mulai dari `o`. */
  hitung(dt: number, t: Tubuh, out: Float32Array, o: number): void {
    this.maju(Math.min(MAX_DT, dt), t);
    this.badan(t.hp);
    this.lengan(t.hp);
    tulis(t, out, o);
  }

  private maju(dt: number, t: Tubuh): void {
    const jauh = Math.hypot(t.x - this.x, t.z - this.z), pindah = !(jauh < LOMPAT), turned = pindah ? 0 : wrap(t.yaw - this.yaw);
    if (pindah) { this.mulai(); this.x = t.x; this.z = t.z; this.yaw = t.yaw; }
    if (dt <= 0) return;
    const s = Math.sin(t.yaw), c = Math.cos(t.yaw), size = t.tinggi * t.lebar, dx = (t.x - this.x) / size, dz = (t.z - this.z) / size, depan = dx * s + dz * c, samping = dx * c - dz * s;
    const speed = Math.max(0, depan) / dt, { feet } = this, moving = speed > IDLE_SPEED, ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
    // Feet hanya mengenal gerak maju: geseran ke samping atau mundur (terdesak) dibalas di sini supaya telapak tetap di tempatnya, lalu dirapikan Feet dengan langkah kecil.
    const c1 = Math.cos(turned), s1 = Math.sin(turned), kira = [feet.left, feet.right].map((f) => { if (f.air) return NaN; f.x -= samping; if (depan < 0) f.z -= depan; return f.x * c1 - f.z * s1; });
    this.x = t.x; this.z = t.z; this.yaw = t.yaw; this.time += dt;
    this.speed = ease(this.speed, speed, 12);
    this.move = ease(this.move, moving ? Math.min(1, 0.35 + speed / WALK_SPEED) : 0, moving ? 10 : 8);
    feet.advance(dt, speed, turned, strideOf(this.speed));
    [feet.left, feet.right].forEach((f, k) => {
      const lepas = f.air || Number.isNaN(kira[k]!), sisa = lepas ? this.silang[k]! * Math.exp(-14 * dt) : this.silang[k]! + kira[k]! - f.x;
      this.silang[k] = Math.min(MAKS_SILANG, Math.max(-MAKS_SILANG, sisa));
    });
    this.swing = ease(this.swing, Math.cos(feet.phase + 0.25), 25);
    this.dt = dt;
  }

  private badan(hp: number): void {
    const { move, swing, feet: { phase }, time: t } = this, sway = Math.sin(phase), idle = 1 - move, lean = move * 0.045, breath = Math.sin(t * 1.7) * 0.012 * idle;
    R[9] = Math.sin(phase - 0.5) * 0.016 * move + Math.sin(t * 0.55) * 0.012 * idle; R[11] = 0;
    putar(-1, 0, lean * 0.5, -swing * 0.1 * move, sway * 0.035 * move);
    this.pinggul();
    sendi(ID.chest, lean * 0.6 + breath, swing * 0.19 * move, -sway * 0.04 * move);
    sendi(ID.head, -lean * 0.9 - breath + hp * 0.36, -swing * 0.09 * move + Math.sin(t * 0.37) * Math.sin(t * 0.21) * 0.45 * idle * (1 - hp), sway * 0.012 * move);
    this.tungkai(this.feet.left, ID.thighL);
    this.tungkai(this.feet.right, ID.thighR);
  }

  /** Tinggi pinggul: turun secukupnya supaya telapak yang menapak tetap terjangkau. */
  private pinggul(): void {
    const { feet, dt } = this, apart = Math.min(1, Math.abs(feet.left.z - feet.right.z) * 4), stand = hipHeight(feet.phase, strideOf(this.speed), Math.max(this.move, apart)) + HIP_UP;
    let low = 0;
    R[10] = stand;
    for (const f of [feet.left, feet.right]) if (!f.air) {
      const o = (f === feet.left ? ID.thighL : ID.thighR) * N;
      letak(o / N); this.mata(f);
      low = Math.max(low, R[o + 10]! - kaki[1] - reachUp(Math.hypot(kaki[0] - R[o + 9]!, kaki[2] - R[o + 11]!)));
    }
    this.sink = Math.max(low, this.sink + (low - this.sink) * (1 - Math.exp(-12 * dt)));
    R[10] = stand - this.sink;
  }

  private mata(f: Foot): void { anklePoint(f, kaki); kaki[0] += this.silang[f === this.feet.left ? 0 : 1]!; }

  private tungkai(f: Foot, paha: number): void {
    const o = paha * N, betis = paha + 1, telapak = paha + 2;
    letak(paha); this.mata(f);
    const x = kaki[0] - R[o + 9]!, y = kaki[1] - R[o + 10]!, z = kaki[2] - R[o + 11]!; // lalu diputar balik ke arah pinggul
    const ax = R[0]! * x + R[1]! * y + R[2]! * z, ay = R[3]! * x + R[4]! * y + R[5]! * z, az = R[6]! * x + R[7]! * y + R[8]! * z;
    solveLeg(az, Math.hypot(ax, ay), tekuk);
    const miring = Math.atan2(ax, -ay), c = Math.cos(miring), s = Math.sin(miring), ch = Math.cos(tekuk.hip), sh = -Math.sin(tekuk.hip);
    kolom(0, o, c, s, 0); kolom(0, o + 3, -s * ch, c * ch, sh); kolom(0, o + 6, s * sh, -c * sh, ch); // Rz(miring) * Rx(-hip)
    sendi(betis, tekuk.knee, 0, 0);
    letak(telapak);
    const cy = Math.cos(f.yaw), sy = Math.sin(f.yaw), cp = Math.cos(f.pitch), sp = -Math.sin(f.pitch), q = telapak * N;
    kolom(-1, q, cy, 0, -sy); kolom(-1, q + 3, sy * sp, cp, cy * sp); kolom(-1, q + 6, sy * cp, -sp, cy * cp); // terhadap lantai, bukan betis
  }

  private lengan(hp: number): void {
    const { move, time: t } = this;
    for (const s of [1, -1] as const) {
      const swing = -s * this.swing * move, idle = Math.sin(t * 1.7 + s) * 0.015 * (1 - move), pegang = s === 1 ? hp : 0, campur = (a: number, b: number) => a + (b - a) * pegang;
      const bahu = swing * 0.42 + move * 0.03 + idle, siku = 0.14 + (0.18 + Math.max(0, swing) * 0.3) * move, atas = s === 1 ? ID.armL : ID.armR;
      sendi(atas, -campur(bahu, 0.42), 0, s * campur(0.035, 0.02));
      sendi(atas + 1, -campur(siku, 1.7), 0, -s * campur(0, 0.4));
    }
  }
}

/** Kulit = badan di dunia * putaran tulang * kebalikan pose berdiri, yang hanya berupa geseran. */
function tulis(t: Tubuh, out: Float32Array, o: number): void {
  const w = t.tinggi * t.lebar, h = t.tinggi, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
  for (let b = 0; b < TULANG; b++) {
    const r = b * N, m = o + b * 16, u = LETAK[b]!;
    for (let k = 0; k < 4; k++) {
      let x = R[r + k * 3]!, y = R[r + k * 3 + 1]!, z = R[r + k * 3 + 2]!;
      if (k === 3) { x -= R[r]! * u[0] + R[r + 3]! * u[1] + R[r + 6]! * u[2]; y -= R[r + 1]! * u[0] + R[r + 4]! * u[1] + R[r + 7]! * u[2]; z -= R[r + 2]! * u[0] + R[r + 5]! * u[1] + R[r + 8]! * u[2]; }
      const j = m + k * 4;
      out[j] = w * (c * x + s * z); out[j + 1] = h * y; out[j + 2] = w * (c * z - s * x); out[j + 3] = 0;
    }
    out[m + 12]! += t.x; out[m + 13]! += t.y; out[m + 14]! += t.z; out[m + 15] = 1;
  }
}
