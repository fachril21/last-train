import './hud.css';
import './karcis.css';
import karcis from './karcis.html?raw';

/** Memasang HUD karcis; ?hud=kosong untuk foto tanpa HUD. Isinya berkas statis kita sendiri. */
if (new URLSearchParams(location.search).get('hud') !== 'kosong') {
  const wadah = document.createElement('div');
  wadah.className = 'hud-karcis';
  wadah.append(document.createRange().createContextualFragment(karcis));
  document.body.append(wadah);
}
document.documentElement.dataset.hud = 'siap';
