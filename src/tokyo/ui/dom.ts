/** Alat kecil DOM. Tidak ada innerHTML: semua teks masuk lewat textContent. */
export type Child = Node | string | null | undefined | false;
type Value = string | number | boolean | null | undefined | (() => void);
export type Attrs = Readonly<Record<string, Value>>;

const SVG_NS = 'http://www.w3.org/2000/svg';
const isShown = (c: Child): c is Node | string => !!c;

function apply(node: HTMLElement | SVGElement, attrs: Attrs): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === 'function') node.addEventListener(key, value);
    else if (key.startsWith('--')) node.style.setProperty(key, String(value));
    else node.setAttribute(key, value === true ? '' : String(value));
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: readonly Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  apply(node, attrs);
  node.append(...children.filter(isShown));
  return node;
}

export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: readonly Child[]): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  apply(node, attrs);
  node.append(...children.filter(isShown));
  return node;
}

/** Tulis hanya kalau berubah, supaya HUD 10x per detik tidak memicu layout. */
export function setText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}
export function setAttr(node: Element, name: string, value: string | null): void {
  if (value === null) { if (node.hasAttribute(name)) node.removeAttribute(name); }
  else if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}
export function setVar(node: HTMLElement | SVGElement, name: string, value: string): void {
  if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
}
export function show(node: HTMLElement, visible: boolean): void {
  if (node.hidden === visible) node.hidden = !visible;
}
/** Bangun ulang isi hanya saat kuncinya berubah. */
export function keyed(node: Element): (key: string, build: () => readonly Child[]) => void {
  let last: string | null = null;
  return (key, build) => {
    if (key === last) return;
    last = key;
    node.replaceChildren(...build().filter(isShown));
  };
}

const ICONS = {
  hp: 'M7 2h10v20H7zM10.5 19h3',
  atas: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  suara: 'M4 9v6h4l5 4V5L8 9zM16 9q2 3 0 6M18.5 6.5q4 5.5 0 11',
  bisu: 'M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5',
  tutup: 'M5 5l14 14M19 5L5 19', tambah: 'M12 5v14M5 12h14', kurang: 'M5 12h14',
  kiri: 'M15 5l-7 7 7 7', kanan: 'M9 5l7 7-7 7',
  lari: 'M15 4.5h.1M6 11l4-3 4 1.5 2 3.5h3M12 9.5l-2 5 4 2.5-1 5M10 15l-2 3H4',
  rute: 'M6 4v9a4 4 0 0 0 4 4h9M15 13l4 4-4 4',
  semua: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  awas: 'M12 3L2.5 20h19zM12 10v4M12 17h.1',
  ulang: 'M19 9a8 8 0 1 0 1 5M20 3v6h-6',
} as const;
export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGSVGElement {
  return s('svg', { viewBox: '0 0 24 24', class: 'kt-icon', 'aria-hidden': 'true' }, s('path', { d: ICONS[name] }));
}
export function setIcon(button: HTMLElement, name: IconName): void {
  const path = button.querySelector('svg.kt-icon path');
  if (path) setAttr(path, 'd', ICONS[name]);
}

const two = (n: number) => String(n).padStart(2, '0');
/** Detik game -> 'HH:MM'; lewat tengah malam kembali ke 00. */
export function clock(time: number): string {
  if (!Number.isFinite(time)) return '--:--';
  const minutes = Math.floor(time / 60);
  return `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
}
export function span(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return total >= 3600 ? `${Math.floor(total / 3600)}j ${two(Math.floor(total / 60) % 60)}m` : `${Math.floor(total / 60)}:${two(total % 60)}`;
}
export const minutesBetween = (a: number, b: number): number => Math.round((b - a) / 60);
export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
