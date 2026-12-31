import { type Stride, TAU, ankleAt, hump, smooth, stancePitch, strideOf, swingPitch, swingZ } from './gait.ts';

/** Letak satu telapak dilihat dari badan (menghadap +z). `pitch` + berarti ujung kaki naik, `up` tinggi sol dari lantai. */
export interface Foot { x: number; z: number; yaw: number; pitch: number; up: number; air: boolean }
interface Leg extends Foot { readonly side: 1 | -1; readonly shift: number; from: number; x0: number; z0: number; yaw0: number; pitch0: number; to: number }

export const IDLE_SPEED = 0.08;
const STAND_X = 0.094, SETTLE = 0.22, // detik per langkah kecil saat merapikan kaki setelah berhenti
  HOME = 0.06, TWIST = 0.35, LATE = TAU * 0.9, MAX_TWIST = 0.8, BACK = 0.6, FAR = 0.72;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const leg = (side: 1 | -1): Leg => ({ side, shift: side === 1 ? 0 : Math.PI, x: side * STAND_X, z: 0, yaw: 0, pitch: 0, up: 0, air: false, from: 0, x0: 0, z0: 0, yaw0: 0, pitch0: 0, to: 0 });
const home = (f: Leg): boolean => !f.air && Math.abs(f.z) < HOME && Math.abs(f.x - f.side * STAND_X) < HOME && Math.abs(f.yaw) < TWIST;

/** Telapak yang menapak diingat letaknya di lantai, jadi tidak bergeser walau laju atau arah badan berubah di tengah langkah. */
export class Feet {
  readonly left = leg(1);
  readonly right = leg(-1);
  phase = Math.PI / 2; // 0 = tumit kiri mendarat, setengah putaran kemudian tumit kanan
  landed = 0;
  private rest = true;
  private going = 0; // 0 berhenti .. 1 melangkah: menentukan telapak mendarat di depan atau tepat di bawah badan

  /** `shape` = langkah untuk laju yang sudah dihaluskan, supaya lintasan ayunan tidak melompat; `turned` = putaran badan sejak tadi. */
  advance(dt: number, speed: number, turned: number, shape: Stride): void {
    const moving = speed > IDLE_SPEED, now = strideOf(speed);
    if (moving && this.rest) this.phase = (Math.ceil(this.phase / Math.PI - 0.5 - 1e-6) + 0.5) * Math.PI; // satu kaki langsung di tengah ayunan
    if (moving) this.rest = false;
    const turn = this.rest ? 0 : moving ? (speed * dt * Math.PI) / now.step : (dt * Math.PI) / SETTLE;
    this.phase += turn;
    this.going += (Math.min(1, speed * 2) - this.going) * (1 - Math.exp(-25 * dt));
    const { going } = this, g = { ...shape, front: shape.front * going, strike: shape.strike * going, lift: shape.lift * (0.5 + going / 2) };
    for (const f of [this.left, this.right]) this.place(f, dt, turn, speed * dt, turned, TAU * now.duty, g);
    if (!moving) this.rest = home(this.left) && home(this.right);
  }

  private place(f: Leg, dt: number, turn: number, travel: number, turned: number, off: number, g: Stride): void {
    const moving = travel > IDLE_SPEED * dt, at = this.phase + f.shift, ph = at - Math.floor(at / TAU) * TAU, was = ph - turn;
    if (f.air && was < 0) {
      f.air = false; f.up = 0; f.yaw = 0; f.x = this.track(f, g); f.z = f.to - (travel * ph) / turn;
      this.landed++;
    } else if (!f.air) {
      const s = Math.sin(turned), c = Math.cos(turned), x = f.x * c - f.z * s;
      f.z = Math.max(-FAR, f.z * c + f.x * s - travel); f.x = f.side * clamp(x * f.side, 0.02, 0.3); f.yaw = clamp(f.yaw - turned, -MAX_TWIST, MAX_TWIST);
      const from = Math.max(off, was), stretched = f.z < -BACK; // mengerem memperpanjang masa menapak, tapi kaki ada batasnya
      if (turn > 0 && ph < LATE && (stretched || (ph >= off && (moving || !home(f))))) this.lift(f, stretched ? ph : from, stretched ? 0 : (travel * (ph - from)) / turn, g.front);
    }
    if (!f.air) {
      const pitch = stancePitch(f.z, ph / (off * 0.2), g.strike);
      f.pitch = moving ? pitch : f.pitch + (pitch - f.pitch) * (1 - Math.exp(-18 * dt)); // berhenti di tumit: ujung kaki turun pelan, tidak menampar lantai
      return;
    }
    const u = (ph - f.from) / (TAU - f.from), k = smooth(u);
    if (u < 0.55) f.to = g.front; // sesudah itu tempat mendarat sudah pasti, jadi berhenti mendadak tidak menyeret telapak
    f.z = swingZ(u, f.z0, f.to, g);
    f.x = f.x0 + (this.track(f, g) - f.x0) * k;
    f.yaw = f.yaw0 * (1 - k);
    f.up = g.lift * hump(u);
    f.pitch = swingPitch(u, f.pitch0, g);
  }

  private lift(f: Leg, from: number, late: number, to: number): void {
    f.air = true; f.from = from; f.x0 = f.x; f.z0 = f.z + late; f.yaw0 = f.yaw; f.pitch0 = stancePitch(f.z0, 1, 0); f.to = to;
  }

  /** Makin cepat, telapak makin rapat ke garis tengah. */
  private track(f: Leg, g: Stride): number { return f.side * (STAND_X - this.going * (0.016 + 0.05 * Math.max(0, 0.5 - g.duty))); }
}

/** Mata kaki dari telapak: [x, y, z]. */
export function anklePoint(f: Foot, to: [number, number, number]): void {
  const [dz, y] = ankleAt(f.pitch);
  to[0] = f.x + Math.sin(f.yaw) * dz; to[1] = y + f.up; to[2] = f.z + Math.cos(f.yaw) * dz;
}
