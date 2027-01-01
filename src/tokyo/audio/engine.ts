import { type Rng, mulberry32 } from '../core/rng.ts';

/** Jalur suara: suasana → duck ─┐
 *                efek ─────────┤
 *          pengumuman ─────────┼→ master → limiter → pengaman puncak → speaker
 *                gema ─────────┘   Tiap jalur punya kiriman gema sendiri, supaya yang dimatikan tidak tersisa gaungnya. */
export interface Engine {
  readonly ctx: BaseAudioContext;
  readonly master: GainNode; readonly duck: GainNode; readonly ambience: GainNode; readonly sfx: GainNode; readonly voice: GainNode;
  readonly reverb: GainNode; readonly ambienceReverb: GainNode; readonly voiceReverb: GainNode; // reverb: kiriman gema efek
  readonly white: AudioBuffer; readonly brown: AudioBuffer; readonly murmur: AudioBuffer;
  readonly rng: Rng;
}

const CEILING = 0.88, KNEE = 0.6, REVERB_SECONDS = 2.3, MURMUR_SECONDS = 7, SPEAKERS = 13;

/** Lurus sampai KNEE, lalu melengkung dan tidak pernah lewat CEILING. */
function ceilingCurve(): Float32Array<ArrayBuffer> {
  const n = 2049, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    out[i] = Math.sign(x) * (a < KNEE ? a : KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE)));
  }
  return out;
}

const LOOP_RATE = 22050, SPEECH_RATE = 16000, LOUDNESS = 0.2; // laju rendah cukup untuk suara gelap dan tiga kali lebih murah dibuat

/** Samakan kenyaringan rata-rata semua putaran, supaya angka gain di tempat lain bisa dibandingkan. */
export function level(buffer: AudioBuffer): AudioBuffer {
  let sum = 0;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  for (const d of channels) for (let i = 0; i < d.length; i++) sum += d[i]! * d[i]!;
  const k = LOUDNESS / Math.sqrt(sum / (buffer.length * channels.length) + 1e-12);
  for (const d of channels) for (let i = 0; i < d.length; i++) d[i]! *= k;
  return buffer;
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number, rng: Rng, brown: boolean): AudioBuffer {
  const n = Math.floor(LOOP_RATE * seconds), buffer = ctx.createBuffer(2, n, LOOP_RATE), fade = Math.floor(n * 0.08);
  for (let c = 0; c < 2; c++) {
    const raw = new Float32Array(n + fade), out = buffer.getChannelData(c);
    let last = 0;
    for (let i = 0; i < raw.length; i++) { const w = rng() * 2 - 1; last = (last + 0.04 * w) / 1.04; raw[i] = brown ? last : w; }
    seamless(raw, out, fade);
  }
  return level(buffer);
}

/** Sambung ujung ke awal dengan crossfade supaya putarannya tidak terdengar. */
function seamless(raw: Float32Array, out: Float32Array, fade: number): void {
  const n = out.length;
  for (let i = 0; i < n; i++) { const t = i < fade ? i / fade : 1; out[i] = raw[i]! * Math.sqrt(t) + (i < fade ? raw[n + i]! * Math.sqrt(1 - t) : 0); }
}

/** Gumam orang banyak: beberapa suara buatan, tiap suku kata = pulsa pita suara lewat dua resonansi vokal. Tidak ada kata nyata. */
function murmurBuffer(ctx: BaseAudioContext, rng: Rng): AudioBuffer {
  const rate = SPEECH_RATE, n = Math.floor(rate * MURMUR_SECONDS), fade = Math.floor(rate * 0.6), buffer = ctx.createBuffer(2, n, rate);
  const mix = [new Float32Array(n + fade), new Float32Array(n + fade)] as const;
  for (let s = 0; s < SPEAKERS; s++) speak(mix, rate, rng);
  mix.forEach((raw, c) => seamless(raw, buffer.getChannelData(c), fade));
  return level(buffer);
}

function speak(mix: readonly [Float32Array, Float32Array], rate: number, rng: Rng): void {
  const n = mix[0].length, pan = rng(), base = 95 + rng() * 125, loud = 0.25 + rng() * 0.75;
  let i = Math.floor(rng() * rate * 0.4), phase = 0;
  while (i < n) {
    const length = Math.floor(rate * (0.09 + rng() * 0.15)), pitch = base * (0.88 + rng() * 0.3);
    const formant = (hz: number) => 2 * 0.96 * Math.cos((2 * Math.PI * hz) / rate), k1 = formant(300 + rng() * 420), k2 = formant(850 + rng() * 1100);
    let a1 = 0, b1 = 0, a2 = 0, b2 = 0;
    for (let j = 0; j < length && i < n; j++, i++) {
      phase += pitch / rate;
      if (phase > 1) phase -= 1;
      const envelope = Math.sin((Math.PI * j) / length), source = (phase * 2 - 1 + (rng() - 0.5) * 0.5) * envelope;
      const y1 = source * 0.06 + k1 * a1 - 0.9216 * b1, y2 = source * 0.06 + k2 * a2 - 0.9216 * b2, v = y1 + y2 * 0.4;
      b1 = a1; a1 = y1; b2 = a2; a2 = y2;
      mix[0][i]! += v * loud * (1 - pan * 0.8); mix[1][i]! += v * loud * (0.2 + pan * 0.8);
    }
    i += Math.floor(rate * (rng() < 0.16 ? 0.35 + rng() * 1.3 : rng() * 0.05));
  }
}

function impulse(ctx: BaseAudioContext, rng: Rng): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * REVERB_SECONDS), buffer = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const out = buffer.getChannelData(c);
    let low = 0;
    for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; low += (rng() * 2 - 1 - low) * (0.5 * Math.exp(-t * 1.3) + 0.06); out[i] = low * Math.exp(-t * 3) * Math.min(1, t * 90); }
  }
  return buffer;
}

export function createEngine(ctx: BaseAudioContext, seed: number): Engine {
  const rng = mulberry32(seed), gain = (value: number) => { const g = ctx.createGain(); g.gain.value = value; return g; };
  const master = gain(1), duck = gain(1), ambience = gain(1), sfx = gain(1), voice = gain(1), reverb = gain(1), ambienceReverb = gain(1), voiceReverb = gain(1);
  const limiter = ctx.createDynamicsCompressor(), shaper = ctx.createWaveShaper(), convolver = ctx.createConvolver(), wet = gain(0.55);
  limiter.threshold.value = -9; limiter.knee.value = 6; limiter.ratio.value = 12; limiter.attack.value = 0.003; limiter.release.value = 0.25;
  shaper.curve = ceilingCurve();
  convolver.buffer = impulse(ctx, rng);
  ambience.connect(duck).connect(master);
  for (const bus of [sfx, voice]) bus.connect(master);
  for (const send of [reverb, ambienceReverb, voiceReverb]) send.connect(convolver);
  convolver.connect(wet).connect(master);
  master.connect(limiter).connect(shaper).connect(ctx.destination);
  return { ctx, master, duck, ambience, sfx, voice, reverb, ambienceReverb, voiceReverb, rng, white: noiseBuffer(ctx, 3, rng, false), brown: noiseBuffer(ctx, 5, rng, true), murmur: murmurBuffer(ctx, rng) };
}

/** Kenyaringan jalur dari tuas 0..100. Dikuadratkan supaya perubahannya rata di telinga; di `normal` sama dengan racikan asli. */
export const loudnessOf = (value: number, normal: number): number => (value / normal) ** 2;

export interface ToneOptions { at: number; hz: number; to?: number; length: number; gain: number; attack?: number; type?: OscillatorType; wet?: number; dest?: AudioNode }

/** Nada pendek dengan serangan halus dan ekor eksponensial. */
export function tone(e: Engine, o: ToneOptions): void {
  const { ctx } = e, osc = ctx.createOscillator(), g = ctx.createGain(), attack = o.attack ?? 0.006;
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.hz, o.at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + o.length);
  g.gain.setValueAtTime(0, o.at);
  g.gain.linearRampToValueAtTime(o.gain, o.at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + Math.max(attack + 0.01, o.length));
  osc.connect(g).connect(o.dest ?? e.sfx);
  if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w).connect(o.dest === e.ambience ? e.ambienceReverb : e.reverb); }
  osc.start(o.at);
  osc.stop(o.at + o.length + 0.05);
}

export interface BurstOptions { at: number; length: number; gain: number; hz: number; to?: number; q?: number; filter?: BiquadFilterType; attack?: number; wet?: number; brown?: boolean; dest?: AudioNode }

/** Desis/hentakan dari derau tersaring. */
export function burst(e: Engine, o: BurstOptions): void {
  const { ctx } = e, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), attack = o.attack ?? 0.003;
  src.buffer = o.brown ? e.brown : e.white;
  src.loop = true;
  f.type = o.filter ?? 'lowpass'; f.Q.value = o.q ?? 0.7;
  f.frequency.setValueAtTime(o.hz, o.at);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, o.at + o.length);
  g.gain.setValueAtTime(0, o.at);
  g.gain.linearRampToValueAtTime(o.gain, o.at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, o.at + Math.max(attack + 0.01, o.length));
  src.connect(f).connect(g).connect(o.dest ?? e.sfx);
  if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w).connect(o.dest === e.ambience ? e.ambienceReverb : e.reverb); }
  src.start(o.at, e.rng() * 2.5);
  src.stop(o.at + o.length + 0.05);
}
