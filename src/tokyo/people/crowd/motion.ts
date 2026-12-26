import { type Grid, heightAt, isOpen } from '../../core/plan.ts';
import type { StationPlan } from '../../types.ts';
import { stepLength } from '../gait.ts';
import { type People, Stage } from './state.ts';

const MARGIN = 0.2, PERSONAL = 0.62, PLAYER_ROOM = 1.15, ACCEL = 7, TURN = 7, STAND = 0.12;

export function canStand(g: Grid, x: number, z: number): boolean {
  return isOpen(g, x - MARGIN, z - MARGIN) && isOpen(g, x + MARGIN, z - MARGIN) && isOpen(g, x - MARGIN, z + MARGIN) && isOpen(g, x + MARGIN, z + MARGIN);
}

/** Gerak halus: menuju titik, menepi dari orang lain dan pemain, tidak pernah keluar dari sel terbuka. */
export class Mover {
  private readonly head: Int16Array;
  private readonly link: Int16Array;
  private pushX = 0;
  private pushZ = 0;
  constructor(private readonly p: People, private readonly grid: Grid, private readonly plan: StationPlan) {
    this.head = new Int16Array(grid.cols * grid.rows).fill(-1);
    this.link = new Int16Array(p.count).fill(-1);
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
        const dx = x - p.x[j]!, dz = z - p.z[j]!, d = Math.hypot(dx, dz);
        if (d >= PERSONAL * 1.7) continue;
        const near = Math.max(0, 1 - d / PERSONAL), inv = d > 1e-3 ? 1 / d : 0;
        this.pushX += dx * inv * near * 1.5; this.pushZ += dz * inv * near * 1.5;
        if (-(dx * dirX + dz * dirZ) * inv > 0.6) { const side = 0.4 * (1 - d / (PERSONAL * 1.7)); this.pushX += dirZ * side; this.pushZ -= dirX * side; } // ada orang di depan: geser ke kiri
      }
    }
  }

  private playerPush(i: number, px: number, pz: number, strength: number): void {
    const dx = this.p.x[i]! - px, dz = this.p.z[i]! - pz, d = Math.hypot(dx, dz);
    if (d >= PLAYER_ROOM) return;
    const k = (strength * (1 - d / PLAYER_ROOM)) / Math.max(d, 0.05);
    this.pushX += dx * k + dz * k * 0.5; this.pushZ += dz * k - dx * k * 0.5;
  }

  /** Kembalikan jarak ke target. face: arah hadap saat berdiri. */
  go(i: number, tx: number, tz: number, dt: number, px: number, pz: number, face: number, slotted: boolean): number {
    const { p } = this, dx = tx - p.x[i]!, dz = tz - p.z[i]!, d = Math.hypot(dx, dz), inv = d > 1e-3 ? 1 / d : 0;
    const want = d < 0.04 ? 0 : Math.min(p.pace[i]!, d * 3.2), ux = dx * inv, uz = dz * inv;
    if (slotted) this.pushX = this.pushZ = 0; else this.crowdPush(i, ux * (want > 0.3 ? 1 : 0), uz * (want > 0.3 ? 1 : 0));
    this.playerPush(i, px, pz, 2.4);
    const ease = 1 - Math.exp(-ACCEL * dt);
    p.vx[i]! += (ux * want + this.pushX - p.vx[i]!) * ease;
    p.vz[i]! += (uz * want + this.pushZ - p.vz[i]!) * ease;
    const moved = this.slide(i, dt), speed = moved / Math.max(dt, 1e-4);
    p.stuck[i] = want > 0.5 && speed < want * 0.25 ? p.stuck[i]! + dt : Math.max(0, p.stuck[i]! - dt * 0.7);
    this.animate(i, speed, dt, face);
    return d;
  }

  private slide(i: number, dt: number): number {
    const { p, grid } = this, x = p.x[i]!, z = p.z[i]!, nx = x + p.vx[i]! * dt, nz = z + p.vz[i]! * dt;
    if (canStand(grid, nx, z)) p.x[i] = nx; else p.vx[i] = 0;
    if (canStand(grid, p.x[i]!, nz)) p.z[i] = nz; else p.vz[i] = 0;
    p.y[i] = heightAt(this.plan, p.z[i]!);
    return Math.hypot(p.x[i]! - x, p.z[i]! - z);
  }

  private animate(i: number, speed: number, dt: number, face: number): void {
    const { p } = this, moving = speed > STAND + 0.13, goal = moving ? Math.atan2(p.vx[i]!, p.vz[i]!) : face;
    let turn = goal - p.yaw[i]!;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    p.yaw[i]! += turn * (1 - Math.exp(-TURN * dt));
    p.gait[i]! += (Math.min(1, speed < STAND ? 0 : speed / 1.15) - p.gait[i]!) * (1 - Math.exp(-9 * dt));
    p.phase[i] = (p.phase[i]! + (speed * dt * Math.PI) / stepLength(speed, 0)) % (Math.PI * 2);
  }
}
