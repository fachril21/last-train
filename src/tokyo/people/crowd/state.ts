import { DOOR_OFFSETS, type Track } from '../../types.ts';

export const Stage = { Hidden: 0, Enter: 1, ToPlatform: 2, Down: 3, WalkIn: 4, Queue: 5, Board: 6, Alight: 7, WalkOut: 8, Up: 9, ToGate: 10, Leave: 11, ToSpot: 12, Dwell: 13 } as const;
export type StageId = (typeof Stage)[keyof typeof Stage];

/** Data semua orang sebagai larik angka: tidak ada alokasi saat berjalan. Sengaja diubah di tempat demi performa. */
export class People {
  readonly x: Float32Array; readonly y: Float32Array; readonly z: Float32Array; readonly yaw: Float32Array;
  readonly vx: Float32Array; readonly vz: Float32Array;
  readonly phase: Float32Array; // fase langkah
  readonly gait: Float32Array; // 0 diam .. 1 jalan
  readonly fade: Float32Array; // 0 tak terlihat .. 1 utuh
  readonly pace: Float32Array; // m/detik
  readonly offX: Float32Array; readonly offZ: Float32Array; // geser pribadi supaya tidak berbaris satu garis
  readonly timer: Float32Array; readonly stuck: Float32Array;
  readonly stage: Uint8Array;
  readonly platform: Int16Array; readonly track: Int16Array; readonly slot: Int32Array; readonly route: Int16Array;
  readonly dest: Int16Array; // 0/1 = pintu keluar barat/timur, 2 + k = peron k
  readonly end: Uint8Array; // tangga yang dipakai di peron ini (urutan di Nav.lanes)
  constructor(readonly count: number) {
    const f = () => new Float32Array(count);
    this.x = f(); this.y = f(); this.z = f(); this.yaw = f(); this.vx = f(); this.vz = f(); this.phase = f(); this.gait = f(); this.fade = f();
    this.pace = f(); this.offX = f(); this.offZ = f(); this.timer = f(); this.stuck = f();
    this.stage = new Uint8Array(count); this.end = new Uint8Array(count); this.dest = new Int16Array(count);
    this.platform = new Int16Array(count); this.track = new Int16Array(count); this.route = new Int16Array(count);
    this.slot = new Int32Array(count).fill(-1);
  }
}

export const DOORS = 12, QUEUE_COLUMNS = 4, QUEUE_DEPTH = 3, PER_DOOR = QUEUE_COLUMNS * QUEUE_DEPTH;
const COLUMN_Z = [-0.62, 0.62, -1.24, 1.24], FIRST = 0.85, SPACING = 0.68;

/** Tempat antre: dua baris di kiri-kanan tanda pintu, tengahnya kosong untuk yang turun; baris luar dipakai kalau yang dalam penuh. Satu nomor = satu tempat. */
export class QueueSlots {
  readonly owner: Int16Array;
  constructor(private readonly tracks: readonly Track[]) { this.owner = new Int16Array(tracks.length * DOORS * PER_DOOR).fill(-1); }

  static track(slot: number): number { return Math.floor(slot / (DOORS * PER_DOOR)); }
  static door(slot: number): number { return Math.floor(slot / PER_DOOR) % DOORS; }
  static car(slot: number): number { return Math.floor(QueueSlots.door(slot) / DOOR_OFFSETS.length); }
  static depth(slot: number): number { return slot % QUEUE_DEPTH; }

  /** Tepi peron ada di x pintu + 0.5 * side; antrean memanjang menjauhi rel. */
  x(slot: number): number {
    const t = this.tracks[QueueSlots.track(slot)]!;
    return t.doors[0]!.x + t.side * (0.5 - FIRST - SPACING * QueueSlots.depth(slot));
  }
  z(slot: number): number {
    const t = this.tracks[QueueSlots.track(slot)]!, column = Math.floor((slot % PER_DOOR) / QUEUE_DEPTH);
    return t.doors[QueueSlots.door(slot)]!.z + COLUMN_Z[column]!;
  }
  /** Ambil tempat terdepan yang kosong di pintu itu; -1 kalau penuh. */
  claim(person: number, track: number, door: number, flip: number): number {
    const base = (track * DOORS + door) * PER_DOOR;
    for (let k = 0; k < PER_DOOR; k++) { // 0..5 dua baris dalam, 6..11 dua baris luar
      const pair = Math.floor(k / (QUEUE_DEPTH * 2)) * 2, slot = base + (pair + ((k + flip) % 2)) * QUEUE_DEPTH + (Math.floor(k / 2) % QUEUE_DEPTH);
      if (this.owner[slot]! < 0) { this.owner[slot] = person; return slot; }
    }
    return -1;
  }
  /** Maju satu tempat kalau depannya kosong. */
  advance(person: number, slot: number): number {
    if (QueueSlots.depth(slot) === 0 || this.owner[slot - 1]! >= 0) return slot;
    this.owner[slot] = -1;
    this.owner[slot - 1] = person;
    return slot - 1;
  }
  release(slot: number): void { if (slot >= 0) this.owner[slot] = -1; }
}
