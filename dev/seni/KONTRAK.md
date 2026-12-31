# Kontrak potongan contoh art

Rencana lengkap: `docs/rencana-art.md`. Tampilan yang sudah disetujui pemilik game: `test-results/hud/karcis-1600-0.png` dan `karcis-1600-1.png` (lihat gambar 3D-nya, HUD-nya diganti). Pemilik ingin **model dan art lebih detail** daripada itu.

## Aturan semua agen
- Hanya ubah file milikmu. Jangan ubah `src/`, `dev/gaya*`, `AGENTS.md`, `package.json`, dokumen, atau file agen lain. Tanpa git, tanpa paket baru, tanpa unduhan, tanpa agen tambahan.
- Server dev sudah jalan di port 5173. Jangan menyalakan atau mematikan server. Tiap perintah paling lama 1 menit. Satu proses Blender dan satu proses foto dalam satu waktu per agen.
- File < 400 baris, fungsi < 50 baris, tanpa kode mati, tanpa `console.log`, TypeScript strict dengan akhiran `.ts`. Komentar pendek berbahasa Indonesia, hanya untuk alasan yang tidak terlihat di kode.
- Berkas sementara di `test-results/seni/<bagianmu>/` (tidak ikut git).
- Persona 5 hanya acuan rasa. Dilarang meniru karakter, logo, font, UI, atau asetnya. Semua desain, merek, dan tulisan harus karangan sendiri.
- Nilai hasilmu dari foto, jujur seperti pengarah seni. Minimal 3 putaran perbaikan. Utamakan jarak kamera main (tokoh setinggi 60% layar, properti 3-8 m dari kamera).

## Gaya
- Cel shading grafis: bidang warna datar, batas bayangan tegas, garis tepi gelap tipis. Detail datang dari **bentuk** (tebal papan, bevel, lipatan, jahitan, engsel, sambungan), bukan bintik atau noda. Garis detail dan lipatan dilukis tegas di tekstur.
- Cahaya sore yang netral. Merah `#D7141A` hanya untuk hal penting, hitam `#0D0D0D`, putih `#F5F2EC` (sedikit diredam), aksen `#F2C230`, tint bayangan tokoh `#4A1F3D`. Jenuh tinggi hanya untuk aksen. Lingkungan lebih redup daripada tokoh.

## Aset Blender
- Skrip `art/<aset>.py` memakai `art/alat.py` (jangan diubah): `import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from alat import *`. Satu perintah membangun ulang semua keluarannya: `"/c/Program Files/Blender Foundation/Blender 5.2/blender" -b --factory-startup -P art/<aset>.py`.
- Alas di z=0, pusat di x=y=0, depan menghadap -Y Blender. `ekspor([...objek], "SM_Nama")` menulis `dev/seni/model/SM_Nama.glb`.
- Normal: `shade_smooth` + bevel + modifier WEIGHTED_NORMAL (atau auto smooth) supaya bidang datar tetap datar. Modifier diterapkan otomatis saat ekspor.
- UV wajib. Bahan `M_Nama` otomatis memakai `dev/seni/model/T_Nama_D.webp` (warna) dan `T_Nama_M.webp` (masker linear: **R** bayangan tetap, 0 selalu teduh, 1 biasa; **G** kilau; **B** cahaya tepi). Asal UV di browser = kiri atas gambar, dan pengekspor sudah membalik V dari Blender, jadi gambar disimpan apa adanya seperti terlihat di UV editor. Usahakan satu bahan per aset, atau berbagi atlas. Lukis dengan numpy/PIL (`python` di luar Blender punya PIL; Python Blender punya numpy) atau Cycles bake.
- Atribut titik opsional `_GARIS` (0..1) menipiskan garis tepi, misalnya di muka dan bagian rapat.
- Foto: `node dev/seni/foto.mjs SM_Nama` menghasilkan `test-results/seni/SM_Nama.png` berisi 6 sudut; sudut lain lewat argumen JSON (lihat komentar di file). Shadernya sedang disempurnakan agen lain, jadi gambarnya akan membaik sendiri; jangan mengakali kekurangan shader di aset.

## Pembagian file
| Bagian | Milik |
|---|---|
| HUD jalan | `dev/seni/hud/**`, `dev/seni/hud.html` |
| HP dan peta | `dev/seni/hp/**`, `dev/seni/hp.html` |
| Shader | `dev/seni/toon.ts`, `dev/seni/shader/**`, `dev/seni/shader.html`, `tests/seni-*.test.ts` |
| Properti kecil | `art/peti.py`, `art/properti.py` + pelukisnya, `SM_Peti`, `SM_Bangku`, `SM_PapanLipat`, `SM_PotTanaman` |
| Toko dan mesin | `art/toko.py`, `art/mesin.py`, `art/gerbang.py` + pelukisnya, `SM_TokoBuku`, `SM_MesinMinum`, `SM_Gerbang` |
| Tokoh | `art/tokoh*.py`, `SK_Tokoh` |
| Adegan | `dev/seni.html`, `dev/seni/adegan/**` |
| Bersama, jangan diubah | `art/alat.py`, `dev/seni/model.ts`, `tokoh.ts`, `pameran.*`, `foto.mjs`, `tema.css`, `KONTRAK.md` |

Kalau file bersama punya cacat yang menghalangi, tulis di laporanmu beserta perbaikan yang kamu usulkan.
