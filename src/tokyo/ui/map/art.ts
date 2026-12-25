import type { Line, LinePattern, Station } from '../../types.ts';
import type { LegView } from '../model.ts';
import { inkOn } from '../parts.ts';
import { s } from '../dom.ts';
import { buildTracks, curves, legSegments, move, place, placeLabels, projectStations } from './geometry.ts';
import type { Pt, Track2D } from './geometry.ts';

/** Lapisan gambar peta. Tebal garis & teks tetap di layar; hanya posisi yang ikut zoom. */
export interface Focus { readonly legs: readonly LegView[]; readonly here: string; readonly goal: string }
interface Stop { readonly station: Station; readonly at: Pt; readonly lines: readonly string[]; readonly dot: SVGCircleElement; readonly text: SVGTextElement; readonly rank: number }
interface Drawn { readonly track: Track2D; readonly base: SVGPathElement; readonly pattern: SVGPathElement; readonly ends: readonly SVGGElement[] }
interface RoutePath { readonly line: Line; readonly segments: readonly number[]; readonly casing: SVGPathElement; readonly base: SVGPathElement; readonly pattern: SVGPathElement; readonly tag: SVGGElement }

const GLYPH_WIDTH = 0.6, DOTS_FROM_SCALE = 26, TAGS_FROM_SCALE = 14, TAG_GAP = 15, TAG_STEP = 24, TAG_HEIGHT = 18;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const strokeAt = (scale: number): number => clamp(scale * 0.075, 1.8, 6);

function setPattern(path: SVGPathElement, d: string, pattern: LinePattern, w: number): void {
  const f = (a: number, b: number) => `${a.toFixed(1)} ${b.toFixed(1)}`;
  const [width, dash] = { polos: [0, 'none'], putus: [w * 0.36, f(w * 2.4, w * 1.6)], titik: [w * 0.5, f(0.1, w * 1.9)], ganda: [w * 0.36, 'none'], silang: [w, f(w * 0.35, w * 1.9)] }[pattern] as [number, string];
  path.setAttribute('d', width ? d : '');
  path.setAttribute('stroke-width', width.toFixed(1));
  path.setAttribute('stroke-dasharray', dash);
}
const patternPath = (line: Line) => s('path', { class: 'kt-map-pat', 'stroke-linecap': line.pattern === 'titik' ? 'round' : 'butt' });

function tagOf(line: { readonly letter: string; readonly color: string }): SVGGElement {
  const w = line.letter.length > 1 ? 23 : 17;
  return s('g', { class: 'kt-map-tag' }, s('rect', { x: -w / 2, y: -8.5, width: w, height: 17, rx: 3, fill: line.color }), s('text', { y: 4.2, 'text-anchor': 'middle', fill: inkOn(line.color) }, line.letter));
}
const shift = (g: SVGElement, x: number, y: number) => g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);

/** Huruf jalur yang berebut satu ujung dijejer ke kanan. */
function freeSpot(want: Pt, taken: readonly Pt[]): Pt {
  const free = (x: number) => taken.every((t) => Math.abs(t[0] - x) >= TAG_STEP || Math.abs(t[1] - want[1]) >= TAG_HEIGHT);
  const step = [0, 1, 2, 3, 4, 5].find((i) => free(want[0] + i * TAG_STEP)) ?? 0;
  return [want[0] + step * TAG_STEP, want[1]];
}

function drawLine(track: Track2D): Drawn {
  const { line, base } = track;
  return { track, base: s('path', { stroke: line.color }), pattern: patternPath(line), ends: (line.loop ? [0] : [0, base.length - 1]).map(() => tagOf(line)) };
}

export class NetworkArt {
  readonly root = s('g');
  readonly stops: ReadonlyMap<string, Stop>;
  private readonly drawn: readonly Drawn[];
  private readonly netLayer = s('g', { class: 'kt-map-net' });
  private readonly routeLayer = s('g', { class: 'kt-map-route' });
  private readonly here = s('g', { class: 'kt-map-here' }, s('circle', { r: 16, class: 'kt-pulse' }), s('circle', { r: 8 }), s('circle', { r: 3, class: 'kt-core' }));
  private readonly goal = s('g', { class: 'kt-map-goal' }, s('path', { d: 'M0 0L-9 -15A10.5 10.5 0 1 1 9 -15Z' }), s('circle', { cy: -20, r: 4 }));
  private route: readonly RoutePath[] = [];
  private focus: Focus = { legs: [], here: '', goal: '' };
  private routeIds: ReadonlySet<string> = new Set();

  constructor(stations: readonly Station[], lines: readonly Line[]) {
    const at = projectStations(stations);
    this.drawn = buildTracks(lines, at).filter((t) => t.base.length > 1).map(drawLine);
    this.stops = new Map(stations.map((station) => {
      const through = lines.filter((l) => l.stops.includes(station.id)), hub = through.length > 1;
      const dot = s('circle', { class: hub ? 'kt-hub' : 'kt-dot', stroke: hub ? null : through[0]?.color });
      return [station.id, { station, at: at.get(station.id)!, lines: through.map((l) => l.id), dot, text: s('text', {}, station.name), rank: through.length + station.crowd * 2 }];
    }));
    const all = [...this.stops.values()];
    this.netLayer.append(...this.drawn.flatMap((d) => [d.base, d.pattern]), ...all.map((x) => x.dot), ...this.drawn.flatMap((d) => d.ends));
    this.root.append(this.netLayer, this.routeLayer, s('g', { class: 'kt-map-names' }, ...all.map((x) => x.text)), this.here, this.goal);
  }

  setFocus(focus: Focus): void {
    this.focus = focus;
    this.routeIds = new Set([...focus.legs.flatMap((l) => [l.stopIds[0] ?? '', l.stopIds[l.stopIds.length - 1] ?? '']), focus.here, focus.goal]);
    this.route = focus.legs.flatMap((leg) => {
      const line = this.drawn.find((d) => d.track.line.id === leg.lineId)?.track.line, segments = line ? legSegments(line, leg.stopIds) : [];
      return line && segments.length ? [{ line, segments, casing: s('path', { class: 'kt-case' }), base: s('path', { stroke: leg.color }), pattern: patternPath(line), tag: tagOf(leg) }] : [];
    });
    this.routeLayer.replaceChildren(...this.route.map((r) => r.casing), ...this.route.flatMap((r) => [r.base, r.pattern]), ...this.route.map((r) => r.tag));
    this.dim(true);
  }

  /** true: jaringan diredupkan supaya rute menonjol. */
  dim(on: boolean): void { this.netLayer.classList.toggle('kt-dim', on && this.route.length > 0); }

  /** Gambar ulang untuk satu tingkat zoom (px per km). Geser peta tidak memanggil ini. */
  layout(scale: number): void {
    const w = strokeAt(scale), spots = new Map<string, Pt>(), taken: Pt[] = [];
    const tags = this.drawn.flatMap((d) => this.layoutLine(d, scale, w, spots, taken));
    for (const [id, stop] of this.stops) {
      const hub = stop.lines.length > 1, centre: Pt = [stop.at[0] * scale, stop.at[1] * scale], p = hub ? centre : spots.get(id) ?? centre;
      stop.dot.setAttribute('cx', p[0].toFixed(1));
      stop.dot.setAttribute('cy', p[1].toFixed(1));
      stop.dot.setAttribute('r', (hub ? w * 0.85 + Math.min(4, stop.lines.length) * 0.4 : w * 0.62).toFixed(1));
      stop.dot.style.display = hub || scale > DOTS_FROM_SCALE ? '' : 'none';
    }
    for (const [mark, id] of [[this.here, this.focus.here], [this.goal, this.focus.goal]] as const) {
      const stop = this.stops.get(id);
      mark.style.display = stop ? '' : 'none';
      if (stop) shift(mark, stop.at[0] * scale, stop.at[1] * scale);
    }
    this.netLayer.classList.toggle('kt-far', scale < TAGS_FROM_SCALE); // terlalu kecil: huruf jalur saling menutupi
    this.layoutNames(scale, w, scale < TAGS_FROM_SCALE ? [] : tags);
  }

  /** Mengembalikan posisi huruf jalur supaya nama stasiun tidak menimpanya. */
  private layoutLine(d: Drawn, scale: number, w: number, spots: Map<string, Pt>, taken: Pt[]): readonly Pt[] {
    const { track } = d, points = place(track, scale, w + 1), parts = curves(points, track.line.loop), path = move(points[0]!) + parts.join('');
    points.forEach((p, i) => spots.set(track.line.stops[i]!, p));
    d.base.setAttribute('d', path);
    d.base.setAttribute('stroke-width', w.toFixed(1));
    setPattern(d.pattern, path, track.line.pattern, w);
    const ends = d.ends.map((tag, i): Pt => {
      const end = points[i === 0 ? 0 : points.length - 1]!, next = points[i === 0 ? 1 : points.length - 2]!, len = Math.hypot(end[0] - next[0], end[1] - next[1]) || 1;
      const p = freeSpot([end[0] + ((end[0] - next[0]) / len) * TAG_GAP, end[1] + ((end[1] - next[1]) / len) * TAG_GAP], taken);
      taken.push(p);
      shift(tag, p[0], p[1]);
      return p;
    });
    const mids = this.route.filter((r) => r.line.id === track.line.id).map((r) => this.layoutRoute(r, points, parts, Math.max(6, w * 1.35)));
    return [...mids, ...ends];
  }

  private layoutRoute(r: RoutePath, points: readonly Pt[], parts: readonly string[], w: number): Pt {
    const path = move(points[r.segments[0]!]!) + r.segments.map((i) => parts[i]).join('');
    r.casing.setAttribute('d', path);
    r.casing.setAttribute('stroke-width', (w + 5).toFixed(1));
    r.base.setAttribute('d', path);
    r.base.setAttribute('stroke-width', w.toFixed(1));
    setPattern(r.pattern, path, r.line.pattern, w);
    const mid = r.segments[Math.floor(r.segments.length / 2)]!, a = points[mid]!, b = points[(mid + 1) % points.length]!;
    const p: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    shift(r.tag, p[0], p[1]);
    return p;
  }

  private layoutNames(scale: number, w: number, blocked: readonly Pt[]): void {
    const size = clamp(9.5 + scale * 0.03, 11, 13), strong = size + 2, isMain = (x: Stop) => this.routeIds.has(x.station.id);
    const order = [...this.stops.values()].sort((a, b) => Number(isMain(b)) - Number(isMain(a)) || b.rank - a.rank);
    const asks = order.map((x) => ({
      id: x.station.id, x: x.at[0] * scale, y: x.at[1] * scale, width: x.station.name.length * (isMain(x) ? strong : size) * GLYPH_WIDTH, reach: isMain(x) ? 14 : w + 5,
    }));
    const pin = this.stops.get(this.focus.goal)?.at, pins: readonly Pt[] = pin ? [[pin[0] * scale, pin[1] * scale - 18]] : [];
    const spots = placeLabels(asks, size * 1.25, clamp(10 - scale * 0.08, 2, 9), [...blocked, ...pins]);
    for (const x of this.stops.values()) {
      const spot = spots.get(x.station.id);
      x.text.style.display = spot ? '' : 'none';
      if (!spot) continue;
      const attrs = { x: spot.x.toFixed(1), y: spot.y.toFixed(1), 'text-anchor': spot.anchor, 'font-size': (isMain(x) ? strong : size).toFixed(1), class: isMain(x) ? 'kt-main' : '' };
      for (const [name, value] of Object.entries(attrs)) x.text.setAttribute(name, value);
    }
  }
}
