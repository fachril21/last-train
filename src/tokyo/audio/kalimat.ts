import { LINE_JA, STATION_KANA } from '../data/bacaan.ts';
import { LINES, STATIONS } from '../data/tokyo.ts';
import type { Kind, LineId, StationId } from '../types.ts';

export type Announcement =
  | { readonly kind: 'datang'; readonly track: number; readonly line: LineId; readonly service: Kind; readonly toward: readonly StationId[] } // kereta masuk peron
  | { readonly kind: 'menutup'; readonly track: number } // pintu di peron akan menutup
  | { readonly kind: 'berangkat'; readonly line: LineId; readonly service: Kind; readonly toward: readonly StationId[]; readonly next: StationId } // di kereta, setelah berangkat
  | { readonly kind: 'berikutnya'; readonly station: StationId; readonly transfers: readonly LineId[] } // di kereta, menjelang stasiun
  | { readonly kind: 'terakhir'; readonly station: StationId } // stasiun akhir
  | { readonly kind: 'gangguan'; readonly line: LineId; readonly minutes: number }
  | { readonly kind: 'tutup'; readonly track: number } // tangga ke peron itu ditutup, pakai yang di ujung satunya
  | { readonly kind: 'penuh'; readonly track: number }; // semua gerbong penuh

/** clips = urutan berkas public/suara/<suara>/<id>.mp3; ja = kalimat utuh; id = terjemahan untuk layar. */
export interface Sentence { readonly clips: readonly string[]; readonly ja: string; readonly id: string }
interface Clip { readonly ja: string; readonly kana: string }

export const MAX_TRACK = 18, MAX_MINUTES = 30;
const clip = (ja: string, kana: string): Clip => ({ ja, kana });
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Kana ditulis menurut bunyi (partikel は = わ) dan tanda baca di ujungnya menentukan nada: 、 menggantung, 。 selesai. */
const PHRASES = {
  jeda: clip('、', ''), titik: clip('。', ''), // hening pendek dan panjang
  lokal: clip('各駅停車', 'かくえきていしゃ、'), cepat: clip('快速', 'かいそく、'),
  mamonaku: clip('まもなく', 'まもなく、'), tsugi: clip('次は', 'つぎわ、'), shuten: clip('終点', 'しゅうてん、'), desu: clip('です', 'です。'),
  'yuki-ga': clip('行きが参ります', 'ゆきが まいります。'), 'homen-ga': clip('方面行きが参ります', 'ほうめんゆきが まいります。'), 'tomari-ga': clip('当駅止まりの電車が参ります', 'とうえきどまりの でんしゃが まいります。'),
  'yuki-desu': clip('行きです', 'ゆきです。'), 'homen-desu': clip('方面行きです', 'ほうめんゆきです。'), densha: clip('この電車は', 'このでんしゃわ、'),
  kuning: clip('危ないですから、黄色い線の内側までお下がりください', 'あぶないですから、きいろいせんの うちがわまで おさがりください。'),
  menutup: clip('ドアが閉まります', 'ドアが しまります。'), chui: clip('ご注意ください', 'ごちゅうい ください。'),
  norikae: clip('お乗り換えです', 'おのりかえです。'),
  wasuremono: clip('お忘れ物のないよう、ご注意ください', 'おわすれものの ないよう、ごちゅういください。'),
  terimakasih: clip('ご乗車ありがとうございました', 'ごじょうしゃ ありがとうございました。'),
  oshirase: clip('お客様にお知らせいたします', 'おきゃくさまに おしらせ いたします。'), tadaima: clip('ただいま', 'ただいま、'),
  okure: clip('遅れて運転しております', 'おくれて うんてんして おります。'),
  maaf: clip('ご迷惑をおかけいたしますことを、お詫びいたします', 'ごめいわくお おかけいたしますことお、おわび いたします。'),
  kaidan: clip('階段は、工事のため通行止めです', 'かいだんわ、こうじのため、つうこうどめです。'), hantai: clip('反対側の階段をご利用ください', 'はんたいがわの かいだんお ごりよう ください。'),
  konzatsu: clip('電車は、大変混雑しております', 'でんしゃわ、たいへん こんざつして おります。'), 'tsugi-densha': clip('次の電車をご利用ください', 'つぎの でんしゃお ごりよう ください。'),
} as const satisfies Record<string, Clip>;
type Phrase = keyof typeof PHRASES;

const TENS = ['', 'じゅう', 'にじゅう', 'さんじゅう'], UNITS = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
const MINUTE_UNITS = ['', 'いっぷん', 'にふん', 'さんぷん', 'よんぷん', 'ごふん', 'ろっぷん', 'ななふん', 'はっぷん', 'きゅうふん'];
const numberKana = (n: number) => TENS[Math.floor(n / 10)]! + UNITS[n % 10]!;
const minuteKana = (n: number) => (n % 10 ? TENS[Math.floor(n / 10)]! + MINUTE_UNITS[n % 10]! : TENS[n / 10]!.replace(/う$/, 'っぷん'));

const stations = new Map(STATIONS.map((s) => [s.id, s])), lines = new Map(LINES.map((l) => [l.id, l]));

/** Semua klip yang bisa dipakai kalimat; dibaca juga oleh dev/suara/buat.py. */
export const CLIPS: Readonly<Record<string, Clip>> = {
  ...PHRASES,
  ...Object.fromEntries(upTo(MAX_TRACK).flatMap((n) => [[`no-${n}`, clip(`${n}番線`, `${numberKana(n)}ばんせん、`)], [`no-${n}-ni`, clip(`${n}番線に`, `${numberKana(n)}ばんせんに、`)]])),
  ...Object.fromEntries(upTo(MAX_MINUTES).map((n) => [`menit-${n}`, clip(`約${n}分`, `やく${minuteKana(n)}、`)])),
  ...Object.fromEntries(LINES.flatMap((l) => { const { ja, kana } = LINE_JA[l.id]!; return [[`jalur-${l.id}`, clip(ja, `${kana}、`)], [`jalur-${l.id}-wa`, clip(`${ja}は`, `${kana}わ、`)]]; })),
  ...Object.fromEntries(STATIONS.map((s) => [`st-${s.id}`, clip(s.kanji, `${STATION_KANA[s.id]!}、`)])),
};

type Part = Phrase | `no-${number}` | `no-${number}-ni` | `menit-${number}` | `jalur-${string}` | `st-${string}`;
const joined = (ids: readonly Part[]): Part[] => ids.flatMap((id, i) => (i ? ['jeda', id] as const : [id]));
const toward = (ids: readonly StationId[]): Part[] => joined(ids.map((id): Part => `st-${id}`));
const twice = (id: StationId): Part[] => [`st-${id}`, 'jeda', `st-${id}`, 'desu']; // nama stasiun diulang seperti di kereta sungguhan

function arriving(a: Extract<Announcement, { kind: 'datang' }>): Part[] {
  const end: Part = !a.toward.length ? 'tomari-ga' : a.toward.length > 1 ? 'homen-ga' : 'yuki-ga';
  return ['mamonaku', 'jeda', `no-${a.track}-ni`, 'jeda', `jalur-${a.line}`, a.service, 'jeda', ...toward(a.toward), end, 'titik', 'kuning'];
}
function departed(a: Extract<Announcement, { kind: 'berangkat' }>): Part[] {
  const end: Part = !a.toward.length ? 'desu' : a.toward.length > 1 ? 'homen-desu' : 'yuki-desu';
  return ['densha', 'jeda', `jalur-${a.line}`, a.service, ...(a.toward.length ? ['jeda'] as const : []), ...toward(a.toward), end, 'titik', 'tsugi', 'jeda', ...twice(a.next)];
}
function nextStop(a: Extract<Announcement, { kind: 'berikutnya' }>): Part[] {
  const change = a.transfers.map((id, i): Part => (i === a.transfers.length - 1 ? `jalur-${id}-wa` : `jalur-${id}`));
  return ['mamonaku', 'jeda', ...twice(a.station), ...(change.length ? ['titik', ...joined(change), 'jeda', 'norikae'] as const : [])];
}

function partsOf(a: Announcement): Part[] {
  switch (a.kind) {
    case 'datang': return arriving(a);
    case 'menutup': return [`no-${a.track}`, 'jeda', 'menutup', 'titik', 'chui'];
    case 'berangkat': return departed(a);
    case 'berikutnya': return nextStop(a);
    case 'terakhir': return ['mamonaku', 'jeda', 'shuten', 'jeda', ...twice(a.station), 'titik', 'wasuremono', 'titik', 'terimakasih'];
    case 'tutup': return ['oshirase', 'titik', `no-${a.track}`, 'jeda', 'kaidan', 'titik', 'hantai'];
    case 'penuh': return [`no-${a.track}`, 'jeda', 'konzatsu', 'titik', 'tsugi-densha'];
    case 'gangguan': return ['oshirase', 'titik', `jalur-${a.line}-wa`, 'jeda', 'tadaima', 'jeda', `menit-${minutesOf(a.minutes)}`, 'okure', 'titik', 'maaf'];
  }
}

/** shortcut: klip menit hanya 1-30; gangguan di game 7-13 menit. Tambah MAX_MINUTES kalau perlu lebih lama. */
const minutesOf = (m: number) => Math.min(MAX_MINUTES, Math.max(1, Math.round(m)));
const nameOf = (id: StationId) => stations.get(id)!.name, lineOf = (id: LineId) => lines.get(id)!.name;
const serviceOf = (s: Kind) => (s === 'cepat' ? 'Kereta Cepat' : 'Kereta Lokal');
const via = (ids: readonly StationId[]) => (ids.length > 1 ? ` arah ${ids.map(nameOf).join(' dan ')}` : ids.length ? ` tujuan ${nameOf(ids[0]!)}` : '');

function translate(a: Announcement): string {
  switch (a.kind) {
    case 'datang': return `Sebentar lagi di peron ${a.track}: ${serviceOf(a.service)} ${lineOf(a.line)}${via(a.toward) || ', berakhir di stasiun ini'}. Mohon mundur ke belakang garis kuning.`;
    case 'menutup': return `Peron ${a.track}: pintu akan menutup. Harap hati-hati.`;
    case 'berangkat': return `Ini ${serviceOf(a.service)} ${lineOf(a.line)}${via(a.toward)}. Berikutnya ${nameOf(a.next)}.`;
    case 'berikutnya': return `Sebentar lagi ${nameOf(a.station)}.${a.transfers.length ? ` Pindah di sini untuk ${a.transfers.map(lineOf).join(', ')}.` : ''}`;
    case 'terakhir': return `Sebentar lagi stasiun terakhir, ${nameOf(a.station)}. Jangan sampai ada barang yang tertinggal. Terima kasih sudah naik.`;
    case 'tutup': return `Perhatian: tangga ke peron ${a.track} ditutup karena perbaikan. Silakan pakai tangga di ujung satunya.`;
    case 'penuh': return `Kereta di peron ${a.track} penuh sekali. Silakan naik kereta berikutnya.`;
    case 'gangguan': return `Perhatian: ${lineOf(a.line)} terlambat sekitar ${minutesOf(a.minutes)} menit. Kami mohon maaf.`;
  }
}

/** Seperti stasiun sungguhan: dua sisi peron memakai suara berbeda supaya telinga tahu kereta mana yang dimaksud. */
const voiceOf = (a: Announcement) => ('track' in a && a.track % 2 ? 'ganjil' : 'genap');

export function sentenceOf(a: Announcement): Sentence {
  const parts = partsOf(a), voice = voiceOf(a);
  return { clips: parts.map((id) => `${voice}/${id}`), ja: `${parts.map((id) => CLIPS[id]!.ja).join('')}。`, id: translate(a) };
}
