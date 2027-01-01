# Kontrak contoh menu

Dasar: `docs/rencana-menu.md`. Halaman: http://127.0.0.1:5173/dev/menu.html (`?layar=judul|jeda|pengaturan|hasil|stempel|main|hp`, `&nilai=tepat|mepet|telat|kehabisan`). Gaya 3D yang harus sejiwa: `test-results/menu-latar.png`.

## Aturan semua agen
- Hanya ubah file bagianmu. Jangan ubah `src/`, `dev/seni/**`, `kerangka.*`, `utama.ts`, `hp.ts`, `main.ts`. Cacat di file bersama: laporkan beserta usul perbaikan.
- Server 5173 dinyalakan koordinator: pakai, jangan dimatikan atau dijalankan ulang. Tanpa commit, dependensi, atau unduhan.
- Tiap layar: `export const buat: BuatLayar` (lihat `kerangka.ts`), DOM lewat `h`/`s`/`icon` dari `src/tokyo/ui/dom.ts`, teks lewat textContent. CSS satu berkas per layar, diimpor dari TS-nya, semua pemilih diawali `.m-<layar>`. Pakai token `dev/seni/tema.css` serta `.m-tombol` dan `.m-karcis` dari `kerangka.css`. File < 400 baris, fungsi < 50 baris.
- Angka dan nama perjalanan dari `CONTOH`, supaya semua layar cocok. Bahasa Indonesia gaya "lu", tanpa kata "elo/kamu". Jangan pakai tanda pisah panjang.
- Keyboard penuh: fokus awal di pilihan utama (`tampil(true)`), panah atas/bawah berpindah dan berputar, Enter memilih, Escape kembali. Fokus selalu terlihat. `event.preventDefault()` pada Escape yang kamu tangani. Layar yang tersembunyi tidak boleh menangkap tombol.
- Teks paling kecil 14 px di rancangan 1280x720, kontras minimal 4,5:1. Hormati `halus()` dari `kerangka.ts`. Input tidak pernah menunggu animasi.
- Jangan mirip Persona (merah-hitam-putih dominan, huruf guntingan, tulisan miring acak, siluet berpose), Mini Metro (pilihan sebagai titik di garis jalur), atau aplikasi Google. Benda stasiunnya milik kita: papan, karcis, cap.
- Hindari rupa templat: jangan jadi kisi kartu seragam atau dasbor. Skala harus kontras: satu hal besar, sisanya tenang.
- Foto dengan Playwright (channel 'chrome', '--use-angle=d3d11') di 1280x720, 1920x1080, dan 1024x768 ke `test-results/menu/<layar>-*.png`. LIHAT dengan Read, nilai jujur seperti pengarah seni, minimal 3 putaran perbaikan. Tiap skrip di bawah 1 menit.

## A. Judul dan latar (`judul.ts/css`, `latar.ts`, `latar-diam.webp`)
- `pasangLatar`: adegan Gotokuji dari `dev/seni/adegan/*` (baca `utama.ts` di sana), peron dengan orang lewat, kamera diam dengan ayunan sangat halus. Kereta datang, berhenti, pergi berulang. `pintu()`: pintu kereta di depan kamera terbuka atau kamera maju ke pintunya, paling lama 600 ms. `beku` menghentikan semuanya dan menghentikan gambar ulang. Berhenti saat tab tersembunyi.
- Tokoh utama boleh terlihat menunggu di peron, tapi bukan berpose. Komposisi menyisakan bidang tenang untuk papan.
- Gambar diam `latar-diam.webp` (di bawah 200 KB, diambil dari sudut yang sama) tampil lewat CSS sampai `html[data-latar]` ada.
- Papan jadwal: Perjalanan jauh lebih besar dan terpilih; Rute Harian, Kereta Terakhir 終電, Tantang teman (kolom kode langsung di baris itu). Di bawahnya, tenang: Buku stempel ("37 dari 260") dan Pengaturan. Judul game "Kereta Terakhir" punya karakter sendiri. Huruf papan boleh berganti singkat (< 250 ms) saat baris dipilih; teks aslinya tetap satu node untuk pembaca layar.
- Satu klik atau Enter memanggil `aksi.mulai(mode)`. Kode kosong atau salah memberi pesan di baris itu.

## B. Jeda dan pengaturan (`jeda.ts/css`, `pengaturan.ts/css`)
- Jeda: karcis perjalanan (dari, ke, janji, sisa waktu) keluar dari sisi layar, dunia di belakangnya buram sampai papan stasiun tidak terbaca. Lanjut (utama), Pengaturan, Akhiri perjalanan. "Akhiri" bertanya dulu di tempat yang sama, fokus awal di "Batal". Tertulis bahwa jam berhenti dan peta tertutup.
- Pengaturan: satu halaman tanpa tab, dibuka dari judul dan jeda. Suara (utama, suasana, efek, pengumuman), Kontrol (WASD atau panah, Shift, seret, E, T, M, V, N, Spasi, Esc; cek `src/tokyo/game/controls.ts`), Gambar (otomatis, tajam, ringan; kurangi gerak yang memasang `html[data-kurangi-gerak]`). Langsung berlaku dan tersimpan di localStorage 'contoh-menu/pengaturan', aman kalau penyimpanan diblokir atau isinya rusak. Kredit suara dan data di kaki halaman (salin isinya dari `src/tokyo/ui/title.ts`).

## C. Hasil (`hasil.ts/css`)
- Membaca `document.documentElement.dataset.nilai`, atau `?nilai=`. Dua ketukan: cap besar jatuh di karcis (< 500 ms, tombol sudah aktif), lalu rincian muncul. Empat keadaan: tepat waktu, mepet (kurang dari 3 menit), telat, kehabisan kereta. Beda keadaan tidak hanya lewat warna.
- Isi: jam tiba besar, selisih dengan janji, garis waktu rute lu dan rute tercepat (lihat `src/tokyo/ui/result.ts`), menit yang hilang, stempel baru, "Lihat di peta" (tombol saja di contoh ini), bagikan dalam satu tombol yang membuka isi hasil dan kode. Tombol utama: "Tujuan baru" kalau tepat atau mepet, "Coba lagi" kalau telat atau kehabisan.

## D. Buku stempel (`stempel.ts/css`)
- Buku terbuka dua halaman, satu jalur per halaman ganda. Data asli `STATIONS` dan `LINES`; 37 stasiun contoh yang sudah dicap dipilih tetap dari benih, termasuk satu jalur yang tinggal 2 lagi. Cap: lingkaran atau bentuk stempel stasiun Jepang buatan sendiri dengan kanji, nama, dan gambar sederhana dari kode (bukan gambar unduhan), miring sedikit, tinta tidak rata. Yang belum: tempat kosong bertulis nama.
- Pindah jalur lewat pembatas buku berhuruf jalur dan panah kiri/kanan. 24 jalur harus muat. Satu stempel bisa dibuka: nama, kanji, daerah (`district`), jalur yang lewat. Jalur panjang (sampai 40-an stasiun) tetap rapi. Tampilkan "Jalur Lentera 12 dari 19" dan jalur yang hampir lengkap.
