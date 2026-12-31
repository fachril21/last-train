import { type Grid, isOpen } from '../../core/plan.ts';
import { RASA } from '../../core/rasa.ts';
import type { Point } from '../../types.ts';
import type { People } from './state.ts';

const MARGIN = 0.2; // setengah lebar badan terhadap dinding
const EXTRA = 0.3, LOOK = 1, LOOK_RUN = 0.08; // ruang santai di luar jarakOrang; detik melihat ke depan, bertambah menurut laju pemain
const SIDESTEP = 1.2, SIDESTEP_RUN = 0.2, BACK_OFF = 2.8, SOONEST = 0.2, SUDDEN = 0.6, LEAP = 1.5, FASTEST_WALK = 1.7; // meter per detik; SOONEST dan SUDDEN: detik
const IN_GATE = 0.6, AT_GATE = 2, GATE_LOOK = 1.3; // meter dari tengah bukaan gerbang; detik
const DOOR_SIDE = 0.55, AT_DOOR = 1.2; // meter
const PROBE = 0.4, LOYAL = 0.5, SQUEEZE = 0.25; // meter: langkah coba, condong ke sisi yang sudah dipilih, kekurangan jarak yang masih bisa dilewati miring
const FIRM = 40, FOLLOW = 25, CARRY = 10, JUMP = 1; // laju per detik: mengembalikan jarak, menyamakan letak pemain, meneruskan geseran ke langkahnya; meter: lebih dari ini berarti pindah tempat
const SLOW = 0.5, TOUCH = 0.08, BRUSH = 0.27, CROSS = 3.5; // m/dtk: pemain dianggap diam; meter: serapat ini ke dinding, bahu bersinggungan; m/dtk: menyeberang di depan pemain

export function canStand(g: Grid, x: number, z: number): boolean {
  return isOpen(g, x - MARGIN, z - MARGIN) && isOpen(g, x + MARGIN, z - MARGIN) && isOpen(g, x - MARGIN, z + MARGIN) && isOpen(g, x + MARGIN, z + MARGIN);
}

/** Cara orang memberi jalan ke pemain: melihatnya datang lalu menepi, dan tidak pernah lebih dekat dari RASA.jarakOrang. Pemain tidak pernah didorong. */
export class Dodge {
  /** Kecepatan menepi hasil steer(). */
  x = 0;
  z = 0;
  haste = 0; // 0 santai .. 1 pemain sudah di depan mata
  hold = 0; // 1 = lorongnya sempit: batal maju dulu
  px = Infinity;
  pz = Infinity;
  private vx = 0;
  private vz = 0;
  private speed = 0;
  private room = 0; // jarak yang nyaman
  private look = 0;
  private reach = 0; // lebih jauh dari ini tidak perlu dihitung
  private readonly side: Int8Array; // sisi yang sudah dipilih, supaya tidak bimbang di tengah jalan
  constructor(private readonly p: People, private readonly grid: Grid) { this.side = new Int8Array(p.count); }

  /** Pemain dihitung 60 kali per detik tapi orang bergerak tiap gambar: letaknya diteruskan dengan kecepatannya supaya dorongannya tidak bergerigi. */
  see(dt: number, at: Point, vel: Point | undefined): void {
    this.vx = vel?.x ?? 0; this.vz = vel?.z ?? 0; this.speed = Math.hypot(this.vx, this.vz);
    this.room = RASA.jarakOrang + EXTRA; this.look = LOOK + LOOK_RUN * this.speed; this.reach = this.look * (this.speed + FASTEST_WALK) + this.room;
    const x = this.px + this.vx * dt, z = this.pz + this.vz * dt, k = vel && Math.abs(at.x - x) + Math.abs(at.z - z) < JUMP ? 1 - Math.exp(-FOLLOW * dt) : 1;
    this.px = k === 1 ? at.x : x + (at.x - x) * k; this.pz = k === 1 ? at.z : z + (at.z - z) * k;
  }

  /** Pemain segera melewati bukaan di (x, z) dari seberang orang ini: silakan lewat dulu. */
  comingThrough(i: number, x: number, z: number): boolean {
    const gap = this.p.x[i]! - x, dx = x - this.px, dz = z - this.pz, d = Math.hypot(dx, dz);
    return Math.abs(gap) > IN_GATE && Math.abs(gap) < AT_GATE && gap * dx > 0 && d < this.speed * GATE_LOOK && dx * this.vx + dz * this.vz > 0.6 * d * this.speed;
  }

  /** Pemain berdiri menutup bukaan gerbang ini. */
  blocks(x: number, z: number): boolean { return this.speed < SLOW && Math.abs(this.px - x) < 0.8 && Math.abs(this.pz - z) < 0.8; }

  /** z untuk lewat di pintu kereta yang tengahnya di (x, middle): `z` semula, atau di samping pemain kalau ia berdiri di sana. */
  throughDoor(i: number, x: number, middle: number, z: number): number {
    const off = this.pz - middle;
    if (Math.abs(off) > DOOR_SIDE * 2 || Math.abs(this.px - x) > AT_DOOR) return z;
    return middle + (Math.abs(off) > 0.15 ? -Math.sign(off) : i % 2 ? 1 : -1) * DOOR_SIDE;
  }

  near(i: number, reach: number): boolean { const x = this.p.x[i]! - this.px, z = this.p.z[i]! - this.pz; return x * x + z * z < reach * reach; }

  /** Isi x dan z dengan kecepatan menepi kalau dengan niat jalan (wx, wz) orang ini akan berpapasan terlalu dekat. */
  steer(i: number, wx: number, wz: number): void {
    const { p, side } = this, rx = p.x[i]! - this.px, rz = p.z[i]! - this.pz, { room, look, reach } = this;
    this.x = this.z = this.haste = this.hold = 0;
    if (Math.abs(rx) > reach || Math.abs(rz) > reach) { side[i] = 0; return; }
    const ux = wx - this.vx, uz = wz - this.vz, u = Math.hypot(ux, uz), t = u > 0.1 ? Math.min(look, -(rx * ux + rz * uz) / (u * u)) : 0;
    if (t <= 0) { // tidak makin dekat: cukup beri ruang
      const d = Math.hypot(rx, rz), k = d < room ? (1.5 * (room - d)) / Math.max(d, 0.05) : 0;
      side[i] = 0; this.x = rx * k; this.z = rz * k;
      return;
    }
    const miss = Math.hypot(rx + ux * t, rz + uz * t);
    if (miss >= room) { side[i] = 0; return; }
    const nx = -uz / u, nz = ux / u, off = rx * nx + rz * nz, sure = Math.min(1, (room - miss) * 4), way = this.choose(i, nx, nz, off, t);
    side[i] = way; this.haste = sure * Math.max(0, 1 - t / SUDDEN);
    if (!way) return this.backOff(sure);
    if (this.space(i, nx * way, nz * way, room - off * way) === 0) { this.hold = sure; return; } // sudah merapat ke dinding: diam saja sampai pemain lewat
    const v = sure * Math.min(this.stride() + LEAP * this.haste, (room - off * way) / Math.max(t, SOONEST));
    this.x = nx * way * v; this.z = nz * way * v;
  }

  private stride(): number { return SIDESTEP + SIDESTEP_RUN * this.speed; }

  /** Seberapa jauh bisa menepi ke arah itu sebelum dinding. */
  private space(i: number, dx: number, dz: number, need: number): number {
    const { p, grid } = this, half = Math.min(PROBE, need), x = p.x[i]!, z = p.z[i]!;
    return canStand(grid, x + dx * need, z + dz * need) ? need : canStand(grid, x + dx * half, z + dz * half) ? half : 0;
  }

  /** 1 atau -1: sisi yang jaraknya cukup dan paling dekat, condong ke pilihan sebelumnya. 0: dua-duanya buntu. */
  private choose(i: number, nx: number, nz: number, off: number, t: number): number {
    let best = 0, least = Infinity, tight = Infinity;
    for (let s = -1; s <= 1; s += 2) {
      const need = this.room - off * s, space = this.space(i, nx * s, nz * s, need), lack = RASA.jarakOrang - off * s;
      const cost = Math.max(0, lack - Math.min(space, this.stride() * t)) * 4 + need * 0.3 - (this.side[i] === s ? LOYAL : 0);
      tight = Math.min(tight, lack - space);
      if (cost < least) { least = cost; best = s; }
    }
    return tight > SQUEEZE ? 0 : best;
  }

  /** Lorong terlalu sempit untuk berpapasan: jalan searah pemain sampai lega. */
  private backOff(sure: number): void {
    const k = (sure * Math.min(BACK_OFF, this.speed)) / Math.max(this.speed, 0.1);
    this.x = this.vx * k; this.z = this.vz * k; this.hold = sure;
  }

  /** Masih terlalu dekat: orangnya yang bergeser, di dalam lantai yang boleh diinjak. */
  part(i: number, dt: number): void {
    const { p, grid } = this, x = p.x[i]!, z = p.z[i]!, rx = x - this.px, rz = z - this.pz, d = Math.hypot(rx, rz), lack = RASA.jarakOrang - d;
    if (lack <= 0) return;
    const push = lack * (1 - Math.exp(-FIRM * dt)), away = d > 0.01 ? push / d : 0;
    let mx = away ? rx * away : push, mz = rz * away;
    if (this.speed > SLOW) {
      const nx = -this.vz / this.speed, nz = this.vx / this.speed, off = rx * nx + rz * nz, s = off < 0 ? -1 : 1;
      if (!canStand(grid, x + nx * s * TOUCH, z + nz * s * TOUCH)) { // terjepit dinding: merapat dan biarkan pemain lewat, atau pindah ke sisi yang lega. Jangan sampai terseret di depannya
        if (Math.abs(off) >= BRUSH) return;
        mx -= nx * s * CROSS * dt; mz -= nz * s * CROSS * dt;
      }
    }
    if (!this.shift(i, x + mx, z)) mz = (Math.sign(mz) || 1) * push;
    if (!this.shift(i, p.x[i]!, z + mz) && p.x[i] === x) this.shift(i, x + (Math.sign(mx) || 1) * push, z);
    const k = 1 - Math.exp(-CARRY * dt); // terbawa sedikit, jadi langkahnya berlanjut dan tidak berhenti mendadak
    p.vx[i]! += ((p.x[i]! - x) / dt - p.vx[i]!) * k; p.vz[i]! += ((p.z[i]! - z) / dt - p.vz[i]!) * k;
  }

  /** Pindahkan kalau muat. Dibulatkan dulu seperti yang disimpan. */
  private shift(i: number, x: number, z: number): boolean {
    const fx = Math.fround(x), fz = Math.fround(z);
    if (!canStand(this.grid, fx, fz)) return false;
    this.p.x[i] = fx; this.p.z[i] = fz;
    return true;
  }
}
