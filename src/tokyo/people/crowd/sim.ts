import { heightAt } from '../../core/plan.ts';
import { type Rng, mulberry32 } from '../../core/rng.ts';
import { HALL_DEPTH, type Point, type StationPlan, type Track } from '../../types.ts';
import { type Field, type Nav, buildNav, cellX, cellZ, hallCell } from './fields.ts';
import { Mover, canStand } from './motion.ts';
import { DOORS, People, QueueSlots, Stage, type StageId } from './state.ts';

const MAX_DT = 0.1, FADE_TIME = 0.35, LANE = 2.62, EDGE = 0.28, STUCK_LIMIT = 0.9;
const BOARD_DELAY = 2.4, BOARD_GAP = 0.75, ALIGHT_GAP = 0.6, ALIGHT_PER_DOOR = 3, RESERVE = 0.1, MAX_QUEUED = 0.44;
const NEAR_X = 38, FAR_X = 46, STAIR_VIEW = 11, NO_TARGET = 99999, DEEP = 14, BUSY_PLATFORM = 0.24;

export interface CrowdInput { readonly player: Point; readonly openTracks: readonly string[] }

/** Simulasi murni (tanpa three): orang masuk gerbang, turun, antre, naik kereta; yang turun naik ke aula lalu pindah peron atau keluar. */
export class CrowdSim {
  readonly people: People;
  readonly nav: Nav;
  readonly slots: QueueSlots;
  readonly tracks: readonly Track[];
  private readonly rng: Rng;
  private readonly mover: Mover;
  private readonly open: Uint8Array;
  private readonly openFor: Float32Array;
  private readonly queuedAt: Int16Array; // jumlah antre per peron
  private readonly spotUsed: Uint8Array;
  private hidden = 0;
  private queued = 0;
  private cursor = 0;
  private px = NO_TARGET;
  private pz = NO_TARGET;

  constructor(readonly plan: StationPlan, o: { count: number; seed: number }) {
    const count = Math.max(0, Math.floor(o.count));
    this.people = new People(count);
    this.nav = buildNav(plan);
    this.tracks = plan.platforms.flatMap((p) => p.tracks);
    this.slots = new QueueSlots(this.tracks);
    this.rng = mulberry32(o.seed);
    this.mover = new Mover(this.people, this.nav.grid);
    this.open = new Uint8Array(this.tracks.length);
    this.openFor = new Float32Array(this.tracks.length);
    this.queuedAt = new Int16Array(plan.platforms.length);
    this.spotUsed = new Uint8Array(this.nav.spots.length);
    for (let i = 0; i < count; i++) this.scatter(i);
  }

  update(dt: number, s: CrowdInput): void {
    const step = Math.min(MAX_DT, Math.max(0, dt));
    if (step === 0) return;
    this.px = s.player.x; this.pz = s.player.z;
    this.trackDoors(step, s.openTracks);
    this.mover.index();
    for (let i = 0; i < this.people.count; i++) this.live(i, step);
    if (this.people.count > 0) this.refocus();
  }

  // ---- penempatan awal: langsung menyebar supaya stasiun sudah hidup di detik pertama

  private scatter(i: number): void {
    const { people: p, rng } = this, pick = rng();
    p.pace[i] = 1.05 + rng() * 0.55; p.phase[i] = rng() * 6.28; p.yaw[i] = rng() * 6.28;
    p.offX[i] = rng() * 0.36 - 0.18; p.offZ[i] = rng() * 0.36 - 0.18;
    p.fade[i] = 1;
    if (pick < 0.37 && this.joinQueue(i, this.randomPlatform())) return this.putInSlot(i);
    if (pick < 0.5) return this.scatterPlatform(i);
    if (pick < 0.6 && this.dwellNow(i)) return;
    if (pick < 0.92) return this.scatterHall(i);
    this.hide(i, rng() * 5);
  }

  private putInSlot(i: number): void {
    const { people: p, slots } = this, slot = p.slot[i]!;
    this.warp(i, slots.x(slot), slots.z(slot));
    p.yaw[i] = this.trackFace(p.track[i]!);
    this.setStage(i, Stage.Queue);
  }

  private scatterPlatform(i: number): void {
    const k = this.randomPlatform(), { people: p, rng } = this, a = this.plan.platforms[k]!.area, side = rng() < 0.5 ? 0 : 1;
    p.platform[i] = k; p.track[i] = k * 2 + side;
    this.warp(i, side ? a.x1 - LANE : a.x0 + LANE, a.z0 + 3 + rng() * (a.z1 - a.z0 - 6));
    if (rng() < 0.5 && this.joinQueue(i, k)) this.setStage(i, Stage.WalkIn); else this.setStage(i, Stage.WalkOut);
  }

  private scatterHall(i: number): void {
    const { rng, plan: { hall } } = this;
    for (let tries = 0; tries < 20; tries++) {
      const x = 1 + rng() * (hall.x1 - 2), z = 1 + rng() * (HALL_DEPTH - 2);
      if (!canStand(this.nav.grid, x, z)) continue;
      this.warp(i, x, z);
      return this.chooseInHall(i);
    }
    this.hide(i, 1);
  }

  private dwellNow(i: number): boolean {
    if (!this.pickSpot(i)) return false;
    const spot = this.nav.spots[this.people.route[i]!]!;
    this.warp(i, spot.x, spot.z);
    this.people.yaw[i] = spot.face;
    this.people.timer[i] = 3 + this.rng() * 14;
    this.setStage(i, Stage.Dwell);
    return true;
  }

  // ---- pilihan tujuan

  private randomPlatform(): number {
    const { platforms } = this.plan, n = platforms.length;
    if (n === 0) return -1;
    let best = Math.floor(this.rng() * n);
    const other = Math.floor(this.rng() * n), dist = (k: number) => Math.abs((platforms[k]!.stair.x0 + platforms[k]!.stair.x1) / 2 - this.px);
    if (this.px !== NO_TARGET && dist(other) < dist(best)) best = other; // condong ke peron dekat pemain
    return best;
  }

  /** Di aula, sesudah gerbang: ke peron, ke toko, atau pulang. */
  private chooseInHall(i: number): void {
    const pick = this.rng(), full = this.queued > this.people.count * MAX_QUEUED;
    if (pick < 0.12 && this.pickSpot(i)) return this.setStage(i, Stage.ToSpot);
    if (pick < (full ? 0.2 : 0.72) && this.plan.platforms.length > 0) return this.headFor(i, this.randomPlatform());
    this.headOut(i);
  }

  private headFor(i: number, platform: number): void { this.people.platform[i] = platform; this.setStage(i, Stage.ToPlatform); }

  private headOut(i: number): void {
    const { people: p, plan: { hall } } = this, far = this.rng() < 0.35, west = p.x[i]! < hall.x1 / 2;
    p.gate[i] = west !== far ? 0 : 1;
    p.route[i] = Math.floor(this.rng() * this.nav.gatesOut[0]!.length);
    this.setStage(i, Stage.ToGate);
  }

  private pickSpot(i: number): boolean {
    const n = this.spotUsed.length, first = Math.floor(this.rng() * n);
    for (let k = 0; k < n; k++) {
      const s = (first + k) % n;
      if (this.spotUsed[s]) continue;
      this.spotUsed[s] = 1; this.people.route[i] = s;
      return true;
    }
    return false;
  }

  private joinQueue(i: number, platform: number): boolean {
    if (platform < 0) return false;
    const { rng, people: p } = this, side = rng() < 0.5 ? 0 : 1;
    for (let tries = 0; tries < 6; tries++) {
      const track = platform * 2 + ((side + (tries >> 1)) % 2), slot = this.slots.claim(i, track, Math.floor(rng() * DOORS), rng() < 0.5 ? 1 : 0);
      if (slot < 0) continue;
      p.platform[i] = platform; p.track[i] = track; p.slot[i] = slot;
      this.queued++; this.queuedAt[platform]!++;
      return true;
    }
    return false;
  }

  private leaveQueue(i: number): void {
    const { people: p } = this;
    if (p.slot[i]! < 0) return;
    this.slots.release(p.slot[i]!);
    p.slot[i] = -1;
    this.queued--; this.queuedAt[p.platform[i]!]!--;
  }

  // ---- alat kecil

  private setStage(i: number, stage: StageId): void { this.people.stage[i] = stage; this.people.stuck[i] = 0; }
  private warp(i: number, x: number, z: number): void {
    const { people: p } = this;
    p.x[i] = x; p.z[i] = z; p.y[i] = heightAt(z); p.vx[i] = p.vz[i] = p.gait[i] = 0;
  }
  private hide(i: number, wait: number): void {
    const { people: p } = this;
    this.hidden++;
    p.fade[i] = 0; p.timer[i] = wait;
    this.setStage(i, Stage.Hidden);
  }
  private trackFace(track: number): number { return (this.tracks[track]!.side * Math.PI) / 2; }
  private edgeX(track: number): number { const t = this.tracks[track]!; return t.doors[0]!.x + t.side * (0.5 - EDGE); }
  private laneX(track: number, inward: number): number { const t = this.tracks[track]!; return t.doors[0]!.x + t.side * (0.5 - LANE) - t.side * inward; }

  // ---- kereta

  private trackDoors(dt: number, ids: readonly string[]): void {
    for (let t = 0; t < this.tracks.length; t++) {
      const now = ids.includes(this.tracks[t]!.id) ? 1 : 0;
      if (now && !this.open[t]) { this.openFor[t] = 0; this.unload(t); }
      this.open[t] = now;
      this.openFor[t] = now ? this.openFor[t]! + dt : 0;
    }
  }

  /** Kereta tiba: orang cadangan muncul satu per satu di pintu. */
  private unload(track: number): void {
    const { people: p } = this;
    let left = Math.min(DOORS * ALIGHT_PER_DOOR, this.hidden), k = Math.floor(this.rng() * DOORS);
    for (let i = 0; i < p.count && left > 0; i++) {
      if (p.stage[i] !== Stage.Hidden) continue;
      const door = this.tracks[track]!.doors[k % DOORS]!;
      this.warp(i, this.edgeX(track), door.z + (this.rng() - 0.5) * 0.4);
      p.platform[i] = track >> 1; p.track[i] = track;
      p.yaw[i] = -this.trackFace(track);
      p.timer[i] = 0.15 + Math.floor(k / DOORS) * ALIGHT_GAP + this.rng() * 0.4;
      this.setStage(i, Stage.Alight);
      this.hidden--; left--; k += 5; // loncat pintu supaya merata
      if (k % DOORS === 0) k++;
    }
  }

  /** Pusatkan keramaian di sekitar pemain dengan memindahkan antrean yang tak terlihat, paling banyak satu orang per frame. */
  private refocus(): void {
    const { people: p } = this, i = (this.cursor = (this.cursor + 1) % p.count);
    if (p.stage[i] !== Stage.Queue || this.open[p.track[i]!]) return;
    if (this.pz > 1 && this.pz < HALL_DEPTH - 1) this.refocusFromHall(i); else this.refocusFromPlatform(i);
  }

  /** Pemain di peron: orang dari sayap seberang (terhalang aula) dipindah ke aula, lalu turun ke peron pemain lewat tangga. */
  private refocusFromPlatform(i: number): void {
    const { people: p, plan: { platforms } } = this, south = this.pz > HALL_DEPTH + DEEP;
    if (!south && this.pz > -DEEP) return;
    if ((platforms[p.platform[i]!]!.wing === 'selatan') === south) return;
    const here = platforms.findIndex(({ area: a, wing }) => (wing === 'selatan') === south && this.px >= a.x0 && this.px < a.x1);
    if (here < 0 || this.queuedAt[here]! > p.count * BUSY_PLATFORM || this.queuedAt[p.platform[i]!]! < 6) return;
    this.leaveQueue(i);
    this.scatterHall(i);
    if (p.stage[i] !== Stage.Hidden) this.headFor(i, here);
  }

  private refocusFromHall(i: number): void {
    const { people: p, plan: { platforms } } = this;
    const gap = (k: number) => Math.abs((platforms[k]!.stair.x0 + platforms[k]!.stair.x1) / 2 - this.px), from = p.platform[i]!;
    if (gap(from) < FAR_X) return;
    let best = -1;
    for (let k = 0; k < platforms.length; k++) if (gap(k) < NEAR_X && gap(k) > STAIR_VIEW && (best < 0 || this.queuedAt[k]! < this.queuedAt[best]!)) best = k;
    if (best < 0 || this.queuedAt[best]! > p.count * 0.16 || this.queuedAt[from]! < 6) return;
    this.leaveQueue(i);
    if (this.joinQueue(i, best) || this.joinQueue(i, from)) this.putInSlot(i); else this.hide(i, 1);
  }

  // ---- satu orang, satu langkah

  private live(i: number, dt: number): void {
    const { people: p } = this, stage = p.stage[i];
    if (stage === Stage.Hidden) return this.wait(i, dt);
    if (stage === Stage.Alight && (p.timer[i]! -= dt) > 0) return;
    if (stage !== Stage.Leave && stage !== Stage.Board && p.fade[i]! < 1) p.fade[i] = Math.min(1, p.fade[i]! + dt / FADE_TIME);
    if (stage === Stage.Queue) this.queue(i, dt);
    else if (stage === Stage.Board) this.board(i, dt);
    else if (stage === Stage.Dwell) this.dwell(i, dt);
    else if (stage === Stage.Leave) this.leave(i, dt);
    else if (p.z[i]! >= 0 && p.z[i]! < HALL_DEPTH && stage !== Stage.Up) this.hallWalk(i, dt);
    else this.platformWalk(i, dt);
  }

  private wait(i: number, dt: number): void {
    const { people: p, rng, plan: { hall } } = this;
    p.timer[i]! -= dt;
    if (p.timer[i]! > 0 || this.hidden < p.count * RESERVE) return;
    this.hidden--;
    p.gate[i] = rng() < 0.5 ? 0 : 1;
    p.route[i] = Math.floor(rng() * this.nav.gatesIn[0]!.length);
    this.warp(i, p.gate[i] ? hall.x1 - 0.4 : hall.x0 + 0.4, 3.5 + Math.floor(rng() * 8));
    p.yaw[i] = p.gate[i] ? -Math.PI / 2 : Math.PI / 2;
    this.setStage(i, Stage.Enter);
  }

  private follow(i: number, field: Field, dt: number): number {
    const { people: p, nav } = this, c = hallCell(nav.cols, p.x[i]!, p.z[i]!), lost = p.stuck[i]! > STUCK_LIMIT;
    const t = (lost ? field.step : field.next)[c]!, k = lost ? 0 : 1;
    return this.mover.go(i, cellX(nav.cols, t) + p.offX[i]! * k, cellZ(nav.cols, t) + p.offZ[i]! * k, dt, this.px, this.pz, p.yaw[i]!, false);
  }

  private hallWalk(i: number, dt: number): void {
    const { people: p, nav, plan: { gates } } = this, stage = p.stage[i], x = p.x[i]!;
    if (stage === Stage.Enter) {
      this.follow(i, nav.gatesIn[p.gate[i]!]![p.route[i]!]!, dt);
      if (p.gate[i] ? x < gates.timur : x > gates.barat + 1) this.chooseInHall(i);
    } else if (stage === Stage.ToPlatform) this.follow(i, nav.toPlatform[p.platform[i]!]!, dt);
    else if (stage === Stage.ToGate) {
      this.follow(i, nav.gatesOut[p.gate[i]!]![p.route[i]!]!, dt);
      if (p.gate[i] ? x > gates.timur + 0.5 : x < gates.barat + 0.5) this.setStage(i, Stage.Leave);
    } else if (stage === Stage.ToSpot) {
      const s = nav.spots[p.route[i]!]!;
      this.follow(i, s.field, dt);
      if (Math.hypot(s.x - p.x[i]!, s.z - p.z[i]!) < 0.5) { p.timer[i] = 5 + this.rng() * 12; this.setStage(i, Stage.Dwell); }
    } else this.chooseInHall(i);
  }

  private dwell(i: number, dt: number): void {
    const { people: p } = this, s = this.nav.spots[p.route[i]!]!;
    this.mover.go(i, s.x, s.z, dt, this.px, this.pz, s.face, true);
    if ((p.timer[i]! -= dt) > 0) return;
    this.spotUsed[p.route[i]!] = 0;
    if (this.rng() < 0.6 && this.plan.platforms.length > 0) this.headFor(i, this.randomPlatform()); else this.headOut(i);
  }

  private leave(i: number, dt: number): void {
    const { people: p, plan: { hall } } = this, goal = p.gate[i] ? hall.x1 - 0.3 : hall.x0 + 0.3;
    this.mover.go(i, goal + (p.gate[i] ? 2 : -2), p.z[i]!, dt, this.px, this.pz, p.yaw[i]!, false);
    if (Math.abs(goal - p.x[i]!) > 0.8) return;
    if ((p.fade[i]! -= dt / FADE_TIME) <= 0) this.hide(i, 0.5 + this.rng() * 4);
  }

  /** Tangga dan peron: garis lurus antar lajur, tidak perlu medan arah. */
  private platformWalk(i: number, dt: number): void {
    const { people: p } = this, lane = this.nav.lanes[p.platform[i]!]!, { south, foot } = lane, deep = (p.z[i]! - foot) * south; // deep < 0: masih di tangga
    let stage = p.stage[i]!;
    if (stage === Stage.ToPlatform) { stage = Stage.Down; this.setStage(i, Stage.Down); }
    if (stage === Stage.Down && deep > 0.2) { stage = this.joinQueue(i, p.platform[i]!) ? Stage.WalkIn : Stage.WalkOut; this.setStage(i, stage as StageId); }
    if (stage === Stage.WalkOut && deep < 0) { stage = Stage.Up; this.setStage(i, Stage.Up); }
    const jitter = p.offX[i]! * 0.6;
    let tx = p.x[i]!, tz = p.z[i]!;
    if (stage === Stage.Down) { tx = lane.down + p.offX[i]! * 3; tz += south * 1.8; }
    else if (stage === Stage.Up) { tx = lane.up + p.offX[i]! * 3; tz -= south * 1.8; if (deep < -10.4) return this.chooseInHall(i); }
    else if (stage === Stage.WalkIn) { const goal = this.slots.z(p.slot[i]!); tx = this.laneX(p.track[i]!, jitter); tz += Math.max(-1.8, Math.min(1.8, goal - tz)); if (Math.abs(goal - p.z[i]!) < 0.35) this.setStage(i, Stage.Queue); }
    else if (stage === Stage.Alight) { tx = this.laneX(p.track[i]!, 0); if (Math.abs(tx - p.x[i]!) < 0.4) this.setStage(i, Stage.WalkOut); }
    else if (stage === Stage.WalkOut) { tx = deep < 6 ? lane.up + p.offX[i]! * 3 : this.laneX(p.track[i]!, -0.12 + jitter); tz -= south * 1.8; }
    this.mover.go(i, tx, tz, dt, this.px, this.pz, p.yaw[i]!, false);
  }

  private queue(i: number, dt: number): void {
    const { people: p, slots } = this, track = p.track[i]!;
    const slot = (p.slot[i] = slots.advance(i, p.slot[i]!));
    this.mover.go(i, slots.x(slot) , slots.z(slot) + p.offZ[i]! * 0.4, dt, this.px, this.pz, this.trackFace(track), true);
    if (this.open[track] && this.openFor[track]! > BOARD_DELAY + QueueSlots.depth(slot) * BOARD_GAP + p.offX[i]!) this.setStage(i, Stage.Board);
  }

  private board(i: number, dt: number): void {
    const { people: p } = this, track = p.track[i]!, edge = this.edgeX(track), door = this.tracks[track]!.doors[QueueSlots.door(p.slot[i]!)]!, dz = door.z - p.z[i]!;
    if (!this.open[track] && p.fade[i]! >= 1) return this.setStage(i, Stage.Queue); // pintu keburu tutup: antre lagi
    const lined = Math.abs(dz) < 0.35;
    this.mover.go(i, lined ? edge + this.tracks[track]!.side * 0.5 : p.x[i]!, door.z, dt, this.px, this.pz, this.trackFace(track), true);
    if (!lined || Math.abs(edge - p.x[i]!) > 0.35) return;
    if ((p.fade[i]! -= dt / FADE_TIME) > 0) return;
    this.leaveQueue(i);
    this.hide(i, 1 + this.rng() * 5);
  }
}
