/** Kontrak bersama. Waktu = detik game sejak 00:00 (lewat tengah malam tetap naik). Jarak = meter. */
export type StationId = string;
export type LineId = string;
export type Kind = 'lokal' | 'cepat';
export type Dir = 1 | -1; // 1 = searah urutan stops, -1 = kebalikannya
export type LinePattern = 'polos' | 'putus' | 'titik' | 'ganda' | 'silang';
export type ExitSide = 'barat' | 'timur';
export interface Point { readonly x: number; readonly z: number }
export interface Rect { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }

export interface Station {
  readonly id: StationId; // slug: 'shibuya'
  readonly name: string; // 'Shibuya'
  readonly kanji: string; // '渋谷'
  readonly lat: number;
  readonly lon: number;
  readonly crowd: number; // 0 sepi .. 1 sangat ramai
  readonly district: string; // satu kalimat pendek bahasa Indonesia tentang daerahnya
  readonly landmark?: string; // slug bangunan khas, mis. 'menara-merah'
}
export interface Line {
  readonly id: LineId;
  readonly letter: string; // 1-2 huruf, unik
  readonly name: string; // nama buatan sendiri, bukan nama/merek operator
  readonly color: string; // '#rrggbb', unik
  readonly pattern: LinePattern;
  readonly stops: readonly StationId[];
  readonly loop: boolean; // true: stasiun terakhir menyambung ke yang pertama (jangan ditulis dua kali)
  readonly underground: boolean;
  readonly headway: number; // menit
  readonly rapidStops?: readonly StationId[]; // subset stops, urutan sama
  readonly rapidHeadway?: number;
}

/** Satu layanan = jalur + jenis. Tiap layanan yang berhenti di stasiun punya satu peron pulau dengan dua rel. */
export interface Service { readonly id: string; readonly line: Line; readonly kind: Kind; readonly stops: readonly StationId[]; readonly headway: number }
export interface Call { readonly station: StationId; readonly arr: number; readonly dep: number }
export interface Run { readonly id: string; readonly service: Service; readonly dir: Dir; readonly destination: string; readonly calls: readonly Call[] }

export interface Track {
  readonly id: string; // `${service.id}:${dir}`
  readonly service: Service;
  readonly dir: Dir;
  readonly number: number; // nomor peron yang dibaca pemain, unik di stasiun
  readonly toward: string; // nama tujuan akhir atau arah lingkar
  readonly x: number; // sumbu rel (= sumbu kereta)
  readonly side: Dir; // letak rel terhadap peron: -1 di barat, 1 di timur. Pintu yang dibuka ada di sisi -side kereta
  readonly doors: readonly Point[]; // CARS*3 titik berdiri di peron, urut gerbong lalu pintu
}
export interface Platform {
  readonly service: Service;
  readonly wing: 'selatan' | 'utara'; // selatan: z positif dari aula; utara: z negatif
  readonly area: Rect; // lantai peron, tinggi PLATFORM_Y
  readonly stair: Rect; // tangga dari aula (y 0) ke peron (y PLATFORM_Y)
  readonly trainZ0: number; // ujung gerbong 0 (z terkecil)
  readonly tracks: readonly [Track, Track];
}
export type PropKind = 'pilar' | 'bangku' | 'mesin-minuman' | 'toko' | 'kios' | 'petugas' | 'loker' | 'gerbang' | 'mesin-tiket';
/** Benda yang memblokir jalan. rect = sel yang ditempati; level = lantai tempat berdiri. */
export interface Prop { readonly kind: PropKind; readonly rect: Rect; readonly y: number; readonly facing: 'utara' | 'selatan' | 'timur' | 'barat'; readonly seed: number }
export interface StationPlan {
  readonly station: Station;
  readonly seed: number;
  readonly hall: Rect; // lantai aula, y 0
  readonly platforms: readonly Platform[];
  readonly props: readonly Prop[];
  readonly gates: Readonly<Record<ExitSide, number>>; // x baris gerbang tiket
  readonly bounds: Rect;
}

export const CARS = 4, CAR_LENGTH = 16, TRAIN_LENGTH = CARS * CAR_LENGTH, CAR_WIDTH = 2.9, CAR_HEIGHT = 2.9;
export const DOOR_OFFSETS = [3, 8, 13] as const; // z pintu di dalam gerbong
export const DOOR_WIDTH = 1.4;
export const PLATFORM_Y = -5, TRACK_BED_Y = -6.2, HALL_CEILING = 4.6;
export const ISLAND_WIDTH = 8, TRACK_GAP = 1.6, PITCH = 16; // TRACK_GAP: tepi peron ke sumbu rel
export const STAIR_LENGTH = 10, STAIR_WIDTH = 4, PLATFORM_LENGTH = 70, HALL_DEPTH = 14;

/** 0 = tengah malam gelap, 1 = siang terang. */
export function daylight(time: number): number {
  const h = (time / 3600) % 24;
  const ramp = (a: number, b: number) => Math.min(1, Math.max(0, (h - a) / (b - a)));
  return h < 12 ? ramp(4.8, 6.8) : 1 - ramp(16.6, 18.6);
}
