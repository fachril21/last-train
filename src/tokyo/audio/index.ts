import { Ambience, type Scene } from './ambience.ts';
import { type Engine, createEngine } from './engine.ts';
import { type Announcement, sentenceOf } from './kalimat.ts';
import { midiToHz } from './melody.ts';
import { createAnnouncer } from './pengumuman.ts';
import * as sfx from './sfx.ts';

export interface GameAudio {
  unlock(): void; // panggil dari klik/tombol pertama
  setScene(s: Scene): void; // boleh tiap frame; speed dalam m/detik
  trainArriving(): void; doorChime(): void; departureMelody(stationId: string): void; footstep(running: boolean): void;
  ticketGate(): void; notify(): void; success(): void; fail(): void;
  songNote(tones: readonly { readonly midi: number; readonly delay: number; readonly length: number; readonly gain: number }[], bright: number): void; // ketukan minigame
  announce(a: Announcement): void; // teks layarnya: sentenceOf(a).id
  setMuted(m: boolean): void;
}

const SEED = 20260, TICK_MS = 120, DUCKED = 0.32, SOON = 0.01;

export function createAudio(): GameAudio {
  let ctx: AudioContext | null = null, engine: Engine | null = null, ambience: Ambience | null = null, muted = false;
  let scene: Scene = { place: 'judul', crowd: 0, night: 0, speed: 0 };
  const announcer = createAnnouncer((talking) => { if (engine) engine.duck.gain.setTargetAtTime(talking ? DUCKED : 1, engine.ctx.currentTime, talking ? 0.08 : 0.35); });

  const start = (): void => {
    if (ctx || typeof AudioContext === 'undefined') return;
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
      engine = createEngine(ctx, SEED);
      engine.master.gain.value = muted ? 0 : 1;
      ambience = new Ambience(engine);
      ambience.apply(ctx.currentTime);
      ambience.setScene(scene);
      setInterval(() => { if (ctx?.state === 'running') ambience?.tick(ctx.currentTime); }, TICK_MS);
    } catch { ctx = null; engine = null; ambience = null; } // tanpa suara, game tetap jalan
  };
  const play = (sound: (e: Engine, at: number) => void): void => {
    if (!engine || !ctx || ctx.state !== 'running' || muted) return;
    sound(engine, ctx.currentTime + SOON);
  };

  return {
    unlock() { start(); if (ctx && ctx.state !== 'running') ctx.resume().catch(() => undefined); },
    setScene(s) { if (ambience) ambience.setScene(s); else scene = { place: s.place, crowd: s.crowd, night: s.night, speed: s.speed }; },
    trainArriving: () => play(sfx.trainArriving), doorChime: () => play(sfx.doorChime),
    departureMelody: (id) => play((e, at) => sfx.departureMelody(e, at, id)),
    footstep: (running) => play((e, at) => sfx.footstep(e, at, running)),
    ticketGate: () => play(sfx.ticketGate), notify: () => play(sfx.notify), success: () => play(sfx.success), fail: () => play(sfx.fail),
    songNote: (tones, bright) => play((e, at) => { for (const t of tones) sfx.bell(e, at + t.delay, midiToHz(t.midi), 0.24 * t.gain, Math.max(0.55, t.length * 1.6), bright); }),
    announce(a) { if (engine && ctx?.state === 'running' && !muted) announcer.say(engine, sentenceOf(a).clips); },
    setMuted(m) {
      muted = m;
      if (m) announcer.stop();
      if (engine) engine.master.gain.setTargetAtTime(m ? 0 : 1, engine.ctx.currentTime, 0.05);
    },
  };
}
