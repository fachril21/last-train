import { bukaHp } from './hp.ts';

/** ?dari=shimbashi&ke=shinjuku memakai id stasiun asli. */
const params = new URLSearchParams(location.search), tombol = document.querySelector('button')!;
const buka = () => { if (!document.querySelector('.seni-hp')) bukaHp(document.body, params.get('dari') ?? 'shimbashi', params.get('ke') ?? 'shinjuku'); };
tombol.addEventListener('click', buka);
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm') buka(); });
tombol.focus();
buka();
