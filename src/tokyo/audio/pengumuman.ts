import type { Engine } from './engine.ts';

const FOLDER = `${import.meta.env.BASE_URL}suara/`, VOLUME = 0.9, ECHO = 0.18, LEAD = 0.05, FADE_OUT = 0.04;
const STALE = 4; // detik; kalimat yang telat dimuat lebih baik tidak diputar daripada salah waktu

/** Memutar klip pengumuman berurutan. Satu klip saja gagal dimuat = seluruh kalimat diam. */
export function createAnnouncer(onTalking: (talking: boolean) => void): { say(e: Engine, clips: readonly string[]): void; stop(): void } {
  const cache = new Map<string, Promise<AudioBuffer>>();
  let turn = 0, silence: (() => void) | null = null;

  const load = (ctx: BaseAudioContext, id: string): Promise<AudioBuffer> => {
    const known = cache.get(id);
    if (known) return known;
    const made = fetch(`${FOLDER}${id}.mp3`).then((r) => { if (!r.ok) throw new Error(`klip ${id}: ${r.status}`); return r.arrayBuffer(); }).then((data) => ctx.decodeAudioData(data));
    cache.set(id, made);
    made.catch(() => cache.delete(id)); // coba lagi di pengumuman berikutnya
    return made;
  };
  const stop = (): void => { turn++; silence?.(); silence = null; };

  const play = (e: Engine, buffers: readonly AudioBuffer[]): void => {
    const { ctx } = e, voice = ctx.createGain(), echo = ctx.createGain(), mine = turn;
    voice.gain.value = VOLUME; echo.gain.value = ECHO;
    voice.connect(e.voice); voice.connect(echo).connect(e.voiceReverb);
    let at = ctx.currentTime + LEAD;
    const sources = buffers.map((buffer) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.connect(voice); s.start(at); at += buffer.duration; return s; });
    const release = (): void => { voice.disconnect(); echo.disconnect(); };
    sources.at(-1)!.onended = () => { release(); if (mine === turn) { silence = null; onTalking(false); } };
    silence = () => { voice.gain.setTargetAtTime(0, ctx.currentTime, FADE_OUT / 3); sources.forEach((s) => s.stop(ctx.currentTime + FADE_OUT)); onTalking(false); };
    onTalking(true);
  };

  return {
    say(e, clips) {
      stop();
      const mine = turn, asked = e.ctx.currentTime;
      Promise.all(clips.map((id) => load(e.ctx, id)))
        .then((buffers) => { if (mine === turn && e.ctx.currentTime - asked < STALE) play(e, buffers); })
        .catch(() => undefined); // luring atau berkas hilang: game jalan terus tanpa suara petugas
    },
    stop,
  };
}
