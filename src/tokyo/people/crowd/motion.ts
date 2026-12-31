import { type Grid, heightAt } from '../../core/plan.ts';
import { RASA } from '../../core/rasa.ts';
import type { StationPlan } from '../../types.ts';
import { stepLength } from '../gait.ts';
import { Dodge, canStand } from './dodge.ts';
import { type People, Stage } from './state.ts';

const PERSONAL = 0.62, ACCEL = 7, HURRY = 10, TURN = 7, STAND = 0.12;
const ROOM_MAKING = 2.2, AT_SLOT = 0.9; // meter: antrean sedekat ini ke pemain saling memberi ruang; sedekat ini ke tempatnya orang menepi tanpa memutar badan

/** Gerak halus: menuju titik, menepi dari orang lain dan pemain, tidak pernah keluar dari sel terbuka. */
export class Mover {
  private readonly head: Int16Array;
  private readonly link: Int16Array;
  readonly dodge: Dodge;
  private pushX = 0;
  private pushZ = 0;
  private goalX = 0;
  private goalZ = 0;
  constructor(private readonly p: People, private readonly grid: Grid, private readonly plan: StationPlan) {
    this.head = new Int16Array(grid.cols * grid.rows).fill(-1);
    this.link = new Int16Array(p.count).fill(-1);
    this.dodge = new Dodge(p, grid);
  }

  /** Susun ulang daftar orang per sel; dipanggil sekali per frame. */
  index(): void {
    const { p, head, link, grid } = this;
    head.fill(-1);
    for (let i = 0; i < p.count; i++) {
      if (p.stage[i] === Stage.Hidden) continue;
      const c = (Math.floor(p.z[i]!) - grid.z0) * grid.cols + Math.floor(p.x[i]!) - grid.x0;
      link[i] = head[c]!;
      head[c] = i;
    }
  }

  private crowdPush(i: number, dirX: number, dirZ: number): void {
    const { p, head, link, grid } = this, x = p.x[i]!, z = p.z[i]!, cx = Math.floor(x) - grid.x0, cz = Math.floor(z) - grid.z0;
    this.pushX = this.pushZ = 0;
    for (let gz = Math.max(0, cz - 1); gz <= Math.min(grid.rows - 1, cz + 1); gz++) for (let gx = Math.max(0, cx - 1); gx <= Math.min(grid.cols - 1, cx + 1); gx++) {
      for (let j = head[gz * grid.cols + gx]!; j >= 0; j = link[j]!) {
        if (j === i) continue;
        const dx = x - p.x[j]!, dz = z - p.z[j]!, d = Math.sqrt(dx * dx + dz * dz); // jauh lebih murah dari hypot, dan ini bagian terpanas
        if (d >= PERSONAL * 1.7) continue;
        const near = Math.max(0, 1 - d / PERSONAL), inv = d > 1e-3 ? 1 / d : 0;
        this.pushX += dx * inv * near * 1.5; this.pushZ += dz * inv * near * 1.5;
        if (-(dx * dirX + dz * dirZ) * inv > 0.6) { const side = 0.4 * (1 - d / (PERSONAL * 1.7)); this.pushX += dirZ * side; this.pushZ -= dirX * side; } // ada orang di depan: geser ke kiri
      }
    }
  }

  /** Satu langkah menuju (tx, tz). face: arah hadap saat berdiri. slotted: punya tempat tetap (antre, bersandar), jadi menepi lalu kembali. */
  go(i: number, tx: number, tz: number, dt: number, face: number, slotted: boolean): void {
    const { p, dodge } = this, x = p.x[i]!, z = p.z[i]!, aside = this.taken(i, tx, tz), dx = (aside ? this.goalX : tx) - x, dz = (aside ? this.goalZ : tz) - z, d = Math.hypot(dx, dz), inv = d > 1e-3 ? 1 / d : 0;
    const want = d < 0.04 ? 0 : Math.min(p.pace[i]!, d * 3.2), ux = dx * inv, uz = dz * inv, ahead = !slotted && want > 0.3 ? 1 : 0;
    if (slotted && !dodge.near(i, ROOM_MAKING)) this.pushX = this.pushZ = 0; else this.crowdPush(i, ux * ahead, uz * ahead);
    const plan = Math.min(want, d);
    dodge.steer(i, ux * plan, uz * plan);
    const on = want * (1 - dodge.hold), ease = 1 - Math.exp(-(ACCEL + HURRY * dodge.haste) * dt);
    p.vx[i]! += (ux * on + this.pushX + dodge.x - p.vx[i]!) * ease;
    p.vz[i]! += (uz * on + this.pushZ + dodge.z - p.vz[i]!) * ease;
    this.slide(i, dt);
    dodge.part(i, dt);
    p.y[i] = heightAt(this.plan, p.z[i]!);
    const speed = Math.hypot(p.x[i]! - x, p.z[i]! - z) / Math.max(dt, 1e-4);
    p.stuck[i] = want > 0.5 && speed < want * 0.25 ? p.stuck[i]! + dt : Math.max(0, p.stuck[i]! - dt * 0.7);
    const walks = speed > STAND + 0.13 && !(slotted && d < AT_SLOT), back = p.vx[i]! * ux + p.vz[i]! * uz < 0; // terdesak mundur: tetap menghadap tujuannya
    this.animate(i, speed, dt, !walks ? face : back ? Math.atan2(ux, uz) : Math.atan2(p.vx[i]!, p.vz[i]!));
  }

  /** Pemain berdiri di tempat yang dituju: tunggu di sampingnya. */
  private taken(i: number, tx: number, tz: number): boolean {
    const { p, dodge: { px, pz } } = this, gap = RASA.jarakOrang + 0.05;
    if (Math.abs(tx - px) >= gap || Math.abs(tz - pz) >= gap || Math.hypot(tx - px, tz - pz) >= gap) return false;
    const rx = p.x[i]! - px, rz = p.z[i]! - pz, d = Math.max(Math.hypot(rx, rz), 0.01);
    this.goalX = px + (rx / d) * gap; this.goalZ = pz + (rz / d) * gap;
    return true;
  }

  private slide(i: number, dt: number): void {
    const { p, grid } = this, x = p.x[i]!, z = p.z[i]!, nx = Math.fround(x + p.vx[i]! * dt), nz = Math.fround(z + p.vz[i]! * dt); // dibulatkan seperti yang disimpan: selisih sekecil apa pun di tepi dinding mengunci orang selamanya
    if (canStand(grid, nx, z)) p.x[i] = nx; else p.vx[i] = 0;
    if (canStand(grid, p.x[i]!, nz)) p.z[i] = nz; else p.vz[i] = 0;
  }

  private animate(i: number, speed: number, dt: number, goal: number): void {
    const { p } = this;
    let turn = goal - p.yaw[i]!;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    p.yaw[i]! += turn * (1 - Math.exp(-TURN * dt));
    p.gait[i]! += (Math.min(1, speed < STAND ? 0 : speed / 1.15) - p.gait[i]!) * (1 - Math.exp(-9 * dt));
    p.phase[i] = (p.phase[i]! + (speed * dt * Math.PI) / stepLength(speed, 0)) % (Math.PI * 2);
  }
}
