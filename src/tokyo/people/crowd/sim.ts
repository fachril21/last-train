import { type Rng, mulberry32 } from '../../core/rng.ts';
import { GATE_OPENINGS, heightAt } from '../../core/plan.ts';
import type { Point, StationPlan, Track } from '../../types.ts';
import { ALIGHT_ROWS, type Loads, TrainDoors } from './doors.ts';
import { type Field, type Lane, type Nav, IN_ROWS, OUT_ROWS, SpotUse, buildNav, cellX, cellZ, hallAt, hallCell, wayOut, wayTo } from './fields.ts';
import { canStand } from './dodge.ts';
import { Mover } from './motion.ts';
import { DOORS, People, QueueSlots, Stage, type StageId } from './state.ts';

const MAX_DT = 0.1, FADE_TIME = 0.35, LANE = 2.62, EDGE = 0.28, STUCK_LIMIT = 0.9;
const SPAWN_ROOM = 1.5, GATE_VIEW = 4, ALIGHT_GAP = 0.55, RESERVE = 0.1, MAX_QUEUED = 0.44;
const NEAR_X = 38, FAR_X = 46, STAIR_VIEW = 11, NO_TARGET = 99999, DEEP = 4, BUSY_PLATFORM = 0.24, BUSY_HALL = 0.36;

export interface CrowdInput { readonly player: Point; readonly vel?: Point; readonly openTracks: readonly string[]; readonly loads?: Loads; readonly clear?: number } // clear: jarak dari player yang dikosongkan dari gambar, untuk kamera judul

/** Simulasi murni (tanpa three): orang masuk gerbang, turun, antre, naik kereta; yang turun naik ke aula lalu pindah peron atau keluar. */
export class CrowdSim {
  readonly people: People;
  readonly nav: Nav;
  readonly slots: QueueSlots;
  readonly tracks: readonly Track[];
  private readonly rng: Rng;
  private readonly mover: Mover;
  private readonly doors: TrainDoors;
  private readonly queuedAt: Int16Array; // jumlah antre per peron
  private readonly spots: SpotUse;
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
    this.mover = new Mover(this.people, this.nav.grid, plan);
    this.doors = new TrainDoors(this.tracks, this.nav);
    this.queuedAt = new Int16Array(plan.platforms.length);
    this.spots = new SpotUse(this.nav.spots);
    for (let i = 0; i < count; i++) this.scatter(i);
  }

  update(dt: number, s: CrowdInput): void {
    const step = Math.min(MAX_DT, Math.max(0, dt));
    if (step === 0) return;
    this.px = s.player.x; this.pz = s.player.z;
    this.doors.update(step, s.openTracks, s.loads, this.arrive);
    this.mover.dodge.see(step, s.player, s.vel);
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
    if (pick < 0.92) return this.scatterHall(i, Math.floor(rng() * this.nav.halls.length));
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
    if (rng() < 0.5 && this.joinQueue(i, k)) this.setStage(i, Stage.WalkIn); else this.walkOut(i);
  }

  private scatterHall(i: number, h: number): void {
    const { rng } = this, hall = this.nav.halls[h]!;
    for (let tries = 0; tries < 20; tries++) {
      const x = 1 + rng() * (hall.x1 - 2), z = hall.z0 + 1 + rng() * (hall.z1 - hall.z0 - 2);
      if (!canStand(this.nav.grid, x, z)) continue;
      this.warp(i, x, z);
      return this.chooseInHall(i);
    }
    this.hide(i, 1);
  }

  private dwellNow(i: number): boolean {
    if (!this.pickSpot(i, Math.floor(this.rng() * this.nav.halls.length))) return false;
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
    if (pick < 0.12 && this.pickSpot(i, hallAt(this.nav.halls, this.people.z[i]!))) return this.setStage(i, Stage.ToSpot);
    if (pick < (full ? 0.2 : 0.72) && this.plan.platforms.length > 0) return this.headFor(i, this.randomPlatform());
    this.headOut(i);
  }

  private headFor(i: number, platform: number): void { this.people.dest[i] = 2 + platform; if (!this.proceed(i)) this.headOut(i); }

  private headOut(i: number): void {
    const { people: p, nav, plan: { gates } } = this, h = hallAt(nav.halls, p.z[i]!);
    p.dest[i] = this.pickExit((exit) => wayTo(nav, gates, h, p.x[i]!, exit).meters);
    if (!this.proceed(i)) this.hide(i, 1 + this.rng() * 5); // denah sebagian: tidak ada jalan pulang dari aula ini
  }

  /** Kebanyakan lewat pintu terdekat; sebagian memang perlu pintu yang satunya. */
  private pickExit(metersTo: (exit: number) => number): number {
    const west = metersTo(0), east = metersTo(1), near = west <= east ? 0 : 1;
    return Number.isFinite(west + east) && this.rng() < 0.35 ? 1 - near : near;
  }

  /** Lanjutkan ke `dest` dari aula tempat orang ini berdiri: ke gerbang, atau ke tangga berikutnya. */
  private proceed(i: number): boolean {
    const { people: p, nav, plan: { gates } } = this, way = wayTo(nav, gates, hallAt(nav.halls, p.z[i]!), p.x[i]!, p.dest[i]!);
    if (!Number.isFinite(way.meters)) return false;
    if (way.lane) this.enterBy(i, way.lane); else { p.route[i] = Math.floor(this.rng() * nav.gatesOut[0]!.length); this.setStage(i, Stage.ToGate); }
    return true;
  }
  private enterBy(i: number, lane: Lane): void {
    const { people: p } = this;
    p.platform[i] = lane.platform; p.end[i] = this.nav.lanes[lane.platform]!.indexOf(lane);
    this.setStage(i, Stage.ToPlatform);
  }

  /** Di peron: pilih tujuan (pulang atau pindah peron), lalu tangga yang paling dekat ke sana. */
  private walkOut(i: number): void {
    const { people: p, nav, plan: { gates } } = this, k = p.platform[i]!, metersTo = (exit: number) => { const l = wayOut(nav, gates, k, p.z[i]!, exit); return l ? Math.abs(p.z[i]! - l.foot) + wayTo(nav, gates, l.hall, l.mid, exit).meters : Infinity; };
    const other = this.rng() < 0.4 ? this.randomPlatform() : k;
    p.dest[i] = other === k ? this.pickExit(metersTo) : 2 + other;
    this.leaveBy(i, wayOut(nav, gates, k, p.z[i]!, p.dest[i]!) ?? nav.lanes[k]![0]);
  }
  private leaveBy(i: number, lane: Lane | undefined): void {
    const { people: p } = this;
    if (!lane) return this.hide(i, 1);
    p.end[i] = this.nav.lanes[lane.platform]!.indexOf(lane);
    this.setStage(i, Stage.WalkOut);
  }

  private pickSpot(i: number, hall: number): boolean { return (this.people.route[i] = this.spots.take(hall, this.rng())) >= 0; }

  private joinQueue(i: number, platform: number): boolean {
    if (platform < 0) return false;
    const { rng, people: p } = this, side = rng() < 0.5 ? 0 : 1;
    for (let tries = 0; tries < 6; tries++) {
      const track = platform * 2 + ((side + (tries >> 1)) % 2), door = this.doors.pick(track, rng), slot = door < 0 ? -1 : this.slots.claim(i, track, door, rng() < 0.5 ? 1 : 0);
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
    p.x[i] = x; p.z[i] = z; p.y[i] = heightAt(this.plan, z); p.vx[i] = p.vz[i] = p.gait[i] = 0;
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

  /** Kereta tiba: orang cadangan muncul satu per satu di pintu. */
  private readonly arrive = (track: number): void => {
    const { people: p, rng } = this, first = Math.floor(rng() * DOORS);
    for (let k = 0, i = 0; k < DOORS * ALIGHT_ROWS; k++) {
      const row = Math.floor(k / DOORS), door = (first + k * 5) % DOORS; // loncat pintu supaya merata
      if (!this.doors.getsOff(track, door, row)) continue;
      while (i < p.count && p.stage[i] !== Stage.Hidden) i++;
      if (i >= p.count) return;
      this.alight(i, track, door, 0.15 + row * ALIGHT_GAP + rng() * 0.3);
    }
  };
  private alight(i: number, track: number, door: number, wait: number): void {
    const { people: p } = this;
    this.warp(i, this.edgeX(track), this.tracks[track]!.doors[door]!.z + (this.rng() - 0.5) * 0.4);
    p.platform[i] = track >> 1; p.track[i] = track; p.route[i] = door; p.end[i] = 0; p.yaw[i] = -this.trackFace(track); p.timer[i] = wait;
    this.setStage(i, Stage.Alight);
    this.doors.alight(track, door, 1);
    this.hidden--;
  }

  /** Pusatkan keramaian di sekitar pemain dengan memindahkan orang yang tak terlihat, paling banyak satu orang per frame. */
  private refocus(): void {
    const { people: p, nav } = this, i = (this.cursor = (this.cursor + 1) % p.count), hall = hallAt(nav.halls, this.pz), stage = p.stage[i]!;
    if (hall >= 0 && (stage === Stage.ToPlatform || stage === Stage.ToGate) && hallAt(nav.halls, p.z[i]!) !== hall) return this.refocusHall(i, hall);
    if (stage !== Stage.Queue || this.doors.open[p.track[i]!]) return;
    if (hall >= 0) this.refocusFromHall(i, hall); else this.refocusFromPlatform(i);
  }

  /** Orang di aula lain muncul dari tangga di aula pemain, seperti baru turun dari kereta. */
  private refocusHall(i: number, hall: number): void {
    const { people: p, nav, rng } = this;
    let here = 0;
    for (let k = 0; k < p.count; k++) if (p.stage[k] !== Stage.Hidden && hallAt(nav.halls, p.z[k]!) === hall) here++;
    const lane = nav.lanes[Math.floor(rng() * nav.lanes.length)]?.find((l) => l.hall === hall), gap = lane ? Math.abs(lane.mid - this.px) : 0;
    if (!lane || gap < STAIR_VIEW || gap > FAR_X || here > p.count * BUSY_HALL) return;
    this.warp(i, lane.up, lane.foot - lane.dir * lane.run * rng() * 0.5);
    p.platform[i] = lane.platform; p.end[i] = nav.lanes[lane.platform]!.indexOf(lane);
    const other = this.randomPlatform();
    p.dest[i] = rng() < 0.5 && other !== lane.platform ? 2 + other : this.pickExit((exit) => wayTo(nav, this.plan.gates, hall, lane.mid, exit).meters);
    this.setStage(i, Stage.Up);
  }

  /** Pemain di peron: orang dari sayap seberang (terhalang aula) dipindah ke aula, lalu turun ke peron pemain lewat tangga yang jauh dari pemain. */
  private refocusFromPlatform(i: number): void {
    const { people: p, plan: { platforms } } = this;
    const here = platforms.findIndex(({ area: a }) => this.px >= a.x0 && this.px < a.x1 && this.pz >= a.z0 + DEEP && this.pz < a.z1 - DEEP);
    if (here < 0 || platforms[p.platform[i]!]!.wing === platforms[here]!.wing) return;
    if (this.queuedAt[here]! > p.count * BUSY_PLATFORM || this.queuedAt[p.platform[i]!]! < 6) return;
    const away = (l: Lane) => Math.abs(l.foot - this.pz), lane = this.nav.lanes[here]!.reduce<Lane | null>((a, b) => (a && away(a) > away(b) ? a : b), null);
    if (!lane) return;
    this.leaveQueue(i);
    this.scatterHall(i, lane.hall);
    if (p.stage[i] === Stage.Hidden) return;
    this.freeSpot(i);
    p.dest[i] = 2 + here;
    this.enterBy(i, lane);
  }

  private refocusFromHall(i: number, hall: number): void {
    const { people: p, plan: { platforms }, nav } = this;
    const gap = (k: number) => Math.abs((platforms[k]!.stair.x0 + platforms[k]!.stair.x1) / 2 - this.px), from = p.platform[i]!;
    if (gap(from) < FAR_X) return;
    let best = -1;
    for (let k = 0; k < platforms.length; k++) if (gap(k) < NEAR_X && gap(k) > STAIR_VIEW && nav.lanes[k]!.some((l) => l.hall === hall) && (best < 0 || this.queuedAt[k]! < this.queuedAt[best]!)) best = k;
    if (best < 0 || this.queuedAt[best]! > p.count * 0.16 || this.queuedAt[from]! < 6) return;
    this.leaveQueue(i);
    if (this.joinQueue(i, best) || this.joinQueue(i, from)) this.putInSlot(i); else this.hide(i, 1);
  }

  // ---- satu orang, satu langkah

  private live(i: number, dt: number): void {
    const { people: p } = this, stage = p.stage[i];
    if (stage === Stage.Hidden) return this.wait(i, dt);
    if (stage === Stage.Alight && (p.timer[i]! -= dt) > 0) return;
    if (stage === Stage.Alight && p.fade[i] === 0) p.z[i] = this.mover.dodge.throughDoor(i, this.edgeX(p.track[i]!), this.tracks[p.track[i]!]!.doors[p.route[i]!]!.z, p.z[i]!);
    if (stage !== Stage.Leave && stage !== Stage.Board && p.fade[i]! < 1) p.fade[i] = Math.min(1, p.fade[i]! + dt / FADE_TIME);
    if (stage === Stage.Queue) this.queue(i, dt);
    else if (stage === Stage.Board) this.board(i, dt);
    else if (stage === Stage.Dwell) this.dwell(i, dt);
    else if (stage === Stage.Leave) this.leave(i, dt);
    else if (stage !== Stage.Up && hallAt(this.nav.halls, p.z[i]!) >= 0) this.hallWalk(i, dt);
    else this.platformWalk(i, dt);
  }

  private wait(i: number, dt: number): void {
    const { people: p, rng, nav } = this;
    p.timer[i]! -= dt;
    if (p.timer[i]! > 0 || this.hidden < p.count * RESERVE) return;
    const gate = rng() < 0.5 ? 0 : 1, h = nav.exitHall[gate]!, hall = nav.halls[h]!;
    if (!nav.lanes.some((pair) => pair.some((l) => l.hall === h))) { p.timer[i] = 1; return; } // denah sebagian: dari pintu ini tidak ke mana-mana
    const x = gate ? hall.x1 - 0.4 : hall.x0 + 0.4, z = hall.z0 + 3.5 + Math.floor(rng() * 8);
    if (Math.hypot(x - this.px, z - this.pz) < SPAWN_ROOM) return; // jangan muncul di badan pemain
    this.hidden--;
    p.dest[i] = gate;
    p.route[i] = Math.floor(rng() * nav.gatesIn[0]!.length);
    this.warp(i, x, z);
    p.yaw[i] = gate ? -Math.PI / 2 : Math.PI / 2;
    this.setStage(i, Stage.Enter);
  }

  private follow(i: number, field: Field, dt: number): void {
    const { people: p, nav } = this, { z0 } = nav.halls[hallAt(nav.halls, p.z[i]!)]!, c = hallCell(nav.cols, p.x[i]!, p.z[i]!, z0), lost = p.stuck[i]! > STUCK_LIMIT;
    const t = (lost ? field.step : field.next)[c]!, k = lost ? 0 : 1;
    this.mover.go(i, cellX(nav.cols, t) + p.offX[i]! * k, cellZ(nav.cols, t, z0) + p.offZ[i]! * k, dt, p.yaw[i]!, false);
  }

  private hallWalk(i: number, dt: number): void {
    const { people: p, nav, plan: { gates } } = this, stage = p.stage[i], x = p.x[i]!, gate = p.dest[i]!;
    if (stage === Stage.Enter || stage === Stage.ToGate) {
      const rows = stage === Stage.Enter ? IN_ROWS : OUT_ROWS, line = (gate ? gates.timur : gates.barat) + 0.5, { dodge } = this.mover;
      if (dodge.comingThrough(i, line, p.z[i]!)) { this.mover.go(i, x, p.z[i]!, dt, p.yaw[i]!, false); return; }
      if (dodge.near(i, GATE_VIEW) && dodge.blocks(line, nav.halls[nav.exitHall[gate]!]!.z0 + GATE_OPENINGS[rows[p.route[i]!]!]! + 0.5)) p.route[i] = (p.route[i]! + 1) % rows.length;
    }
    if (stage === Stage.Enter) {
      this.follow(i, nav.gatesIn[gate]![p.route[i]!]!, dt);
      if (gate ? x < gates.timur : x > gates.barat + 1) this.chooseInHall(i);
    } else if (stage === Stage.ToPlatform) this.follow(i, nav.lanes[p.platform[i]!]![p.end[i]!]!.field, dt);
    else if (stage === Stage.ToGate) {
      this.follow(i, nav.gatesOut[gate]![p.route[i]!]!, dt);
      if (gate ? x > gates.timur + 0.5 : x < gates.barat + 0.5) this.setStage(i, Stage.Leave);
    } else if (stage === Stage.ToSpot) {
      const s = nav.spots[p.route[i]!]!;
      this.follow(i, s.field, dt);
      if (Math.hypot(s.x - p.x[i]!, s.z - p.z[i]!) < 0.5) { p.timer[i] = 5 + this.rng() * 12; this.setStage(i, Stage.Dwell); }
    } else this.chooseInHall(i);
  }

  private freeSpot(i: number): void { if (this.people.stage[i] === Stage.ToSpot || this.people.stage[i] === Stage.Dwell) this.spots.free(this.people.route[i]!); }

  private dwell(i: number, dt: number): void {
    const { people: p } = this, s = this.nav.spots[p.route[i]!]!;
    this.mover.go(i, s.x, s.z, dt, s.face, true);
    if ((p.timer[i]! -= dt) > 0) return;
    this.freeSpot(i);
    if (this.rng() < 0.6 && this.plan.platforms.length > 0) this.headFor(i, this.randomPlatform()); else this.headOut(i);
  }

  private leave(i: number, dt: number): void {
    const { people: p, plan: { hall, gates } } = this, goal = p.dest[i] ? hall.x1 - 0.3 : hall.x0 + 0.3;
    this.mover.go(i, goal + (p.dest[i] ? 2 : -2), p.z[i]!, dt, p.yaw[i]!, false);
    if (p.dest[i] ? p.x[i]! < gates.timur + 0.4 : p.x[i]! > gates.barat + 0.6) return this.setStage(i, Stage.ToGate);
    if (Math.abs(goal - p.x[i]!) > 0.8) return;
    if ((p.fade[i]! -= dt / FADE_TIME) <= 0) this.hide(i, 0.5 + this.rng() * 4);
  }

  /** Tangga dan peron: garis lurus antar lajur, tidak perlu medan arah. */
  private platformWalk(i: number, dt: number): void {
    const { people: p } = this, k = p.platform[i]!, lane = this.nav.lanes[k]![p.end[i]!]!, { dir } = lane, deep = (p.z[i]! - lane.foot) * dir; // deep < 0: masih di tangga
    let stage = p.stage[i]!;
    if (stage === Stage.ToPlatform) { stage = Stage.Down; this.setStage(i, Stage.Down); }
    if (stage === Stage.Down && deep > 0.2) return this.stepOnto(i, k);
    if (stage === Stage.WalkOut && deep < 0) { stage = Stage.Up; this.setStage(i, Stage.Up); }
    const jitter = p.offX[i]! * 0.6;
    let tx = p.x[i]!, tz = p.z[i]!;
    if (stage === Stage.Down) { tx = lane.down + p.offX[i]! * 3; tz += dir * 1.8; }
    else if (stage === Stage.Up) { tx = lane.up + p.offX[i]! * 3; tz -= dir * 1.8; if (deep < -lane.run - 0.4) { if (!this.proceed(i)) this.headOut(i); return; } }
    else if (stage === Stage.WalkIn) { const goal = this.slots.z(p.slot[i]!); tx = this.laneX(p.track[i]!, jitter); tz += Math.max(-1.8, Math.min(1.8, goal - tz)); if (Math.abs(goal - p.z[i]!) < 0.35) this.setStage(i, Stage.Queue); }
    else if (stage === Stage.Alight) { tx = this.laneX(p.track[i]!, 0); if (Math.abs(tx - p.x[i]!) < 0.4) { this.doors.alight(p.track[i]!, p.route[i]!, -1); return this.walkOut(i); } }
    else if (stage === Stage.WalkOut) { tx = deep < 6 ? lane.up + p.offX[i]! * 3 : this.laneX(p.track[i]!, -0.12 + jitter); tz -= dir * 1.8; }
    if (p.stuck[i]! > STUCK_LIMIT && (stage === Stage.WalkIn || stage === Stage.WalkOut)) tz = p.z[i]!; // tertahan tiang karena terdesak antrean: kembali ke lajur dulu
    this.mover.go(i, tx, tz, dt, p.yaw[i]!, false);
  }

  /** Kaki tangga: antre kalau ini peronnya, kalau tidak terus ke tangga di ujung satunya. */
  private stepOnto(i: number, k: number): void {
    const { people: p, nav } = this, mine = p.dest[i] === 2 + k;
    if (mine && this.joinQueue(i, k)) return this.setStage(i, Stage.WalkIn);
    const lane = nav.lanes[k]![p.end[i]!]!, other = nav.lanes[k]!.find((l) => l !== lane);
    p.track[i] = k * 2 + (lane.dir > 0 ? 1 : 0); // berjalan di kiri
    if (mine || !other) this.walkOut(i); else this.leaveBy(i, other);
  }

  private queue(i: number, dt: number): void {
    const { people: p, slots } = this, track = p.track[i]!;
    const slot = (p.slot[i] = slots.advance(i, p.slot[i]!));
    this.mover.go(i, slots.x(slot), slots.z(slot) + p.offZ[i]! * 0.4, dt, this.trackFace(track), true);
    if (this.doors.mayBoard(track, slot, p.offX[i]!)) this.setStage(i, Stage.Board);
  }

  private board(i: number, dt: number): void {
    const { people: p } = this, track = p.track[i]!, edge = this.edgeX(track), door = this.tracks[track]!.doors[QueueSlots.door(p.slot[i]!)]!, z = this.mover.dodge.throughDoor(i, edge, door.z, door.z), dz = z - p.z[i]!;
    if (!this.doors.open[track] && p.fade[i]! >= 1) return this.setStage(i, Stage.Queue); // pintu keburu tutup: antre lagi
    const lined = Math.abs(dz) < 0.35;
    this.mover.go(i, lined ? edge + this.tracks[track]!.side * 0.5 : p.x[i]!, z, dt, this.trackFace(track), true);
    if (!lined || Math.abs(edge - p.x[i]!) > 0.35) return;
    if ((p.fade[i]! -= dt / FADE_TIME) > 0) return;
    this.leaveQueue(i);
    this.hide(i, 1 + this.rng() * 5);
  }
}
