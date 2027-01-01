import type { Line, LinePattern, Station } from '../../types.ts';
import { s } from '../dom.ts';
import { buildTracks, curves, isFree, move, place, placeLabels, projectStations } from './geometry.ts';
import type { Box, Curve, Pt, Track2D } from './geometry.ts';

/** Lapisan gambar peta. Tebal garis & teks tetap di layar; hanya posisi yang ikut zoom. here null = posisi tidak diketahui. */
export interface Focus { readonly here: string | null; readonly goal: string }
interface Stop { readonly station: Station; readonly at: Pt; readonly lines: readonly string[]; readonly dot: SVGCircleElement; readonly text: SVGTextElement; readonly rank: number }
interface Drawn { readonly track: Track2D; readonly base: SVGPathElement; readonly pattern: SVGPathElement }

const GLYPH_WIDTH = 0.55, DOTS_FROM_SCALE = 26, TAGS_FROM_SCALE = 14, TAG_ROOM = 26, TAG_EVERY = 150, SIGN_FONT = 15;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const strokeAt = (scale: number): number => clamp(scale * 0.075, 1.8, 6);
const around = (p: Pt, w: number, h: number): Box => [p[0] - w, p[1] - h, p[0] + w, p[1] + h];

function setPattern(path: SVGPathElement, d: string, pattern: LinePattern, w: number): void {
  const f = (a: number, b: number) => `${a.toFixed(1)} ${b.toFixed(1)}`;
  const [width, dash] = { polos: [0, 'none'], putus: [w * 0.36, f(w * 2.4, w * 1.6)], titik: [w * 0.5, f(0.1, w * 1.9)], ganda: [w * 0.36, 'none'], silang: [w, f(w * 0.35, w * 1.9)] }[pattern] as [number, string];
  path.setAttribute('d', width ? d : '');
  path.setAttribute('stroke-width', width.toFixed(1));
  path.setAttribute('stroke-dasharray', dash);
}

function tagOf(line: Line): SVGGElement {
  const w = line.letter.length > 1 ? 30 : 22;
  return s('g', { class: 'kt-map-tag', '--line': line.color }, s('rect', { x: -w / 2, y: -11, width: w, height: 22, rx: 11 }), s('text', { y: 4.8, 'text-anchor': 'middle' }, line.letter));
}
const shift = (g: SVGElement, x: number, y: number) => g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);

/** Papan nama posisi atau tujuan: selalu tampil, tidak ikut berebut tempat dengan nama lain. */
const signOf = (name: string) => s('g', { class: name }, s('circle', { r: 16, class: 'kt-pulse' }), s('path'), s('circle', { r: 8 }), s('text', { 'text-anchor': 'middle', 'font-size': SIGN_FONT }));
const signHalf = (name: string) => (name.length * SIGN_FONT * GLYPH_WIDTH) / 2 + 10;
function drawSign(sign: SVGGElement, name: string, side: 1 | -1): void {
  const x = signHalf(name), y = (v: number) => v * side;
  sign.querySelector('path')!.setAttribute('d', `M0 ${y(9)}L7 ${y(17)}H${x}V${y(43)}H${-x}V${y(17)}H-7Z`);
  const text = sign.querySelector('text')!;
  text.textContent = name;
  text.setAttribute('y', String(y(30) + 5.2));
}

function drawLine(track: Track2D): Drawn {
  const { line } = track;
  return { track, base: s('path', { '--line': line.color }), pattern: s('path', { class: 'kt-map-pat', 'stroke-linecap': line.pattern === 'titik' ? 'round' : 'butt' }) };
}

export class NetworkArt {
  readonly root = s('g');
  readonly stops: ReadonlyMap<string, Stop>;
  private readonly drawn: readonly Drawn[];
  private readonly tagLayer = s('g');
  private readonly here = signOf('kt-map-here');
  private readonly goal = signOf('kt-map-goal');
  private focus: Focus = { here: null, goal: '' };
  private goalSide: 1 | -1 = -1;

  constructor(stations: readonly Station[], lines: readonly Line[]) {
    const at = projectStations(stations);
    this.drawn = buildTracks(lines, at).filter((t) => t.base.length > 1).map(drawLine);
    this.stops = new Map(stations.map((station) => {
      const through = lines.filter((l) => l.stops.includes(station.id)), hub = through.length > 1;
      const dot = s('circle', { class: hub ? 'kt-hub' : 'kt-dot', '--line': through[0]?.color });
      return [station.id, { station, at: at.get(station.id)!, lines: through.map((l) => l.id), dot, text: s('text', { class: hub ? 'kt-hub-name' : null }, station.name), rank: through.length + station.crowd * 2 }];
    }));
    const all = [...this.stops.values()];
    this.root.append(s('g', { class: 'kt-map-net' }, ...this.drawn.flatMap((d) => [d.base, d.pattern]), ...all.map((x) => x.dot), this.tagLayer), s('g', { class: 'kt-map-names' }, ...all.map((x) => x.text)), this.here, this.goal);
  }

  setFocus(focus: Focus): void { this.focus = focus; }

  /** Gambar ulang untuk satu tingkat zoom (px per km). Geser peta tidak memanggil ini. */
  layout(scale: number): void {
    const w = strokeAt(scale), spots = new Map<string, Pt>(), taken = this.layoutSigns(scale), hubs: Box[] = [];
    const paths = this.drawn.map((d) => this.layoutLine(d, scale, w, spots));
    for (const [id, stop] of this.stops) {
      const hub = stop.lines.length > 1, centre: Pt = [stop.at[0] * scale, stop.at[1] * scale], p = hub ? centre : spots.get(id) ?? centre;
      stop.dot.setAttribute('cx', p[0].toFixed(1));
      stop.dot.setAttribute('cy', p[1].toFixed(1));
      stop.dot.setAttribute('r', (hub ? w * 0.85 + Math.min(4, stop.lines.length) * 0.4 : w * 0.62).toFixed(1));
      stop.dot.style.display = hub || scale > DOTS_FROM_SCALE ? '' : 'none';
      if (hub) hubs.push(around(p, w * 0.6, w * 0.6));
    }
    // Berebut tempat, dari yang paling dibutuhkan: nama stasiun ganti, huruf jalur, lalu nama stasiun lain.
    const order = [...this.stops.values()].filter((x) => x.station.id !== this.focus.here && x.station.id !== this.focus.goal).sort((a, b) => b.rank - a.rank);
    this.layoutNames(order.filter((x) => x.lines.length > 1), scale, w, taken);
    this.tagLayer.replaceChildren(...(scale < TAGS_FROM_SCALE ? [] : this.drawn.flatMap((d, i) => this.lineTags(d.track.line, paths[i]!, scale, taken, hubs))));
    this.layoutNames(order.filter((x) => x.lines.length < 2), scale, w, taken);
    for (const id of [this.focus.here, this.focus.goal]) { const text = this.stops.get(id ?? '')?.text; if (text) text.style.display = 'none'; }
  }

  /** Yang lebih utara papannya di atas, yang lebih selatan di bawah, jadi keduanya tidak pernah bertumpuk. */
  private layoutSigns(scale: number): Box[] {
    const { here, goal } = this.focus, hereY = this.stops.get(here ?? '')?.at[1], goalY = this.stops.get(goal)?.at[1] ?? 0;
    if (hereY !== undefined) this.goalSide = goalY <= hereY ? -1 : 1; // di kereta papannya tetap di sisi terakhir
    return ([[this.goal, goal, this.goalSide], [this.here, here, this.goalSide === 1 ? -1 : 1]] as const).flatMap(([sign, id, side]) => {
      const stop = this.stops.get(id ?? '');
      sign.style.display = stop ? '' : 'none';
      if (!stop) return [];
      const x = stop.at[0] * scale, y = stop.at[1] * scale, half = signHalf(stop.station.name);
      drawSign(sign, stop.station.name, side);
      shift(sign, x, y);
      return [around([x, y + side * 30], half + 2, 16), around([x, y], 11, 16)];
    });
  }

  private layoutLine({ track, base, pattern }: Drawn, scale: number, w: number, spots: Map<string, Pt>): readonly Curve[] {
    const points = place(track, scale, w + 1), parts = curves(points, track.line.loop), path = move(points[0]!) + parts.map((x) => x.path).join('');
    points.forEach((p, i) => spots.set(track.line.stops[i]!, p));
    base.setAttribute('d', path);
    base.setAttribute('stroke-width', w.toFixed(1));
    setPattern(pattern, path, track.line.pattern, w);
    return parts;
  }

  /** Huruf jalur di dekat kedua ujung, lalu diulang di sepanjang garis supaya jalur bisa diikuti dari mana saja. */
  private lineTags(line: Line, parts: readonly Curve[], scale: number, taken: Box[], hubs: readonly Box[]): readonly SVGGElement[] {
    const every = (TAG_EVERY * scale) / 2 ** Math.floor(Math.log2(scale)); // jarak tetap di peta per kelipatan zoom, supaya huruf tidak berpindah-pindah
    const tags = new Map<number, SVGGElement>();
    const put = (i: number): boolean => {
      if (tags.has(i)) return true;
      const { at, length } = parts[i]!, w = line.letter.length > 1 ? 15 : 12;
      if (scale > DOTS_FROM_SCALE && length < TAG_ROOM) return false;
      const spot = (length < TAG_ROOM * 2 ? [0.5] : [0.5, 0.3, 0.7]).map(at).find((p) => isFree(around(p, w, 11), taken) && isFree(around(p, w, 11), hubs));
      if (!spot) return false;
      const tag = tagOf(line);
      shift(tag, spot[0], spot[1]);
      taken.push(around(spot, w, 11));
      tags.set(i, tag);
      return true;
    };
    const order = parts.map((_, i) => i);
    if (!line.loop) { order.find(put); order.findLast(put); }
    let since = line.loop ? every : 0;
    for (const i of order) {
      since += parts[i]!.length;
      if (tags.has(i) || (since >= every && put(i))) since = 0;
    }
    return [...tags.values()];
  }

  private layoutNames(stops: readonly Stop[], scale: number, w: number, taken: Box[]): void {
    const size = clamp(10.5 + scale * 0.035, 14, 15);
    const asks = stops.map((x) => ({ id: x.station.id, x: x.at[0] * scale, y: x.at[1] * scale, width: x.station.name.length * size * GLYPH_WIDTH, reach: w + 5 }));
    const spots = placeLabels(asks, size * 1.25, clamp(10 - scale * 0.08, 2, 9), taken);
    for (const x of stops) {
      const spot = spots.get(x.station.id);
      x.text.style.display = spot ? '' : 'none';
      if (!spot) continue;
      const attrs = { x: spot.x.toFixed(1), y: spot.y.toFixed(1), 'text-anchor': spot.anchor, 'font-size': size.toFixed(1) };
      for (const [name, value] of Object.entries(attrs)) x.text.setAttribute(name, value);
    }
  }
}
