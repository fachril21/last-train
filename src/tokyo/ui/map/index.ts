import type { Line, Station } from '../../types.ts';
import { badge } from '../parts.ts';
import { h, icon, s, setAttr, show } from '../dom.ts';
import type { IconName } from '../dom.ts';
import { NetworkArt } from './art.ts';
import type { Focus } from './art.ts';
import { fitView, MapCamera } from './camera.ts';
import { attachGestures } from './gestures.ts';

export interface NetworkMap { readonly el: HTMLElement; readonly svg: SVGSVGElement; setFocus(focus: Focus): void; opened(): void; dispose(): void }

const TAP_RADIUS = 26, FIT_MAX_SCALE = 90, BUTTON_ZOOM = 1.6, MIN_VISIBLE = 40;

function stationCard(art: NetworkArt, lines: readonly Line[]) {
  const el = h('div', { class: 'kt-map-card', hidden: true, role: 'status' }), lineOf = new Map(lines.map((l) => [l.id, l]));
  const lineRow = (l: Line, station: string) => h('li', {}, badge(l.letter, l.color), h('span', {}, l.name),
    l.rapidStops && (l.rapidStops.includes(station) ? h('b', {}, 'Cepat berhenti') : h('small', {}, 'Cepat lewat')));
  return {
    el,
    showNear(camera: MapCamera, px: number, py: number): void {
      const { k, x, y } = camera.view;
      const near = [...art.stops.values()].map((stop) => ({ stop, d: Math.hypot(stop.at[0] * k + x - px, stop.at[1] * k + y - py) }))
        .filter((c) => c.d < TAP_RADIUS).sort((a, b) => a.d - b.d)[0];
      show(el, !!near);
      if (!near) return;
      const { station, lines: through } = near.stop;
      el.replaceChildren(h('p', {}, h('strong', {}, station.name), h('span', { lang: 'ja' }, station.kanji)), h('p', {}, station.district),
        h('ul', { class: 'kt-map-lines' }, ...through.map((id) => lineRow(lineOf.get(id)!, station.id))));
      el.scrollTop = 0;
    },
  };
}

export function createNetworkMap(stations: readonly Station[], lines: readonly Line[]): NetworkMap {
  const art = new NetworkArt(stations, lines), card = stationCard(art, lines);
  const svg = s('svg', { class: 'kt-map-svg', tabindex: 0, role: 'application', 'aria-label': 'Peta seluruh jalur. Panah untuk geser, plus dan minus untuk zoom.' }, art.root);
  let drawnScale = -1, focus: Focus = { here: null, goal: '' };
  const camera = new MapCamera((view) => {
    if (view.k !== drawnScale) { art.layout(view.k); drawnScale = view.k; }
    art.root.setAttribute('transform', `translate(${view.x.toFixed(1)} ${view.y.toFixed(1)})`);
  });
  const fit = (ids: readonly string[]) => {
    const view = fitView(ids.flatMap((id) => { const p = art.stops.get(id)?.at; return p ? [p] : []; }), camera.size, FIT_MAX_SCALE);
    if (view) camera.glide(view);
  };
  const everything = [...art.stops.keys()], fitTrip = () => fit([focus.here ?? '', focus.goal]);
  const button = (name: string, glyph: IconName, run: () => void) => h('button', { type: 'button', class: 'kt-tool', 'aria-label': name, title: name, click: run }, icon(glyph));
  const toTrip = button('Posisi dan tujuan', 'rute', fitTrip);
  const el = h('section', { class: 'kt-map', 'aria-label': 'Peta jaringan' }, svg, card.el,
    h('div', { class: 'kt-map-tools' }, button('Perbesar', 'tambah', () => camera.zoom(BUTTON_ZOOM)), button('Perkecil', 'kurang', () => camera.zoom(1 / BUTTON_ZOOM)),
      toTrip, button('Semua jalur', 'semua', () => fit(everything))));
  const detach = attachGestures(svg, { pan: (dx, dy) => camera.pan(dx, dy), zoom: (f, x, y) => camera.zoom(f, x, y), zoomCentre: (f) => camera.zoom(f), tap: (x, y) => card.showNear(camera, x, y) });
  const observer = new ResizeObserver(() => {
    const box = svg.getBoundingClientRect(), before = camera.size;
    if (box.width < MIN_VISIBLE) return;
    camera.size = { w: box.width, h: box.height };
    camera.minScale = (fitView([...art.stops.values()].map((x) => x.at), camera.size, FIT_MAX_SCALE)?.k ?? 1) * 0.8;
    if (before.w === 0) fitTrip(); else camera.pan((camera.size.w - before.w) / 2, (camera.size.h - before.h) / 2);
  });
  observer.observe(svg);
  return {
    el, svg,
    setFocus(next) {
      focus = next;
      art.setFocus(next);
      drawnScale = -1;
      for (const name of ['aria-label', 'title']) setAttr(toTrip, name, next.here === null ? 'Tujuan' : 'Posisi dan tujuan');
      if (camera.view.k) camera.set(camera.view);
    },
    /** Di kereta posisi tidak diketahui, jadi peta dibiarkan di tempat terakhir dilihat. */
    opened() {
      show(card.el, false);
      if (focus.here !== null) fitTrip();
    },
    dispose() { observer.disconnect(); detach(); camera.dispose(); },
  };
}
