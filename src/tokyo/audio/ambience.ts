import { type Engine, burst, tone } from './engine.ts';
import { midiToHz } from './melody.ts';
import { RECORDINGS, type Loop, type Recording, crowdLevels } from './rekaman.ts';

export interface Scene { place: 'judul' | 'aula' | 'peron' | 'kereta' | 'terowongan'; crowd: number; night: number; speed: number }
type LayerName = Recording | 'murmur' | 'hum' | 'wind' | 'rumble' | 'roar' | 'motor' | 'crickets';
interface Layer { readonly gain: GainNode; readonly filter: BiquadFilterNode }

const FADE = 0.9, TOP_SPEED = 25, RAIL = 25, BOGIE = 2.1, LOOKAHEAD = 0.35, OPEN_HZ = 14000, MUFFLED_HZ = 900;
const PAD_CHORDS = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 71], [43, 55, 59, 62, 69], [45, 52, 61, 64, 69]], PAD_BAR = 7;
const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** Lapisan suasana yang selalu berputar; ganti adegan = geser volume (crossfade), bukan memotong suara. */
export class Ambience {
  private readonly layers: Record<Exclude<LayerName, Recording>, Layer> & Partial<Record<Recording, Layer>>;
  private readonly motor: OscillatorNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private scene: Scene = { place: 'judul', crowd: 0, night: 0, speed: 0 };
  private nextJoint = 0;
  private nextBird = 0;
  private nextPad = 0;
  private padStep = 0;

  constructor(private readonly e: Engine) {
    const { ctx } = e, lfo = ctx.createOscillator(), sway = ctx.createGain();
    this.motor = ctx.createOscillator();
    this.motor.type = 'triangle';
    this.layers = {
      murmur: this.layer(e.murmur, 'lowpass', 1900, 0.3, 0.45), hum: this.layer(e.brown, 'lowpass', 210, 0.5), wind: this.layer(e.brown, 'bandpass', 420, 0.5),
      rumble: this.layer(e.brown, 'lowpass', 170, 0.9), roar: this.layer(e.white, 'bandpass', 330, 0.7, 0.2), motor: this.wire(this.motor, 'lowpass', 520, 0.5), crickets: this.crickets(),
    };
    lfo.frequency.value = 0.11; sway.gain.value = 170;
    lfo.connect(sway).connect(this.layers.wind.filter.frequency);
    for (const s of [lfo, this.motor]) { s.start(); this.sources.push(s); }
  }

  private wire(source: AudioNode, type: BiquadFilterType, hz: number, q: number, wet = 0): Layer {
    const { ctx } = this.e, filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    filter.type = type; filter.frequency.value = hz; filter.Q.value = q; gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.e.ambience);
    if (wet) { const w = ctx.createGain(); w.gain.value = wet; gain.connect(w).connect(this.e.ambienceReverb); }
    return { gain, filter };
  }

  private layer(buffer: AudioBuffer, type: BiquadFilterType, hz: number, q: number, wet = 0, [start, end] = [0, buffer.duration], from = this.e.rng()): Layer {
    const src = this.e.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true; src.loopStart = start; src.loopEnd = end;
    src.start(0, start + from * (end - start));
    this.sources.push(src);
    return this.wire(src, type, hz, q, wet);
  }

  /** Jangkrik: nada tinggi pelan yang bergetar, dua ekor beda irama, dibuat sekali lalu diputar. */
  private crickets(): Layer {
    const { ctx } = this.e, rate = ctx.sampleRate, buffer = ctx.createBuffer(2, rate * 4, rate);
    for (let c = 0; c < 2; c++) {
      const out = buffer.getChannelData(c), hz = c ? 4380 : 4120, period = c ? 0.8 : 1;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, k = (t % period) / 0.34;
        out[i] = k < 1 ? Math.sin(2 * Math.PI * hz * t) * Math.sin(Math.PI * k) * (0.5 - 0.5 * Math.cos(2 * Math.PI * 25 * t)) : 0;
      }
    }
    return this.layer(buffer, 'highpass', 2500, 0.5);
  }

  /** Ganti gumam buatan dengan rekaman asli, pelan-pelan. Titik mulainya beda tiap sesi, tidak ikut benih. */
  useRecordings(loops: Record<Recording, Loop>): void {
    for (const id of RECORDINGS) this.layers[id] = this.layer(loops[id].buffer, 'lowpass', OPEN_HZ, 0.5, 0, loops[id].bounds, Math.random());
    this.apply(this.e.ctx.currentTime);
  }

  /** Aman dipanggil tiap frame: node hanya disentuh kalau nilainya benar-benar berubah. */
  setScene(s: Scene): void {
    const next: Scene = { place: s.place, crowd: Math.round(clamp01(s.crowd) * 20) / 20, night: Math.round(clamp01(s.night) * 20) / 20, speed: Math.round(Math.max(0, s.speed || 0) * 2) / 2 };
    const old = this.scene;
    if (old.place === next.place && old.crowd === next.crowd && old.night === next.night && old.speed === next.speed) return;
    if (next.place === 'judul' && old.place !== 'judul') this.nextPad = 0;
    this.scene = next;
    this.apply(this.e.ctx.currentTime);
  }

  apply(at: number): void {
    const { place, crowd, night, speed } = this.scene, v = clamp01(speed / TOP_SPEED), riding = place === 'kereta' || place === 'terowongan', under = place === 'terowongan';
    const level: Record<LayerName, number> = {
      ...crowdLevels(place, crowd, !!this.layers.ramai),
      hum: place === 'aula' ? 0.13 : place === 'peron' ? 0.07 : riding ? 0.12 : 0.03,
      wind: place === 'peron' ? 0.3 + night * 0.08 : riding && !under ? 0.04 + v * 0.22 : place === 'judul' ? 0.09 : 0,
      rumble: riding ? 0.06 + v * 0.22 : 0,
      roar: under ? 0.02 + v * 0.28 : 0,
      motor: riding ? 0.018 * Math.min(1, v * 6) * (1 - v * 0.55) : 0,
      crickets: place === 'peron' ? 0.02 * clamp01((night - 0.5) * 2) : place === 'judul' ? 0.008 * night : 0,
    };
    for (const name of Object.keys(level) as LayerName[]) this.layers[name]?.gain.gain.setTargetAtTime(level[name], at, FADE / 3);
    this.layers.rumble.filter.frequency.setTargetAtTime(95 + v * 190, at, 0.4);
    this.layers.roar.filter.frequency.setTargetAtTime(240 + v * 330, at, 0.4);
    this.layers.ramai?.filter.frequency.setTargetAtTime(riding ? MUFFLED_HZ : OPEN_HZ, at, 0.4);
    this.motor.frequency.setTargetAtTime(110 + v * 420, at, 0.25);
  }

  /** Jadwalkan kejadian kecil (sambungan rel, burung, akor judul) sampai sedikit ke depan. */
  tick(now: number, ahead = LOOKAHEAD): void {
    const { place, night, speed } = this.scene, until = now + ahead;
    if (place === 'kereta' || place === 'terowongan') this.joints(now, until, speed); else this.nextJoint = 0;
    if (place === 'peron' && night < 0.4) this.birds(now, until); else this.nextBird = 0;
    if (place === 'judul') this.pad(now, until); else this.nextPad = 0;
  }

  private joints(now: number, until: number, speed: number): void {
    if (speed < 1.5) return;
    if (this.nextJoint < now) this.nextJoint = now + 0.05;
    const v = clamp01(speed / TOP_SPEED);
    while (this.nextJoint < until) {
      const at = this.nextJoint, gap = BOGIE / speed;
      [0, gap, gap * 3.2, gap * 4.2].forEach((d, i) => {
        if (d > 1.6) return;
        burst(this.e, { at: at + d, length: 0.11, gain: (0.16 + v * 0.26) * (i % 2 ? 0.75 : 1), hz: 210 + v * 130, brown: true, q: 1.4, dest: this.e.ambience });
        burst(this.e, { at: at + d, length: 0.03, gain: 0.012 + v * 0.02, hz: 1300, filter: 'bandpass', q: 1.2, dest: this.e.ambience });
      });
      this.nextJoint += RAIL / speed;
    }
  }

  private birds(now: number, until: number): void {
    const { rng, ambience } = this.e;
    if (this.nextBird < now) this.nextBird = now + 0.4 + rng();
    while (this.nextBird < until) {
      const base = 2300 + rng() * 1300, notes = 2 + Math.floor(rng() * 4), rise = rng() < 0.5 ? 1.22 : 0.82, gain = 0.012 + rng() * 0.014;
      for (let i = 0; i < notes; i++) tone(this.e, { at: this.nextBird + i * 0.13, hz: base * (1 + (i % 2) * 0.12), to: base * rise, length: 0.1, gain, attack: 0.02, dest: ambience, wet: 0.5 });
      this.nextBird += 1.6 + rng() * 4.5;
    }
  }

  private pad(now: number, until: number): void {
    if (this.nextPad < now) this.nextPad = now + 0.1;
    while (this.nextPad < until) {
      const chord = PAD_CHORDS[this.padStep++ % PAD_CHORDS.length]!, at = this.nextPad, { rng, ambience } = this.e;
      for (const m of chord) for (const detune of [0.9975, 1.0025]) tone(this.e, { at, hz: midiToHz(m) * detune, length: PAD_BAR * 1.75, gain: 0.021, type: 'triangle', attack: 2.6, wet: 0.4, dest: ambience });
      for (let i = 0; i < 3; i++) tone(this.e, { at: at + 1.2 + i * 1.75 + rng() * 0.3, hz: midiToHz(chord[2 + Math.floor(rng() * 3)]! + 12), length: 2.6, gain: 0.028, attack: 0.01, wet: 0.9, dest: ambience });
      this.nextPad += PAD_BAR;
    }
  }

  stop(): void { for (const s of this.sources) s.stop(); }
}
