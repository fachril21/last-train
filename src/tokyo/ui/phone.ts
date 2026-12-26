import type { Line, Station } from '../types.ts';
import type { Actions, RouteView, TripCard, Ui } from './model.ts';
import { clock, h, icon, keyed, setAttr, setText, show } from './dom.ts';
import type { Child } from './dom.ts';
import { legDetail, legStrip, patternLookup } from './parts.ts';
import type { PatternOf } from './parts.ts';
import { createNetworkMap } from './map/index.ts';

export type PhoneView = NonNullable<Parameters<Ui['showPhone']>[0]>;
export interface PhoneScreen { readonly el: HTMLElement; update(v: PhoneView, playing: boolean): void; opened(): void; dispose(): void }
interface Tools { readonly patternOf: PatternOf; readonly nameOf: (id: string) => string }

const yen = (amount: number) => `¥${amount.toLocaleString('id-ID')}`;
const changes = (n: number) => (n === 0 ? 'langsung' : `${n}x ganti`);

function tripHead(trip: TripCard, here: string, playing: boolean): readonly Child[] {
  return [
    h('p', { class: 'kt-from' }, h('small', {}, playing ? 'Posisi sekarang' : 'Dari'), h('strong', {}, here)),
    h('p', { class: 'kt-to' }, h('small', {}, 'Ke'), h('strong', {}, trip.to.name), h('span', { lang: 'ja', 'aria-hidden': 'true' }, trip.to.kanji)),
    h('p', { class: 'kt-exit' }, `Pintu keluar ${trip.exit}`, trip.deadline !== null && h('b', {}, `Paling telat berangkat ${clock(trip.deadline)}`)),
  ];
}

type CardState = 'tutup' | 'dipilih' | 'rinci';

function routeCard(route: RouteView, state: CardState, pick: (id: string) => void, tools: Tools, help: boolean): HTMLElement {
  const detailId = `kt-r-${route.id}`, chosen = state !== 'tutup', open = state === 'rinci';
  return h('li', { class: 'kt-route', 'data-open': chosen },
    h('button', { type: 'button', 'aria-pressed': String(chosen), 'aria-expanded': String(open), 'aria-controls': open ? detailId : null, click: () => pick(route.id) },
      h('span', { class: 'kt-route-top' }, h('small', {}, 'Tiba'), h('b', {}, clock(route.arrive)), h('span', {}, `${route.minutes} mnt`),
        h('span', { class: 'kt-tags' }, ...route.tags.map((t) => h('em', {}, t)))),
      legStrip(route.legs, tools.patternOf),
      h('span', { class: 'kt-route-meta' }, h('span', {}, changes(route.transfers)), h('span', {}, `jalan ${route.walkMinutes} mnt`), h('span', {}, yen(route.fare)), chosen && h('span', { class: 'kt-route-more' }, open ? 'Tutup' : 'Rincian'))),
    route.warning ? h('p', { class: 'kt-warn' }, icon('awas'), route.warning) : null,
    open ? h('ol', { class: 'kt-detail', id: detailId }, ...route.legs.map((l) => legDetail(l, tools.patternOf, tools.nameOf, help))) : null);
}

/** Tab dan Escape ditangani di dalam HP supaya fokus tidak lari ke HUD di belakang. */
function trapKeys(el: HTMLElement, close: () => void): void {
  el.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key !== 'Tab') return;
    event.stopPropagation();
    const items = [...el.querySelectorAll<HTMLElement | SVGElement>('button:not(:disabled),summary,[tabindex="0"]')].filter((n) => n.getClientRects().length > 0);
    const first = items[0], last = items[items.length - 1], active = document.activeElement;
    if (event.shiftKey && (active === first || active === el)) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first?.focus(); }
  });
}

function buildShell(actions: Actions, map: HTMLElement, onLeave: () => void) {
  const time = h('b'), head = h('div', { class: 'kt-trip' }), list = h('ul', { class: 'kt-routes' });
  const hint = h('p', { class: 'kt-hint' }, 'Rute HP aman, tapi jarang jadi yang paling cepat.');
  const go = h('button', { type: 'button', class: 'kt-go' }), again = h('button', { type: 'button', class: 'kt-plain', click: () => actions.replan() }, icon('ulang'), 'Cari ulang');
  const quit = h('button', { type: 'button', class: 'kt-plain', click: () => actions.title() }, 'Akhiri');
  const close = h('button', { type: 'button', class: 'kt-tool kt-close', click: onLeave }, icon('tutup'));
  const setTab = (id: string) => {
    el.dataset.tab = id;
    for (const t of tabs) t.setAttribute('aria-pressed', String(t.dataset.go === id));
  };
  const tabs = (['rute', 'peta'] as const).map((id) => h('button', { type: 'button', 'data-go': id, click: () => setTab(id) }, id === 'rute' ? 'Rute' : 'Peta'));
  const screen = h('div', { class: 'kt-screen' },
    h('div', { class: 'kt-bar' }, time, h('i', { class: 'kt-lens', 'aria-hidden': 'true' }), h('i', { class: 'kt-battery', 'aria-hidden': 'true' })),
    h('div', { class: 'kt-phone-head' }, head, close, h('div', { class: 'kt-tabs', role: 'group', 'aria-label': 'Tampilan' }, ...tabs)),
    h('div', { class: 'kt-phone-list' }, hint, list), h('div', { class: 'kt-phone-foot' }, quit, again, go));
  const el = h('div', { class: 'kt-phone', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'HP, pilih rute', tabindex: -1 }, h('div', { class: 'kt-device' }, screen), map);
  trapKeys(el, onLeave);
  return { el, time, head, list, hint, go, again, quit, close, setTab };
}

export function createPhone(data: { stations: readonly Station[]; lines: readonly Line[] }, actions: Actions): PhoneScreen {
  const names = new Map(data.stations.map((x) => [x.id, x.name])), tools: Tools = { patternOf: patternLookup(data.lines), nameOf: (id) => names.get(id) ?? id };
  const map = createNetworkMap(data.stations, data.lines);
  let view: PhoneView | null = null, selected: string | null = null, playing = false, signature = '', detailed = false;
  const ui = buildShell(actions, map.el, () => (playing ? actions.openPhone(false) : actions.title()));
  const putHead = keyed(ui.head);

  const draw = (mapToo = true) => {
    if (!view) return;
    const { routes, trip, hereId, help } = view, active = routes.find((r) => r.id === selected), hadFocus = ui.list.contains(document.activeElement);
    ui.list.replaceChildren(...(routes.length ? routes.map((r) => routeCard(r, r.id !== selected ? 'tutup' : detailed ? 'rinci' : 'dipilih', pick, tools, help)) : [h('li', { class: 'kt-warn' }, 'Belum ada rute dari sini. Coba cari ulang sebentar lagi.')]));
    if (hadFocus) (ui.list.querySelector<HTMLElement>('[aria-pressed="true"]') ?? ui.el).focus({ preventScroll: true });
    ui.go.disabled = !active;
    if (mapToo) map.setFocus({ legs: active?.legs ?? [], here: hereId, goal: trip.to.id });
  };
  function pick(id: string): void {
    const same = id === selected;
    detailed = same && !detailed; // ketuk pertama memilih, ketuk lagi membuka rincian
    selected = id;
    draw(!same);
    ui.list.querySelector('[data-open]')?.scrollIntoView({ block: 'nearest' });
  }
  const routesChanged = (v: PhoneView): boolean => {
    if (view && view.routes === v.routes && view.hereId === v.hereId && view.trip === v.trip && view.chosen === v.chosen && view.help === v.help) return false;
    const next = `${v.hereId}>${v.trip.to.id}|${v.chosen}|${v.help}|${JSON.stringify(v.routes)}`, changed = next !== signature;
    signature = next;
    return changed;
  };
  ui.go.addEventListener('click', () => { if (selected !== null) actions.chooseRoute(selected); });
  return {
    el: ui.el,
    update(v, isPlaying) {
      playing = isPlaying;
      const here = tools.nameOf(v.hereId), changed = routesChanged(v);
      view = v;
      setText(ui.time, clock(v.time));
      putHead(`${here}>${v.trip.to.id}|${v.trip.exit}|${v.trip.deadline}|${playing}`, () => tripHead(v.trip, here, playing));
      setText(ui.hint, v.firstTime ? `${v.mood} Rute HP aman, tapi jarang jadi yang paling cepat.` : v.mood);
      show(ui.again, playing);
      show(ui.quit, playing);
      setText(ui.go, playing ? 'Pakai' : 'Berangkat');
      setAttr(ui.close, 'aria-label', playing ? 'Tutup HP' : 'Kembali ke judul');
      if (!changed) return;
      selected = v.routes.some((r) => r.id === v.chosen) ? v.chosen : v.routes[0]?.id ?? null;
      detailed = false;
      draw();
    },
    opened() { ui.setTab('rute'); (ui.go.disabled ? ui.el : ui.go).focus({ preventScroll: true }); },
    dispose: () => map.dispose(),
  };
}
