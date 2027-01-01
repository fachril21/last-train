import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Engine } from '../src/tokyo/audio/engine.ts';
import { type Announcement, CLIPS, MAX_MINUTES, MAX_TRACK, sentenceOf } from '../src/tokyo/audio/kalimat.ts';
import { createAnnouncer } from '../src/tokyo/audio/pengumuman.ts';
import { createCity } from '../src/tokyo/core/city.ts';
import { LINE_JA, STATION_KANA } from '../src/tokyo/data/bacaan.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import manifestFile from '../public/suara/manifest.json';

const KANA = /^[ぁ-ゖァ-ヺー]+$/;
const manifest: { detik: Record<string, number> } = manifestFile;
const files = new Set(Object.keys(import.meta.glob('../public/suara/*/*.mp3')));

const ROWS: Record<string, string> = { '': 'あいうえお', k: 'かきくけこ', g: 'がぎぐげご', s: 'さしすせそ', z: 'ざじずぜぞ', t: 'たちつてと', d: 'だぢづでど', n: 'なにぬねの', h: 'はひふへほ', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ', m: 'まみむめも', y: 'や_ゆ_よ', r: 'らりるれろ', w: 'わ' };
const ROMAN = new Map(Object.entries(ROWS).flatMap(([c, row]) => [...row].map((k, i) => [k, c + 'aiueo'[i]!] as const)));
for (const [k, v] of [['し', 'shi'], ['じ', 'ji'], ['ち', 'chi'], ['つ', 'tsu'], ['づ', 'zu'], ['ふ', 'fu'], ['ん', 'n']] as const) ROMAN.set(k, v);
const short = (s: string) => s.replaceAll('ou', 'o').replaceAll('oo', 'o').replaceAll('uu', 'u').replace(/m(?=[bmp])/g, 'n'); // Latin di data tidak menulis vokal panjang, dan n/m di depan b, m, p bercampur
/** Hepburn seperti di papan stasiun. */
const latin = (kana: string) => short([...kana].map((c) => ROMAN.get(c) ?? c).join('')
  .replace(/i([ゃゅょ])/g, (_, y: string) => `y${({ ゃ: 'a', ゅ: 'u', ょ: 'o' } as Record<string, string>)[y]!}`)
  .replace(/(sh|ch|j)y/g, '$1').replace(/っ(.)/g, (_, c: string) => (c === 'c' ? 'tc' : c + c)));

const every: readonly Announcement[] = [
  ...LINES.flatMap((l) => (['lokal', 'cepat'] as const).flatMap((service): Announcement[] => [
    ...l.stops.flatMap((s, i): Announcement[] => [
      { kind: 'datang', track: (i % MAX_TRACK) + 1, line: l.id, service, toward: [s] },
      { kind: 'berangkat', line: l.id, service, toward: [s, l.stops[0]!], next: s },
    ]),
    { kind: 'datang', track: 1, line: l.id, service, toward: [] }, { kind: 'berangkat', line: l.id, service, toward: [], next: l.stops[0]! },
  ])),
  ...STATIONS.flatMap((s): Announcement[] => [
    { kind: 'berikutnya', station: s.id, transfers: LINES.filter((l) => l.stops.includes(s.id)).map((l) => l.id) },
    { kind: 'berikutnya', station: s.id, transfers: [] }, { kind: 'terakhir', station: s.id },
  ]),
  ...Array.from({ length: MAX_TRACK }, (_, i): Announcement => ({ kind: 'menutup', track: i + 1 })),
  ...LINES.flatMap((l) => [0, 1, 12.4, MAX_MINUTES, 45].map((minutes): Announcement => ({ kind: 'gangguan', line: l.id, minutes }))),
];

describe('bacaan', () => {
  test('every station has a kana reading that matches its Latin name', () => {
    expect(Object.keys(STATION_KANA).sort()).toEqual(STATIONS.map((s) => s.id).sort());
    for (const s of STATIONS) {
      const kana = STATION_KANA[s.id]!;
      expect(kana, s.id).toMatch(KANA);
      if (!/[ァ-ヺ]/.test(kana)) expect(latin(kana), s.id).toBe(short(s.name.toLowerCase().replaceAll('-', '')));
    }
  });
  test('every line has an invented Japanese name and kana', () => {
    const real = /山手|中央|京浜|東北|埼京|りんかい|ゆりかもめ|東横|田園都市|小田急|西武|池袋|京成|京急|銀座|丸ノ内|丸の内|日比谷|東西|千代田|有楽町|半蔵門|南北|副都心|浅草|三田|新宿|大江戸|総武|常磐|環状|湾岸|海岸|[A-Z]/;
    expect(Object.keys(LINE_JA).sort()).toEqual(LINES.map((l) => l.id).sort());
    for (const { ja, kana } of Object.values(LINE_JA)) { expect(kana).toMatch(KANA); expect(ja).toMatch(/線$/); expect(ja).not.toMatch(real); }
    expect(new Set(Object.values(LINE_JA).map((l) => l.kana)).size).toBe(LINES.length);
  });
});

describe('sentenceOf', () => {
  test('gives a complete sentence whose clips all exist', () => {
    for (const a of every) {
      const s = sentenceOf(a);
      for (const id of s.clips) expect(manifest.detik[id], id).toBeGreaterThan(0);
      expect(s.ja).toMatch(/[すたい]。$/);
      expect(s.ja + s.id).not.toMatch(/undefined|NaN|。。|、、|、。/);
      expect(s.id).toMatch(/^[A-Z].*\.$/);
    }
  });
  test('reads as station Japanese', () => {
    expect(sentenceOf({ kind: 'datang', track: 3, line: 'cincin', service: 'lokal', toward: ['shibuya', 'ikebukuro'] }).ja)
      .toBe('まもなく、3番線に、円環線各駅停車、渋谷、池袋方面行きが参ります。危ないですから、黄色い線の内側までお下がりください。');
    expect(sentenceOf({ kind: 'berikutnya', station: 'ueno', transfers: ['lentera', 'bambu'] }).ja).toBe('まもなく、上野、上野です。提灯線、若竹線は、お乗り換えです。');
  });
  test('gives the two sides of a platform different voices', () => {
    const voice = (track: number) => sentenceOf({ kind: 'menutup', track }).clips[0]!.split('/')[0];
    expect([voice(1), voice(2)]).toEqual(['ganjil', 'genap']);
  });
  test('covers every platform number in the city', () => {
    const city = createCity(STATIONS, LINES);
    expect(Math.max(...STATIONS.flatMap((s) => city.plan(s.id).platforms.flatMap((p) => p.tracks.map((t) => t.number))))).toBeLessThanOrEqual(MAX_TRACK);
  });
  test('manifest, files and clip list agree', () => {
    expect(Object.keys(manifest.detik)).toEqual(['genap', 'ganjil'].flatMap((v) => Object.keys(CLIPS).map((id) => `${v}/${id}`)));
    for (const id of Object.keys(manifest.detik)) expect(files.has(`../public/suara/${id}.mp3`), id).toBe(true);
  });
});

/** Mesin suara tiruan: cukup untuk melihat kapan klip dimulai dan dihentikan. */
function fakeEngine() {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended?: () => void }[] = [];
  const node = () => ({ gain: { value: 1, setTargetAtTime: vi.fn() }, connect: (to: unknown) => to, disconnect: vi.fn() });
  const ctx = {
    currentTime: 10, createGain: node, decodeAudioData: async () => ({ duration: 0.5 }),
    createBufferSource: () => { const s = { ...node(), start: vi.fn(), stop: vi.fn() }; sources.push(s); return s; },
  };
  return { sources, ctx, engine: { ctx, voice: node(), voiceReverb: node() } as unknown as Engine };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('createAnnouncer', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  const serve = (ok = true) => { const f = vi.fn(async (_url: string) => ({ ok, status: ok ? 200 : 404, arrayBuffer: async () => new ArrayBuffer(1) })); vi.stubGlobal('fetch', f); return f; };

  test('plays clips back to back, loads each once and ducks until the end', async () => {
    const fetched = serve(), talking = vi.fn(), { sources, engine } = fakeEngine();
    createAnnouncer(talking).say(engine, ['a', 'b', 'a']);
    await settle();
    expect(fetched).toHaveBeenCalledTimes(2);
    const at = sources.map((s) => s.start.mock.calls[0]![0] as number);
    expect(at[1]! - at[0]!).toBeCloseTo(0.5);
    expect(at[2]! - at[1]!).toBeCloseTo(0.5);
    sources[2]!.onended!();
    expect(talking.mock.calls).toEqual([[true], [false]]);
  });
  test('a new announcement stops the old one', async () => {
    serve();
    const talking = vi.fn(), { sources, engine } = fakeEngine(), a = createAnnouncer(talking);
    a.say(engine, ['a']); await settle();
    a.say(engine, ['b']); await settle();
    expect(sources[0]!.stop).toHaveBeenCalled();
    sources[0]!.onended!(); // ekor yang lama tidak boleh mengangkat redaman
    expect(talking.mock.calls).toEqual([[true], [false], [true]]);
  });
  test('stays silent when files are missing, stopped or late, and retries later', async () => {
    const { sources, engine, ctx } = fakeEngine(), talking = vi.fn(), a = createAnnouncer(talking);
    serve(false); a.say(engine, ['a']); await settle();
    serve(); a.say(engine, ['a']); a.stop(); await settle();
    a.say(engine, ['a']); ctx.currentTime += 5; await settle();
    expect(sources).toHaveLength(0);
    expect(talking).not.toHaveBeenCalled();
    a.say(engine, ['a']); await settle();
    expect(sources).toHaveLength(1);
  });
});
