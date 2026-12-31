import { heightAt } from '../core/plan.ts';
import type { Platform, PropKind, Rect, StationPlan } from '../types.ts';
import { STAIR_HEAD } from '../world/station/kit.ts';
import { ceilingOf } from '../world/station/papan.ts';

const PAD = 0.2, EPS = 1e-4, EYE = 1.5, // PAD di bawah jari-jari badan pemain (0,3), supaya kamera boleh di mana pun pemain boleh berdiri
  RAILS = 3, EDGE = 0.1, // kamera boleh melayang sejauh ini di atas rel; kalau ada kereta, cukup sampai tepi peron
  OVER = 4, // meter ekstra per meter pandangan lewat di atas benda: benda rendah tidak mendadak menahan kamera
  STAIR_ROOM = STAIR_HEAD - 0.5, LINTEL = STAIR_HEAD - 0.25, HALL_ROOM = 0.45, OPEN_ROOF = 3.1, TUNNEL_ROOF = 3.3, RISE = 0.6, // RISE: plafon naik pelan sejak mulut tangga atau papan gerbang
  GATE_ROOM = 2.65, GATE_HALF = 0.35, CLOSING = 0.8, HEAD_START = 0.6, SLOPE = 0.5, // SLOPE: naiknya kamera per meter mendekati benda yang akan dilewatinya dari atas
  POLE = 0.76; // jari-jari lingkaran di luar sudut tiang
/** Benda lebar yang menahan kamera, setinggi gambarnya. Yang tidak ada di sini cukup memudar (tembus.ts) atau terlalu rendah untuk menutupi. */
const TALL: Readonly<Partial<Record<PropKind, number>>> = { toko: 3.05, kios: 2.62, petugas: 2.98, loker: 2.05, 'mesin-minuman': 1.86, 'mesin-tiket': 2.35 };

const EXITS = ['barat', 'timur'] as const;
interface Box extends Rect { readonly top: number }
interface Spot { x: number; z: number }
/** Sisi peron yang menyempit saat ada kereta. close: 0 lega .. 1 + HEAD_START rapat penuh. */
interface Side { readonly platform: Platform; readonly dir: 1 | -1; close: number; busy: boolean }

const smooth = (v: number): number => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };
const away = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

/** Ruang yang boleh ditempati kamera di satu stasiun: dihitung dari denah, bukan dari segitiga gambarnya. */
export class CameraRoom {
  private readonly halls: readonly Rect[];
  private readonly stairs: readonly Rect[];
  private readonly boxes: readonly Box[];
  private readonly sides: readonly Side[];
  private readonly poles: readonly Spot[];

  constructor(private readonly plan: StationPlan) {
    this.halls = plan.halls.map((h) => ({ x0: h.x0 + PAD, x1: h.x1 - PAD, z0: h.z0 + PAD, z1: h.z1 - PAD }));
    this.stairs = plan.platforms.flatMap((p) => (p.far ? [p.stair, p.far] : [p.stair]));
    this.boxes = plan.props.flatMap(({ kind, rect: r, y }) => { const top = TALL[kind]; return top ? [{ x0: r.x0 - PAD, x1: r.x1 + PAD, z0: r.z0 - PAD, z1: r.z1 + PAD, top: y + top + PAD }] : []; });
    this.poles = plan.props.flatMap(({ kind, rect: r }) => (kind === 'pilar' ? [{ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }] : []));
    this.sides = plan.platforms.flatMap((platform) => ([-1, 1] as const).map((dir) => ({ platform, dir, close: 0, busy: false })));
  }

  /** Kereta di sisi ini sedang atau sebentar lagi memenuhi rel di dekat kamera. */
  occupy(platform: Platform, dir: 1 | -1): void { for (const s of this.sides) if (s.platform === platform && s.dir === dir) s.busy = true; }
  /** Rapatkan sisi yang ditandai, longgarkan sisanya. */
  settle(dt: number): void {
    for (const s of this.sides) { s.close = Math.min(1 + HEAD_START, Math.max(0, s.close + (s.busy ? dt : -dt) / CLOSING)); s.busy = false; }
  }

  /** Tepi peron i sisi dir. early: sebelum benar-benar merapat, supaya kamera sudah menepi lebih dulu. */
  private edge(i: number, early: boolean): number {
    const { platform: { area: a }, dir, close } = this.sides[i]!, out = RAILS - (RAILS + EDGE) * smooth(early ? close : close - HEAD_START);
    return dir < 0 ? a.x0 - out : a.x1 + out;
  }

  /** Meter mendatar dari dalam satu ruang ke batasnya; 0 kalau titiknya di luar ruang itu. */
  private leave(x: number, z: number, dx: number, dz: number, x0: number, x1: number, z0: number, z1: number): number {
    if (x < x0 - EPS || x > x1 + EPS || z < z0 - EPS || z > z1 + EPS) return 0;
    const tx = dx > EPS ? (x1 - x) / dx : dx < -EPS ? (x0 - x) / dx : Infinity, tz = dz > EPS ? (z1 - z) / dz : dz < -EPS ? (z0 - z) / dz : Infinity;
    return Math.max(0, Math.min(tx, tz));
  }

  private furthest(x: number, z: number, dx: number, dz: number, early: boolean): number {
    let best = 0;
    for (const h of this.halls) best = Math.max(best, this.leave(x, z, dx, dz, h.x0, h.x1, h.z0, h.z1));
    for (const s of this.stairs) best = Math.max(best, this.leave(x, z, dx, dz, s.x0 + PAD, s.x1 - PAD, s.z0 - PAD - 0.1, s.z1 + PAD + 0.1));
    for (let i = 0; i < this.sides.length; i += 2) { const { area: a } = this.sides[i]!.platform; best = Math.max(best, this.leave(x, z, dx, dz, this.edge(i, early), this.edge(i + 1, early), a.z0 + PAD, a.z1 - PAD)); }
    return best;
  }

  /** Jarak mendatar terjauh dari (x, z) ke arah satuan (dx, dz) sebelum dinding atau benda lebar. Garis pandang naik `slope` per meter dari kepala. */
  reach(x: number, z: number, floor: number, dx: number, dz: number, slope: number, max: number, early = false): number {
    let t = 0;
    for (let i = 0; i < 6 && t < max; i++) { const more = this.furthest(x + dx * t, z + dz * t, dx, dz, early); if (more < EPS) break; t += more; }
    let limit = Math.min(t, max);
    for (const b of this.boxes) {
      const gap = away(b, x, z);
      if (gap >= limit || gap === 0) continue;
      const near = Math.max(dx === 0 ? (x > b.x0 && x < b.x1 ? -Infinity : Infinity) : Math.min((b.x0 - x) / dx, (b.x1 - x) / dx), dz === 0 ? (z > b.z0 && z < b.z1 ? -Infinity : Infinity) : Math.min((b.z0 - z) / dz, (b.z1 - z) / dz));
      const far = Math.min(dx === 0 ? Infinity : Math.max((b.x0 - x) / dx, (b.x1 - x) / dx), dz === 0 ? Infinity : Math.max((b.z0 - z) / dz, (b.z1 - z) / dz));
      if (near > far || near < 0) continue;
      limit = Math.min(limit, near + OVER * Math.max(0, floor + EYE + slope * near - b.top));
    }
    return limit;
  }

  /** Titik terdekat yang masih di dalam ruang. Pemain sendiri boleh sedikit di luar, misalnya di ambang pintu kereta. */
  inside(x: number, z: number, out: Spot): Spot {
    out.x = x; out.z = z; this.best = Infinity;
    for (const h of this.halls) this.closer(x, z, h.x0, h.x1, h.z0, h.z1, out);
    for (const s of this.stairs) this.closer(x, z, s.x0 + PAD, s.x1 - PAD, s.z0 - PAD, s.z1 + PAD, out);
    for (let i = 0; i < this.sides.length; i += 2) { const { area: a } = this.sides[i]!.platform; this.closer(x, z, this.edge(i, false), this.edge(i + 1, false), a.z0 + PAD, a.z1 - PAD, out); }
    return out;
  }
  private best = 0;
  private closer(x: number, z: number, x0: number, x1: number, z0: number, z1: number, out: Spot): void {
    const cx = Math.min(x1, Math.max(x0, x)), cz = Math.min(z1, Math.max(z0, z)), d = Math.hypot(cx - x, cz - z);
    if (d < this.best) { this.best = d; out.x = cx; out.z = cz; }
  }

  /** Tinggi kamera supaya garis pandangnya lewat di bawah ambang atas mulut tangga, saat pemain (x, z) di tangga dan kamera masih di luarnya. */
  underLintel(x: number, z: number, floor: number, cameraZ: number): number {
    for (const s of this.stairs) {
      if (x < s.x0 || x > s.x1 || z <= s.z0 || z >= s.z1) continue;
      const mouth = cameraZ < s.z0 ? s.z0 : cameraZ > s.z1 ? s.z1 : null;
      if (mouth === null) return Infinity;
      const top = heightAt(this.plan, mouth) + LINTEL;
      return top + (top - floor - EYE) * Math.abs((cameraZ - mouth) / (z - mouth));
    }
    return Infinity;
  }

  /** Kamera menyusur keliling tiang ke sisi yang dituju, paling jauh `most` meter sekali geser, tidak menembusnya. */
  aroundPoles(at: Spot, goalX: number, goalZ: number, fromX: number, fromZ: number, most: number): void {
    for (const p of this.poles) {
      const dx = at.x - p.x, dz = at.z - p.z;
      if (Math.abs(dx) >= POLE || Math.abs(dz) >= POLE || Math.hypot(dx, dz) >= POLE) continue;
      const to = Math.atan2(goalX - p.x, goalZ - p.z), beside = Math.hypot(fromX - p.x, fromZ - p.z) < POLE + most, from = beside ? Math.atan2(fromX - p.x, fromZ - p.z) : to;
      const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from)), angle = from + Math.min(most / POLE, Math.max(-most / POLE, turn));
      at.x = p.x + Math.sin(angle) * POLE; at.z = p.z + Math.cos(angle) * POLE;
    }
  }

  /** Tinggi kamera paling rendah di atas atau di dekat toko dan kios. */
  over(x: number, z: number, floor: number): number {
    let low = -Infinity;
    for (const b of this.boxes) if (b.top > floor) low = Math.max(low, b.top - SLOPE * away(b, x, z));
    return low;
  }

  /** Tinggi kamera paling atas di titik ini. Menurun pelan ke arah mulut tangga dan papan di atas gerbang, tidak mendadak. */
  ceiling(x: number, z: number): number {
    const { plan } = this, hall = plan.halls.find((h) => z >= h.z0 && z <= h.z1), first = plan.platforms.find((p) => (p.wing === 'selatan' ? z > plan.hall.z1 : z < plan.hall.z0));
    let top = hall || !first ? ceilingOf(plan) - HALL_ROOM : first.y + (first.service.line.underground ? TUNNEL_ROOF : OPEN_ROOF);
    for (const s of this.stairs) {
      const d = away(s, x, z);
      if (d === 0 && !hall) return heightAt(plan, z) + STAIR_ROOM;
      top = Math.min(top, heightAt(plan, Math.min(s.z1, Math.max(s.z0, z))) + STAIR_ROOM + RISE * d);
    }
    for (const side of EXITS) if (hall === plan.exitHall[side]) top = Math.min(top, GATE_ROOM + RISE * Math.max(0, Math.abs(x - plan.gates[side] - 0.5) - GATE_HALF));
    return top;
  }
}
