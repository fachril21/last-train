import { type Quality, type Settings, deviceCalm, onSettings, saveSettings } from '../game/setelan.ts';
import { h, setText } from './dom.ts';

export interface SettingsScreen { readonly el: HTMLElement; focus(): void }

const VOLUMES = [['utama', 'Utama'], ['suasana', 'Suasana'], ['efek', 'Efek'], ['pengumuman', 'Pengumuman']] as const;
const QUALITIES: readonly (readonly [Quality, string, string])[] = [['otomatis', 'Otomatis', 'Ikut kemampuan perangkat lu'], ['tajam', 'Tajam', 'Butuh kartu grafis'], ['ringan', 'Ringan', 'Lebih lancar, baterai awet']];
type Row = readonly [keys: readonly string[], use: string, note?: string];
const KEYS: readonly Row[] = [
  [['W', 'A', 'S', 'D'], 'Jalan', 'atau tombol panah'], [['Shift'], 'Lari', 'tahan sambil jalan'], [['Seret'], 'Putar kamera', 'tahan tombol kiri mouse'],
  [['E'], 'Tombol utama', 'naik, turun, tanya petugas'], [['T'], 'Tunggu kereta', 'di kereta: percepat'], [['M'], 'Buka atau tutup HP'],
  [['V'], 'Lihat dari atas'], [['N'], 'Lompat ke stasiun berikutnya', 'di dalam kereta'], [['Spasi'], 'Ketuk irama melodi', 'saat menunggu kereta'], [['Esc'], 'Jeda, atau tutup HP'],
];
const TOUCH: readonly Row[] = [[['Kiri'], 'Jalan', 'tarik analog jauh buat lari'], [['Kanan'], 'Putar kamera', 'seret di sisi kanan layar'], [['Ketuk'], 'Irama melodi', 'saat menunggu kereta']];

/** Panah atas dan bawah berputar di antara pilihan yang tampak, Enter memilih di mana pun. Fokus yang hilang kembali ke yang pertama. */
export function menuKeys(el: HTMLElement, e: KeyboardEvent): void {
  const active = document.activeElement;
  if (e.key === 'Enter' && active instanceof HTMLInputElement && active.type === 'checkbox') { e.preventDefault(); active.click(); return; }
  const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const items = [...el.querySelectorAll<HTMLElement>('button, input:not([type=radio]):not(:disabled), input:checked:not(:disabled), a')].filter((n) => n.getClientRects().length > 0), now = items.indexOf(active as HTMLElement);
  items[now < 0 ? 0 : (now + step + items.length) % items.length]?.focus();
}

type Change = (change: Partial<Settings>) => void;
interface Part { readonly el: HTMLElement; sync(s: Settings): void }

function sound(change: Change): Part {
  const rows = VOLUMES.map(([id, name]) => {
    const input = h('input', { id: `kt-${id}`, type: 'range', min: 0, max: 100, step: 10, input: () => change({ [id]: input.valueAsNumber }) }), value = h('output', { for: `kt-${id}` });
    return { id, input, value, el: h('div', { class: 'kt-setelan-tuas' }, h('label', { for: `kt-${id}` }, name), input, value) };
  });
  return {
    el: h('section', { class: 'kt-setelan-suara', 'aria-labelledby': 'kt-setelan-suara' }, h('h3', { id: 'kt-setelan-suara' }, 'Suara'), ...rows.map((r) => r.el)),
    sync(s) {
      for (const { id, input, value } of rows) {
        const text = s[id] === 0 ? 'Mati' : String(s[id]);
        input.value = String(s[id]); input.style.setProperty('--isi', input.value); input.setAttribute('aria-valuetext', text); setText(value, text);
      }
    },
  };
}

function picture(change: Change): Part {
  const options = QUALITIES.map(([id, name, note]) => { const input = h('input', { type: 'radio', name: 'kt-kualitas', value: id, change: () => change({ kualitas: id }) }); return { id, input, el: h('label', {}, input, h('b', {}, name), h('small', {}, note)) }; });
  const calm = h('input', { type: 'checkbox', role: 'switch', change: () => change({ kurangiGerak: calm.checked }) }), note = h('small');
  return {
    el: h('section', { class: 'kt-setelan-gambar', 'aria-labelledby': 'kt-setelan-gambar' }, h('h3', { id: 'kt-setelan-gambar' }, 'Gambar'),
      h('div', { class: 'kt-setelan-sakelar', role: 'radiogroup', 'aria-labelledby': 'kt-setelan-gambar' }, ...options.map((o) => o.el)),
      h('label', { class: 'kt-setelan-gerak' }, calm, h('i', { 'aria-hidden': 'true' }), h('span', {}, h('b', {}, 'Kurangi gerak'), note))),
    sync(s) {
      for (const { id, input } of options) input.checked = s.kualitas === id;
      calm.checked = deviceCalm() || s.kurangiGerak;
      calm.disabled = deviceCalm();
      setText(note, deviceCalm() ? 'Menyala karena perangkat lu memintanya' : 'Kamera tidak berayun, layar berganti tanpa animasi');
    },
  };
}

const controls = () => h('section', { class: 'kt-setelan-kontrol', 'aria-labelledby': 'kt-setelan-kontrol' }, h('h3', { id: 'kt-setelan-kontrol' }, 'Kontrol'),
  h('dl', {}, ...(matchMedia('(pointer: coarse)').matches ? TOUCH : KEYS).map(([keys, use, note]) => h('div', {}, h('dt', {}, ...keys.map((k) => h('kbd', {}, k))), h('dd', {}, h('b', {}, use), note && h('small', {}, note))))));

const link = (href: string, text: string, lang?: string) => h('a', { href, target: '_blank', rel: 'noopener', lang }, text);
const credit = () => h('footer', {}, h('p', {}, 'Suara: Kokoro-82M oleh hexgrad (Apache 2.0). Suara jf_tebukuro memakai data ', link('https://github.com/koniwa/koniwa/blob/master/source/tnc/tnc__tebukurowokaini.txt', 'Koniwa'),
  ' (CC BY). Jumlah penumpang: ', h('span', { lang: 'ja' }, '国土交通省 '), link('https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-S12-2024.html', '国土数値情報', 'ja'), ' 2024 (CC BY 4.0), diolah. Suasana stasiun, dipotong dan diolah: hannes strobl, ', link('https://archive.org/details/aporee_63377_72914', 'Inside Ueno station', 'en'), ', radio aporee (', link('https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 3.0'),
  '); maciej janasik, ', link('https://archive.org/details/aporee_17312_20151', 'Hanshin Umeda'), ', radio aporee (', link('https://creativecommons.org/publicdomain/mark/1.0/', 'domain publik'),
  '); Makoto Hiramatsu, ', link('https://makotohiramatsu.itch.io/tokyo-station', 'Sound Effect: Tokyo Station', 'en'), ' (', link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), ').'));

/** Satu halaman untuk judul dan jeda. Tiap perubahan langsung berlaku. */
export function createSettings(close: () => void): SettingsScreen {
  const status = h('p', { role: 'status' }, 'Langsung berlaku dan tersimpan');
  const change: Change = (next) => setText(status, saveSettings(next) ? 'Langsung berlaku dan tersimpan' : 'Berlaku, tapi browser lu menolak menyimpan');
  const parts = [sound(change), picture(change)];
  const el = h('section', { class: 'kt-menu kt-setelan', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'kt-setelan-judul' }, h('div', { class: 'kt-setelan-panel' },
    h('header', {}, h('h2', { id: 'kt-setelan-judul' }, 'Pengaturan'), status, h('button', { type: 'button', class: 'kt-tombol', click: close }, 'Kembali', h('kbd', {}, 'Esc'))),
    ...parts.map((p) => p.el), controls(), credit()));
  onSettings((s) => parts.forEach((p) => p.sync(s)));
  return { el, focus: () => el.querySelector('input')!.focus({ preventScroll: true }) };
}
