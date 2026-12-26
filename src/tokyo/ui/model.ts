import type { Kind, Line, Station, StationId } from '../types.ts';

/** Data siap tampil. UI tidak menghitung aturan game, hanya menggambar ini dan memanggil Actions. */
export interface LegView { readonly lineId: string; readonly letter: string; readonly lineName: string; readonly color: string; readonly kind: Kind; readonly toward: string; readonly from: string; readonly to: string; readonly stopIds: readonly StationId[]; readonly dep: number; readonly arr: number; readonly trackNumber: number }
export interface RouteView { readonly id: string; readonly arrive: number; readonly minutes: number; readonly transfers: number; readonly walkMinutes: number; readonly fare: number; readonly tags: readonly string[]; readonly legs: readonly LegView[]; readonly warning: string | null }
export type Mode = 'perjalanan' | 'harian' | 'terakhir' | 'tantangan';
export interface TripCard { readonly mode: Mode; readonly from: Station; readonly to: Station; readonly start: number; readonly exit: string; readonly deadline: number | null } // deadline: paling telat berangkat menurut HP
export interface Rival { readonly id: string; readonly label: string; readonly color: string; readonly stationName: string; readonly status: string }
export interface Step { readonly text: string; readonly detail: string; readonly color: string | null; readonly letter: string | null } // satu petunjuk: apa yang dilakukan sekarang
export interface PlayView {
  readonly trip: TripCard; readonly time: number; readonly target: number; // jam tiba menurut HP saat berangkat
  readonly place: string; readonly placeKanji: string; readonly where: 'aula' | 'peron' | 'kereta';
  readonly step: Step; readonly speed: number; // skala waktu; 5 = normal
  readonly stamina: number; readonly spirit: number; readonly help: boolean; readonly pace: 1 | 5; readonly exhausted: boolean;
  readonly primary: string | null; // label tombol E
  readonly canWait: boolean; readonly waiting: boolean;
  readonly riding: null | { readonly line: string; readonly color: string; readonly letter: string; readonly kind: Kind; readonly toward: string; readonly stops: readonly { readonly name: string; readonly time: number; readonly passed: boolean }[]; readonly next: string; readonly car: number; readonly cars: number; readonly alighting: boolean; readonly nearExitCar: number | null };
  readonly notice: string | null; readonly rivals: readonly Rival[]; readonly topView: boolean; readonly muted: boolean;
}
export interface Loss { readonly text: string; readonly minutes: number }
export interface ResultView {
  readonly trip: TripCard; readonly won: boolean; readonly lost: boolean; // lost: kereta terakhir sudah lewat
  readonly title: string; readonly summary: string; readonly arrive: number; readonly target: number; readonly best: number;
  readonly mine: readonly LegView[]; readonly bestLegs: readonly LegView[]; readonly losses: readonly Loss[]; readonly shareText: string; readonly challengeCode: string;
  readonly visited: number; readonly totalStations: number; readonly stamps: { readonly total: number; readonly fresh: readonly { readonly name: string; readonly kanji: string }[] }; readonly learned: readonly string[]; // fakta baru di Catatan
}
export interface Actions {
  start(mode: Mode, code?: string): void; // dari judul
  chooseRoute(routeId: string): void; replan(): void; openPhone(open: boolean): void;
  // skip: lompat ke stasiun berikutnya. ridePace: 1 = real time.
  primary(): void; wait(): void; rest(): void; changeCar(delta: 1 | -1): void; help(): void; ridePace(pace: 1 | 5): void; skip(): void; toggleTop(): void; mute(): void;
  retry(): void; next(): void; title(): void;
}
export interface TitleView { readonly stationCount: number; readonly lineCount: number; readonly visited: number; readonly wins: number; readonly trips: number; readonly stamps: number; readonly dailyDone: boolean }
export interface Ui {
  readonly songSlot: HTMLElement; // tempat minigame menunggu di HUD
  showTitle(v: TitleView): void;
  /** HP: layar pilih rute + peta seluruh jaringan. phoneOpen dipakai juga saat bermain. */
  showPhone(v: { trip: TripCard; time: number; hereId: StationId; routes: readonly RouteView[]; chosen: string | null; firstTime: boolean; help: boolean; mood: string } | null): void;
  showPlay(v: PlayView | null): void; // dipanggil ~10x per detik; hanya sentuh DOM yang berubah
  showResult(v: ResultView | null): void;
  toast(text: string): void;
  dispose(): void;
}
export type CreateUi = (root: HTMLElement, data: { stations: readonly Station[]; lines: readonly Line[] }, actions: Actions) => Ui;
