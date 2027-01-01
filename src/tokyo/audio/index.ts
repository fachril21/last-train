import { Ambience, type Scene } from './ambience.ts';
import { DEFAULTS, type Settings } from '../game/setelan.ts';
import { type Engine, createEngine, loudnessOf } from './engine.ts';
import { type Announcement, sentenceOf } from './kalimat.ts';
import { midiToHz } from './melody.ts';
import { createAnnouncer } from './pengumuman.ts';
import { loadRecordings } from './rekaman.ts';
import * as sfx from './sfx.ts';

export type Volumes = Pick<Settings, 'utama' | 'suasana' | 'efek' | 'pengumuman'>;
export interface GameAudio {
  unlock(): void; // panggil dari klik/tombol pertama
  setScene(s: Scene): void; // boleh tiap frame; speed dalam m/detik
  trainArriving(): void; doorChime(): void; departureMelody(stationId: string): void; footstep(running: boolean): void;
  ticketGate(): void; notify(): void; success(): void; fail(): void; stamp(): void;
  songNote(tones: readonly { readonly midi: number; readonly delay: number; readonly length: number; readonly gain: number }[], bright: number): void; // ketukan minigame
  announce(a: Announcement): void; // teks layarnya: sentenceOf(a).id
  setVolumes(v: Volumes): void;
  setPaused(on: boolean): void; // berhenti di tempat, termasuk kalimat petugas yang sedang berbunyi
}

const SEED = 20260, TICK_MS = 120, DUCKED = 0.32, SOON = 0.01, SLIDE = 0.03;

export function createAudio(): GameAudio {
  let ctx: AudioContext | null = null, engine: Engine | null = null, ambience: Ambience | null = null, volumes: Volumes = DEFAULTS, paused = false;
  let scene: Scene = { place: 'judul', crowd: 0, night: 0, speed: 0 };
  const announcer = createAnnouncer((talking) => { if (engine) engine.duck.gain.setTargetAtTime(talking ? DUCKED : 1, engine.ctx.currentTime, talking ? 0.08 : 0.35); });

  const mix = (slide: number): void => {
    if (!engine) return;
    const { ctx, master, ambience, ambienceReverb, sfx, reverb, voice, voiceReverb } = engine;
    const buses = { utama: [master], suasana: [ambience, ambienceReverb], efek: [sfx, reverb], pengumuman: [voice, voiceReverb] };
    for (const name of ['utama', 'suasana', 'efek', 'pengumuman'] as const) for (const bus of buses[name]) {
      const level = loudnessOf(volumes[name], DEFAULTS[name]);
      if (slide) bus.gain.setTargetAtTime(level, ctx.currentTime, slide); else bus.gain.value = level;
    }
  };
  const start = (): void => {
    if (ctx || typeof AudioContext === 'undefined') return;
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      ctx.onstatechange = () => { if (paused && ctx?.state === 'running') ctx.suspend().catch(() => undefined); }; // resume yang telat selesai saat sudah dijeda
      engine = createEngine(ctx, SEED);
      mix(0);
      ambience = new Ambience(engine);
      ambience.apply(ctx.currentTime);
      ambience.setScene(scene);
      setInterval(() => { if (ctx?.state === 'running') ambience?.tick(ctx.currentTime); }, TICK_MS);
      loadRecordings().then((loops) => ambience?.useRecordings(loops)).catch((error: unknown) => console.warn('Rekaman suasana gagal dimuat, gumam buatan tetap dipakai.', error));
    } catch { ctx = null; engine = null; ambience = null; } // tanpa suara, game tetap jalan
  };
  const play = (sound: (e: Engine, at: number) => void): void => {
    if (!engine || !ctx || ctx.state !== 'running') return;
    sound(engine, ctx.currentTime + SOON);
  };

  return {
    unlock() { start(); if (ctx && !paused && ctx.state !== 'running') ctx.resume().catch(() => undefined); },
    setScene(s) { if (ambience) ambience.setScene(s); else scene = { place: s.place, crowd: s.crowd, night: s.night, speed: s.speed }; },
    trainArriving: () => play(sfx.trainArriving), doorChime: () => play(sfx.doorChime),
    departureMelody: (id) => play((e, at) => sfx.departureMelody(e, at, id)),
    footstep: (running) => play((e, at) => sfx.footstep(e, at, running)),
    ticketGate: () => play(sfx.ticketGate), notify: () => play(sfx.notify), success: () => play(sfx.success), fail: () => play(sfx.fail), stamp: () => play(sfx.stamp),
    songNote: (tones, bright) => play((e, at) => { for (const t of tones) sfx.bell(e, at + t.delay, midiToHz(t.midi), 0.24 * t.gain, Math.max(0.55, t.length * 1.6), bright); }),
    announce(a) { if (engine && ctx?.state === 'running') announcer.say(engine, sentenceOf(a).clips); },
    setVolumes(v) { volumes = v; mix(SLIDE); },
    setPaused(on) {
      if (paused === on) return;
      paused = on;
      (on ? ctx?.suspend() : ctx?.resume())?.catch(() => undefined);
    },
  };
}
