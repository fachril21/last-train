import type { Kind, Line, Station, StationId } from '../types.ts';

/** Data siap tampil. UI tidak menghitung aturan game, hanya menggambar ini dan memanggil Actions. */
export interface LegView { readonly lineId: string; readonly letter: string; readonly lineName: string; readonly color: string; readonly from: string; readonly to: string; readonly stopIds: readonly StationId[]; readonly dep: number; readonly arr: number }
export type Mode = 'perjalanan' | 'harian' | 'terakhir' | 'tantangan';
export interface TripCard { readonly mode: Mode; readonly from: Station; readonly to: Station; readonly start: number; readonly target: number; readonly deadline: number | null } // target: jam janji. deadline: paling telat berangkat (mode Kereta Terakhir)
export interface Rival { readonly id: string; readonly label: string; readonly color: string; readonly status: string } // tanpa posisi: tempat lawan membocorkan rute
export interface Step { readonly text: string; readonly detail: string; readonly color: string | null; readonly letter: string | null } // satu petunjuk: apa yang dilakukan sekarang
export interface PlayView {
  readonly trip: TripCard; readonly time: number;
  readonly place: string; readonly placeKanji: string; readonly where: 'aula' | 'peron' | 'kereta';
  readonly step: Step | null; readonly speed: number; // step: jawaban petugas, atau pelajaran di perjalanan pertama; null = kosong. speed: skala waktu, 5 = normal
  readonly stamina: number; readonly spirit: number; readonly pace: 1 | 5; readonly exhausted: boolean;
  readonly primary: string | null; // label tombol E
  readonly canWait: boolean; readonly waiting: boolean;
  readonly riding: null | { readonly line: string; readonly color: string; readonly letter: string; readonly kind: Kind; readonly toward: string; readonly stops: readonly { readonly name: string; readonly time: number; readonly passed: boolean }[]; readonly next: string; readonly car: number; readonly cars: number; readonly alighting: boolean; readonly nearExitCar: number | null };
  readonly notice: string | null; readonly rivals: readonly Rival[]; readonly topView: boolean; readonly muted: boolean;
}
export interface Loss { readonly text: string; readonly minutes: number }
export type Verdict = 'tepat' | 'mepet' | 'telat' | 'kehabisan'; // mepet: sampai kurang dari 3 menit sebelum janji, tetap menang
export interface ResultView {
  readonly trip: TripCard; readonly won: boolean; readonly lost: boolean; readonly verdict: Verdict; // lost: kereta terakhir sudah lewat
  readonly friend: 'lebih cepat' | 'lebih lambat' | null; // temannya, hanya mode tantangan dan kalau sampai
  readonly title: string; readonly summary: string; readonly arrive: number; readonly target: number; readonly best: number;
  readonly mine: readonly LegView[]; readonly bestLegs: readonly LegView[]; readonly losses: readonly Loss[]; readonly shareText: string; readonly challengeCode: string;
  readonly visited: number; readonly totalStations: number; readonly stamps: { readonly total: number; readonly fresh: readonly Station[] }; readonly learned: readonly string[]; // fakta baru di Catatan
}
export interface Actions {
  start(mode: Mode, code?: string): string | null; // dari judul. Kalimat masalah kodenya; null = jalan
  depart(): void; openPhone(open: boolean): void;
  // skip: lompat ke stasiun berikutnya. ridePace: 1 = real time.
  primary(): void; wait(): void; rest(): void; changeCar(delta: 1 | -1): void; ridePace(pace: 1 | 5): void; skip(): void; toggleTop(): void; mute(): void;
  pause(): void; resume(): void; unlockSound(): void; // unlockSound: pengaturan dibuka dari judul, tuasnya harus terdengar
  retry(): void; next(): void; title(): void; stampSound(): void; // stampSound: cap jatuh di layar hasil
}
export interface PauseView { readonly trip: TripCard; readonly time: number }
export interface TitleView { readonly stationCount: number; readonly lineCount: number; readonly visited: number; readonly wins: number; readonly trips: number; readonly stamps: number; readonly daily: Verdict | 'sudah' | null } // daily: hasil percobaan pertama hari ini. 'sudah' = simpanan lama tanpa hasil
export interface Ui {
  readonly songSlot: HTMLElement; // tempat minigame menunggu di HUD
  showTitle(v: TitleView): void;
  /** HP: tujuan, jam janji, dan peta seluruh jaringan, tanpa rute. hereId null = di dalam kereta, posisi tidak diketahui. */
  showPhone(v: { trip: TripCard; time: number; hereId: StationId | null; firstTime: boolean; mood: string } | null): void;
  showPlay(v: PlayView | null): void; // dipanggil ~10x per detik; hanya sentuh DOM yang berubah
  showResult(v: ResultView | null): void;
  showPause(v: PauseView | null): void;
  /** Jeda atau pengaturan sedang menutupi layar. */
  readonly covered: boolean;
  /** Escape: tutup pengaturan atau pertanyaan "Akhiri?". false = tidak ada yang ditutup. */
  back(): boolean;
  toast(text: string): void;
  dispose(): void;
}
export type CreateUi = (root: HTMLElement, data: { stations: readonly Station[]; lines: readonly Line[] }, actions: Actions) => Ui;
