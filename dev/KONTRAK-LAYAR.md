# Kontrak langkah 2: fondasi layar baru dan suara asli

Rencana: [docs/rencana-langkah-4.md](../docs/rencana-langkah-4.md). Langkah ini **tidak** membuat layar baru. Judul, HP, layar main, dan hasil baru dikerjakan di langkah 3.
Kerjaan dibagi per berkas. Jangan sentuh berkas milik bagian lain, `AGENTS.md`, atau git.

## Aturan umum

- Perubahan terkecil yang lengkap. Tanpa fitur, opsi, atau dependensi tambahan. Ikuti cara berkas di sekitarnya ditulis.
- Yang sudah disetujui tidak berubah: gerak, kamera, aturan main, waktu, tampilan jeda dan pengaturan, Gotokuji.
- Tes dulu, lalu kode. `npx tsc --noEmit` bersih dan tes vitest yang terkait lolos. `rtk` membungkus vitest: pakai `rtk vitest run <berkas>` dan percaya kode keluarnya, atau `.vitest/json/output.json` setelah mencocokkan `startTime`.
- Server dev sudah jalan di http://127.0.0.1:5173, jangan dihentikan. Catatan Playwright sementara ditaruh di scratchpad.
- Kalimat untuk pemain: Indonesia santai (lu/gua tidak perlu dipaksakan), pendek, tanpa bocoran rute, peron, atau jam tiba.

## A. Gaya bersama

Berkas: `src/tokyo/ui/tema.css` (baru), `src/tokyo/ui/karcis.css`, `src/tokyo/ui/index.ts` (baris impor saja), `dev/seni/tema.css`, `dev/menu/kerangka.css`, `dev/menu/*.css` bila perlu.

- `tema.css` jadi satu-satunya tempat token: isi `dev/seni/tema.css` sekarang ditambah `--awas: #a3231a`, `--fokus: #1b62d1`, dan `--tekan` (bayangan tombol saat ditekan). Di `:root`; pastikan tidak bentrok dengan `ui.css`.
- Di berkas yang sama, bentuk dasar yang dipakai lebih dari satu layar, berawalan `kt-`: `.kt-skala` (huruf dasar 16px/1.3, warna tinta, angka tabular, dan tangga zoom 1,25 / 1,5 / 2 yang sudah ada), huruf Jepang, `:focus-visible`, `.kt-tombol` beserta varian utama dan awas, `kbd`, `.kt-karcis*`, `.kt-panel` (panel HUD), `.kt-jendela` (jendela kereta di HUD contoh).
- `karcis.css` memakai token dan bentuk itu, tidak menulis ulang. `.kt-menu` tetap ada. **Jeda dan Pengaturan harus tampak sama persis**: bandingkan tangkapan layar sebelum dan sesudah di 1024x768, 1280x720, 1920x1080, selisih piksel 0 (latar game disembunyikan atau dibekukan supaya adil).
- Contoh di `dev/` mengimpor `src/tokyo/ui/tema.css`, tidak punya salinan token. Kelas `.m-tombol`/`.m-karcis` di contoh boleh tetap, asal tampilannya tidak berubah.
- Layar lama (judul, HP, layar main, hasil) tidak boleh berubah tampilannya.

## B. Data untuk layar

Berkas: `src/tokyo/ui/model.ts`, `src/tokyo/game/{session,storage,main}.ts`, `src/tokyo/ui/{title,result}.ts` (hanya yang perlu supaya layar lama tetap benar), `tests/tokyo-hasil.test.ts`, `tests/tokyo-session.test.ts`, `e2e/tokyo.spec.ts`.

```ts
export type Verdict = 'tepat' | 'mepet' | 'telat' | 'kehabisan'; // mepet: sampai kurang dari 3 menit sebelum janji, tetap menang
// ResultView
readonly verdict: Verdict;
readonly friend: 'lebih cepat' | 'lebih lambat' | null; // temannya, hanya mode tantangan dan kalau sampai. Tidak lagi ditempel di summary
readonly stamps: { readonly total: number; readonly fresh: readonly Station[] }; // butuh id untuk gambar capnya
// TitleView
readonly daily: Verdict | 'sudah' | null; // hasil percobaan PERTAMA hari ini. 'sudah' = simpanan lama tanpa hasil. Menggantikan dailyDone
// Actions
start(mode: Mode, code?: string): string | null; // kalimat masalah kodenya; null = jalan
```

- `won` dan `lost` tetap. `title` jadi kalimat hidup sesuai `verdict`: "Sampai! Masih sempat ngopi." / "Nyaris! Untung lari." / "Sampai, tapi udah ditungguin." / "Keretanya habis. Malam ini nginep di luar." Jangan menuduh pemain lari kalau ternyata tidak: pakai kalimat yang selalu benar bila perlu.
- `shareText` memakai "tepat waktu", "mepet", "telat N menit", "Ketinggalan kereta terakhir". Kode tantangan tidak berubah.
- `storage.ts`: hasil harian disimpan di kunci yang sama, simpanan lama tetap terbaca, nilai rusak diabaikan.
- Kode teman yang salah tampil di bawah kolomnya (pesan yang sudah ada di `title.ts`), bukan toast.
- Layar hasil lama menampilkan `friend` di tempat lama, supaya tidak ada informasi hilang.

## C. Gambar cap

Berkas: `src/tokyo/ui/{cap,cap-motif}.ts`, `src/tokyo/ui/cap.css`, `dev/menu/stempel*.{ts,css}`, `dev/menu/hasil.ts` (impor saja), `dev/menu/utama.ts` (impor saja), `tests/tokyo-cap.test.ts`.

- Pindahkan `stempel-cap.ts` dan `stempel-motif.ts` dari `dev/menu/` ke `src`, kelas `.m-stempel-cap` jadi `.kt-cap` beserta CSS tintanya. Rupa cap tidak berubah. Contoh di `dev/` memakai yang di `src`, tanpa salinan.
- Ekspor: `gambarCap(station)`, `definisiCap()`, `nodaTinta()`. `seratKertas()` tetap di contoh buku kalau hanya dipakai di sana.
- Kalau pemanggil harus memasang `definisiCap`/`nodaTinta` sendiri, sederhanakan jadi satu fungsi `siapkanCap()` yang aman dipanggil berkali-kali.
- Tes: semua 260 stasiun punya rancangan yang tetap dan sah.

## D. Suara asli

Berkas: `src/tokyo/audio/{engine,ambience,index}.ts`, `src/tokyo/audio/rekaman.ts` (baru, kalau perlu), `src/tokyo/ui/pengaturan.ts` (kredit saja), `dev/suara/README.md`, `tests/tokyo-suasana.test.ts` (baru). Rekaman siap di `public/suara/suasana/{aula,peron,ramai}.mp3` (40, 43, 37 detik, sudah dibuat menyambung).

- Dimuat setelah `unlock()`. Sebelum siap, atau kalau gagal (satu pun), gumam buatan yang sekarang tetap dipakai. Setelah siap, pindah halus dan `murmur` jadi 0. Kegagalan dicatat `console.warn`, tidak melempar.
- Lapisan: `aula` hanya di aula; `peron` hanya di peron; `ramai` mengikuti `crowd` di aula dan peron, tipis dan teredam di kereta. Judul: tidak ada.
- Kerasnya disamakan dengan `level()` yang ada. Total di aula dan peron pada tiap `crowd` kira-kira sekeras gumam sekarang: ukur, jangan kira-kira. Di crowd 0 masih terdengar pelan, di crowd 1 jelas ramai.
- Lewat jalur `ambience` yang sama, jadi tuas Suasana, jeda, dan pengecilan saat pengumuman otomatis berlaku. Mulai dari titik acak. mp3 menambah hening di ujung: buang sebelum diputar berulang (lihat `dev/suara/pilih.ts`, sudah menyelesaikan ini).
- Dipasang di `setScene` tiap gambar tanpa membuat node baru.
- Kredit di Pengaturan: hannes strobl, "Inside Ueno station", radio aporee, CC BY-SA 3.0; maciej janasik, Hanshin Umeda, radio aporee, domain publik; Makoto Hiramatsu, "Sound Effect: Tokyo Station", CC BY 4.0; dengan tautan sumber dan lisensi, dan "dipotong dan diolah". Panel Pengaturan tidak boleh meluber di 1024x768.
- README: bagian "Suasana stasiun" menyebut tiga yang dipakai dan perintah membuatnya.

| Berkas | Sumber | Mulai, panjang |
|---|---|---|
| aula | aporee_63377_72914 (Ueno) | 106, 40 |
| peron | itch.io Tokyo Station trek 08 | 140, 43 |
| ramai | aporee_17312_20151 (Hanshin) | 235, 37 |

# Langkah 3: empat layar baru

Contoh yang disetujui: `dev/menu.html` (judul, hasil) dan `dev/seni/{hud,hp}` (layar main, HP). Yang dipindah **rupanya**; datanya dari `ui/model.ts` yang asli, dan contohnya tidak diimpor oleh `src`. CSS lama sudah dipecah per layar: tulis ulang berkas layar lu, jangan menumpuk di atas yang lama.

## Berlaku untuk semua

- Akar layar memakai `.kt-skala` (kecuali HP, karena petanya menghitung piksel) dan bentuk dari `tema.css`. Warna, huruf, dan bayangan lewat token. `tema.css`, `ui.css`, `karcis.css`, `model.ts`, `index.ts`, `parts.ts`, `game/main.ts`, dan `e2e/` hanya disentuh pemiliknya; kalau perlu perubahan di sana, tulis di laporan.
- **Tidak ada bocoran**: rute, peron, arah, jam tiba, dan posisi di kereta tidak tampil selama perjalanan, kecuali jawaban petugas dan pelajaran yang memang sudah ada. Contoh HUD masih memuat "ke peron 2" dan "HP tiba 18:05": buang.
- Semua informasi dan tombol yang ada di layar lama tetap ada, kecuali yang disebut di sini. Nama tombol dan kelas yang dipakai tes dipertahankan: lihat `e2e/*.spec.ts` dan `dev/*.mjs`.
- Kotak fokus selalu terlihat, urutan keyboard masuk akal, teks paling kecil 14 px di 1280x720, kontras minimal 4,5:1, informasi tidak hanya lewat warna, `data-kurangi-gerak` dihormati.
- Ukuran yang dicek: 1024x768, 1280x720, 1440x900, 1920x1080, dan sentuh 390x844 serta 844x390. Tidak ada yang terpotong atau meluber. Nama stasiun dan jalur terpanjang di data ikut dicoba.
- Pemain sedang main game lain: pakai `--force_low_power_gpu`, satu browser per agent, tutup sesudahnya. Jangan mengukur kelancaran RTX.
- Server dev dipakai bersama dan memuat ulang tiap ada berkas berubah, jadi untuk mengecek buat salinan beku: `npx vite build --outDir <scratch>/dist --emptyOutDir` lalu `npx vite preview --outDir <scratch>/dist --port <port sendiri> --strictPort`. Matikan hanya proses yang lu jalankan.
- `animation`/`transition` hanya `transform`, `opacity`, `clip-path`, `translate`, `scale`. Tidak ada yang menunda input.
- Lihat sendiri tangkapan layarnya dan perbaiki sebelum melapor. Berkas di bawah 400 baris, fungsi di bawah 50 baris.

## 3a. Judul (port 4301)

Berkas: `ui/title.ts`, `ui/title.css`, `ui/judul/*` (baru, kalau perlu), `game/main.ts`, `game/stage.ts`, `game/latar-judul.ts` (baru), `public/` atau `src` untuk gambar diam, tes `tokyo-judul`.

- Papan nama dan papan jadwal seperti contoh. Keterangan Rute Harian: tanggal hari ini, atau hasilnya dari `v.daily`. Kode teman langsung di barisnya; masalahnya dari `actions.start()`.
- Plat "Buku stempel" belum dipasang (langkah 5). Gantinya satu baris kecil: jumlah stempel, stasiun dikunjungi, dan tepat waktu, hanya kalau `trips > 0`. Pengaturan tetap tombol.
- Latar: gambar diam dulu, lalu peron Gotokuji **yang sudah disiapkan game di belakang judul** (`stage`/`siapkan.ts`), dengan orang dan kereta lewat. Jangan membuat adegan atau renderer kedua, dan jangan memperlambat penyiapan. Di kualitas Ringan gambar diam boleh tetap dipakai. Kembali dari perjalanan ke judul harus tetap benar.
- Memilih mode: papan pergi dan kamera ke pintu, paling lama 0,6 detik, peta HP tetap muncul tanpa menunggu kalau `kurangi gerak` atau latar belum siap. Judul bisa dipakai sebelum latar siap. Kota malam tetap jadi latar HP sebelum berangkat dan "Lihat di peta".
- Rasa kamera, gerak, dan aturan main di perjalanan tidak berubah.

## 3b. HP dan peta (port 4302)

Berkas: `ui/phone.ts`, `ui/phone.css`, `ui/map/*`, `dev/seni/hp/*`.

- Rupa dari `dev/seni/hp/hp.css` dipindah ke `phone.css`; contoh lalu memakai yang di `src`. `hp.css` memakai nama `--fokus` untuk hal lain: ganti. Warna jalur lewat variabel langsung saat menggambar.
- Isi, interaksi peta, dan kecepatannya tidak berubah. Di kereta posisi tetap tidak ditunjukkan.

## 3c. Layar main (port 4303)

Berkas: `ui/play.ts`, `ui/play.css`, `ui/ride.ts`, `ui/song.ts`, `ui/song.css`, `ui/skip.ts`, `ui/skip.css`, `ui/stick.ts`, `ui/stick.css`, `ui/dom.ts` (ikon), `ui/ui.css` (toast saja), tes `tokyo-hud` bila ada logika.

- Susunan dari contoh HUD: petunjuk kiri atas (hanya saat ada `step`), ringkasan karcis kanan atas (jam, sisa waktu, tujuan, janji, tenaga), tombol aksi bawah kanan. Panel kereta, minigame, lawan, pemberitahuan, lompat stasiun, dan analog dirancang dengan bahasa yang sama.
- **Nama stasiun tidak boleh menutupi papan jadwal aula dan papan peron**: cek di Gotokuji (`seed=5301&level=2`) dan satu stasiun bawah tanah.
- HUD sesedikit mungkin menutupi dunia. Jarak tombol dan letak sentuh yang sekarang dipertahankan.

## 3d. Hasil (port 4304)

Berkas: `ui/result.ts`, `ui/result.css`, `ui/hasil/*` (baru, kalau perlu), `audio/sfx.ts` (bunyi cap saja), tes `tokyo-hasil-layar` bila ada logika.

- Karcis dicap dulu, rincian menyusul, seperti contoh. Cap berbeda bentuk di tiap `verdict`. `actions.stampSound()` tepat saat cap menempel; tidak bunyi kalau dilewati atau `kurangi gerak`. Enter dan klik langsung jalan walau cap masih jatuh.
- Tombol utama: menang "Tujuan baru" (`next`), kalah "Coba lagi" (`retry`), yang satunya jadi tombol kedua ("Ulangi rute ini" kalau menang). Lalu "Lihat di peta", "Bagikan" (membalik karcis: teks dan kode), "Ke judul".
- Semua data `ResultView` tampil: dua garis waktu, menit hilang, stempel baru dengan `gambarCap`, `friend` di samping selisih, `learned` satu baris per fakta, dan "N dari 260 stasiun". Nomor karcis contoh dibuang.
- "Lihat di peta" tetap membuka kota dengan legenda dan "Kembali ke hasil".
