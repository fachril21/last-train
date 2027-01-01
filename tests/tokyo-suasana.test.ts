import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Scene } from '../src/tokyo/audio/ambience.ts';
import { createAudio } from '../src/tokyo/audio/index.ts';
import { RECORDINGS, crowdLevels, loadRecordings, loopBounds, murmurLevel } from '../src/tokyo/audio/rekaman.ts';

const PLACES: readonly Scene['place'][] = ['judul', 'aula', 'peron', 'kereta', 'terowongan'], CROWDS = [0, 0.25, 0.5, 0.75, 1];
const bufferOf = (data: number[][], sampleRate = 100) => ({ sampleRate, length: data[0]!.length, numberOfChannels: data.length, getChannelData: (c: number) => Float32Array.from(data[c]!) }) as unknown as AudioBuffer;
const files = new Set(Object.keys(import.meta.glob('../public/suara/suasana/*.mp3')));

describe('crowdLevels', () => {
  test('keeps the synthetic murmur alone until the recordings are ready', () => {
    for (const place of PLACES) for (const c of CROWDS) expect(crowdLevels(place, c, false)).toEqual({ murmur: murmurLevel(place, c), aula: 0, peron: 0, ramai: 0 });
  });
  test('keeps the same total loudness as the murmur it replaces', () => {
    for (const place of PLACES) for (const c of CROWDS) {
      const l = crowdLevels(place, c, true);
      expect(l.murmur).toBe(0);
      expect(Math.hypot(l.aula, l.peron, l.ramai)).toBeCloseTo(murmurLevel(place, c), 6);
    }
  });
  test('plays each recording only where it belongs', () => {
    for (const c of CROWDS) {
      expect(crowdLevels('judul', c, true)).toEqual({ murmur: 0, aula: 0, peron: 0, ramai: 0 });
      expect(crowdLevels('aula', c, true)).toMatchObject({ peron: 0 });
      expect(crowdLevels('peron', c, true)).toMatchObject({ aula: 0 });
      expect(crowdLevels('kereta', c, true)).toMatchObject({ aula: 0, peron: 0 });
    }
  });
  test('an empty station is quiet but not silent, and the rush layer grows with the crowd', () => {
    for (const place of ['aula', 'peron'] as const) {
      expect(crowdLevels(place, 0, true)[place]).toBeGreaterThan(0);
      const rush = CROWDS.map((c) => crowdLevels(place, c, true).ramai);
      expect(rush[0]).toBe(0);
      for (let i = 1; i < rush.length; i++) expect(rush[i]!).toBeGreaterThan(rush[i - 1]!);
    }
  });
});

describe('loopBounds', () => {
  test('skips the silence mp3 adds at both ends, in every channel', () => {
    expect(loopBounds(bufferOf([[0, 0, 0, 0.5, 0, 0.5, 0, 0], [0, 0, 0.5, 0, 0, 0.5, 0.5, 0]]))).toEqual([0.02, 0.07]);
  });
  test('keeps a clean buffer whole and never eats more than the edge', () => {
    expect(loopBounds(bufferOf([[0.5, 0.5, 0.5, 0.5]]))).toEqual([0, 0.04]);
    expect(loopBounds(bufferOf([Array.from({ length: 100 }, () => 0)]))).toEqual([0.15, 0.85]);
  });
});

describe('recordings', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const serve = (broken?: string) => {
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = async () => bufferOf([[0.5, -0.5]]); });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: !broken || !url.includes(broken), status: 404, arrayBuffer: async () => new ArrayBuffer(1) })));
  };
  test('every file exists', () => { for (const id of RECORDINGS) expect(files.has(`../public/suara/suasana/${id}.mp3`), id).toBe(true); });
  test('loads all three', async () => { serve(); expect(Object.keys(await loadRecordings()).sort()).toEqual([...RECORDINGS].sort()); });
  test('one missing file fails the whole set', async () => { serve('peron'); await expect(loadRecordings()).rejects.toThrow('peron'); });
  test('a failed load only warns and leaves the murmur playing', async () => {
    serve('ramai');
    const gains: { value: number; setTargetAtTime: ReturnType<typeof vi.fn> }[] = [], sources: unknown[] = [], warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const param = () => ({ value: 0, setTargetAtTime: vi.fn() });
    const node = () => ({ gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), connect: (to: unknown) => to, start: vi.fn() });
    const ctx = {
      currentTime: 0, sampleRate: 1000, state: 'running', destination: {}, createConvolver: node, createWaveShaper: node, createDynamicsCompressor: node, createBiquadFilter: node, createOscillator: node,
      createGain: () => { const n = node(); gains.push(n.gain); return n; }, createBufferSource: () => { sources.push(1); return node(); },
      createBuffer: (channels: number, length: number, rate: number) => { const d = Array.from({ length: channels }, () => new Float32Array(length)); return { duration: length / rate, length, numberOfChannels: channels, sampleRate: rate, getChannelData: (c: number) => d[c]! }; },
    };
    vi.stubGlobal('AudioContext', function AudioContext() { return ctx; });
    vi.useFakeTimers({ toFake: ['setInterval'] });
    const audio = createAudio();
    audio.unlock();
    const before = sources.length;
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1));
    audio.setScene({ place: 'aula', crowd: 1, night: 0, speed: 0 });
    expect(sources).toHaveLength(before);
    expect(gains.some((g) => g.setTargetAtTime.mock.calls.some(([v]) => v === murmurLevel('aula', 1)))).toBe(true);
    vi.useRealTimers();
  });
});
