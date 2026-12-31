import type { Kendali } from './kendali.ts';

/** HUD dan HP dibuat di berkas lain; halaman tetap jalan selama berkas itu belum ada. */
interface ModulHud { readonly pasangHud: (wadah: HTMLElement) => unknown }
interface ModulHp { readonly bukaHp: (wadah: HTMLElement) => { tutup(): void } }
const HUD = import.meta.glob<ModulHud>('../hud/hud.ts'), HP = import.meta.glob<ModulHp>('../hp/hp.ts');
const wadah = (kelas: string): HTMLElement => { const d = document.createElement('div'); d.className = kelas; document.body.append(d); return d; };

export async function pasangAntarmuka(k: Kendali): Promise<void> {
  const hud = Object.values(HUD)[0], hp = Object.values(HP)[0];
  let buka: { tutup(): void } | null = null, tempat: HTMLElement | null = null, papanHud: HTMLElement | null = null, sibuk = false;
  const tampilkanHud = (ya: boolean) => { if (papanHud) papanHud.hidden = !ya; };
  const tutup = () => { buka?.tutup(); buka = null; tempat?.remove(); tempat = null; k.bekukan(false); tampilkanHud(true); };
  const bukaPeta = async () => {
    if (sibuk || !hp || buka) return;
    sibuk = true; const w = wadah('wadah-hp');
    try { buka = (await hp()).bukaHp(w); tempat = w; k.bekukan(true); tampilkanHud(false); } catch (e) { w.remove(); console.error('HP gagal dibuka', e); } finally { sibuk = false; }
    // HP juga punya tombol tutup sendiri; isinya hilang dari wadah saat itu terjadi.
    const lihat = new MutationObserver(() => { if (w.querySelector('.seni-hp')) return; lihat.disconnect(); if (tempat === w) tutup(); }); lihat.observe(w, { childList: true });
  };
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && buka) tutup(); else if (e.code === 'KeyM' && !e.repeat) void bukaPeta(); });
  if (hud && new URLSearchParams(location.search).get('hud') !== 'kosong') {
    const w = wadah('wadah-hud'); papanHud = w; (await hud()).pasangHud(w);
    w.querySelector('[data-aksi=hp]')?.addEventListener('click', () => void bukaPeta());
  }
}
