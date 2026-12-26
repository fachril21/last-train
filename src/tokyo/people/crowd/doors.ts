import { ARRIVALS_ONLY } from '../../core/plan.ts';
import type { Rng } from '../../core/rng.ts';
import { CARS, DOOR_OFFSETS, type Track } from '../../types.ts';
import type { Nav } from './fields.ts';
import { DOORS, QueueSlots } from './state.ts';

export type Loads = Readonly<Record<string, readonly number[]>>; // id rel -> kepadatan per gerbong, 1 = penuh
export const ALIGHT_ROWS = 3;
const BOARD_DELAY = 0.7, BOARD_GAP = 0.55, ALIGHT_LIMIT = 9;
const ROOM_PER_CAR = 40, UNKNOWN_LOAD = 0.5, STAIR_REACH = 18, FAR_DOOR = 0.12; // orang yang muat di gerbong kosong; seberapa cepat antrean menipis menjauhi tangga

/** Aturan pintu kereta: yang turun didahulukan, dan gerbong penuh tidak bisa dinaiki. */
export class TrainDoors {
  readonly open: Uint8Array;
  private readonly openFor: Float32Array;
  private readonly pull: Float32Array; // daya tarik tiap pintu, dari jaraknya ke tangga
  private readonly alighting: Int16Array; // per pintu: yang belum selesai turun
  private readonly clear: Float32Array; // per pintu: detik sejak semua yang turun sudah lewat
  private readonly room: Int16Array; // per gerbong: tempat tersisa untuk yang naik
  private loads: Loads | undefined;

  constructor(private readonly tracks: readonly Track[], nav: Nav) {
    this.open = new Uint8Array(tracks.length); this.openFor = new Float32Array(tracks.length);
    this.alighting = new Int16Array(tracks.length * DOORS); this.clear = new Float32Array(tracks.length * DOORS);
    this.room = new Int16Array(tracks.length * CARS);
    this.pull = Float32Array.from(tracks.flatMap((t, k) => t.doors.map((d) => (t.toward === ARRIVALS_ONLY ? 0 : FAR_DOOR + Math.exp(-Math.min(...nav.lanes[k >> 1]!.map((l) => Math.abs(d.z - l.foot))) / STAIR_REACH)))));
  }

  /** arrived dipanggil sekali saat pintu sebuah kereta mulai terbuka. */
  update(dt: number, ids: readonly string[], loads: Loads | undefined, arrived: (track: number) => void): void {
    this.loads = loads;
    for (let t = 0; t < this.tracks.length; t++) {
      const now = ids.includes(this.tracks[t]!.id) ? 1 : 0;
      if (now && !this.open[t]) { this.reset(t); arrived(t); }
      this.open[t] = now;
      if (!now) continue;
      this.openFor[t]! += dt;
      for (let d = t * DOORS; d < (t + 1) * DOORS; d++) if (this.alighting[d]! <= 0 || this.openFor[t]! > ALIGHT_LIMIT) this.clear[d]! += dt;
    }
  }

  private reset(t: number): void {
    this.openFor[t] = 0;
    this.alighting.fill(0, t * DOORS, (t + 1) * DOORS); this.clear.fill(0, t * DOORS, (t + 1) * DOORS);
    for (let car = 0; car < CARS; car++) this.room[t * CARS + car] = Math.max(0, Math.ceil((1 - this.load(t, car * DOOR_OFFSETS.length)) * ROOM_PER_CAR));
  }
  private load(track: number, door: number): number { return this.loads?.[this.tracks[track]!.id]?.[Math.floor(door / DOOR_OFFSETS.length)] ?? UNKNOWN_LOAD; }

  /** Pintu dekat tangga lebih ramai, apalagi kalau kereta yang datang memang padat. -1: rel kedatangan saja, tidak ada yang antre. */
  pick(track: number, rng: Rng): number {
    const from = track * DOORS;
    let total = 0;
    for (let d = 0; d < DOORS; d++) total += this.pull[from + d]! * (0.4 + this.load(track, d));
    let left = rng() * total;
    for (let d = 0; d < DOORS; d++) if ((left -= this.pull[from + d]! * (0.4 + this.load(track, d))) < 0) return d;
    return -1;
  }

  /** Kereta padat menurunkan lebih banyak orang. */
  getsOff(track: number, door: number, row: number): boolean { return row < Math.min(ALIGHT_ROWS, Math.max(1, Math.round(this.load(track, door) * ALIGHT_ROWS))); }
  alight(track: number, door: number, change: 1 | -1): void { this.alighting[track * DOORS + door]! += change; }

  /** Ambil satu tempat di gerbong kalau pintunya sudah lega dan masih muat; kalau tidak, tunggu kereta berikutnya. */
  mayBoard(track: number, slot: number, patience: number): boolean {
    const car = track * CARS + QueueSlots.car(slot);
    if (!this.open[track] || this.room[car]! <= 0 || this.clear[track * DOORS + QueueSlots.door(slot)]! < BOARD_DELAY + QueueSlots.depth(slot) * BOARD_GAP + patience) return false;
    this.room[car]!--;
    return true;
  }
}
