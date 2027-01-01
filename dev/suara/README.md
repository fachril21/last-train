# Suara pengumuman

Semua klip di `public/suara/genap/` dan `public/suara/ganjil/` dibuat komputer (TTS), bukan rekaman stasiun atau operator mana pun. Kalimatnya disusun di `src/tokyo/audio/kalimat.ts`, cara baca di `src/tokyo/data/bacaan.ts`.

## Kredit

Teks singkat untuk layar kredit:

> Suara pengumuman: Kokoro-82M oleh hexgrad (Apache 2.0), suara jf_alpha dan jf_tebukuro. jf_tebukuro memakai data Koniwa, tebukurowokaini (CC BY): https://github.com/koniwa/koniwa/blob/master/source/tnc/tnc__tebukurowokaini.txt

- Model: [hexgrad/Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0. Kartu modelnya mencantumkan data latih CC BY; nama sumber per suara ada di `VOICES.md` repo itu.
- `genap/` = jf_alpha (di kereta, peron genap, gangguan), `ganjil/` = jf_tebukuro (peron ganjil).
- Suara laki-laki jm_kumo tidak dipakai: pengenal suara Jepang Windows salah dengar 20 dari 66 klip angkanya (jf_tebukuro 7), padahal nomor peron harus jelas.
- Diolah: dipotong, disamakan kerasnya, diberi warna pengeras suara, dijadikan mp3.
- Tabel kana ke fonem mengikuti simbol `misaki` (MIT).

## Membuat ulang

    <python yang punya kokoro> dev/suara/buat.py --model <folder model>
    ... --ganjil jm_kumo          ganti suara
    python dev/suara/buat.py --cek               ukur hasilnya (durasi, puncak, hening)

Perlu Node, ffmpeg, dan paket Python numpy, soundfile, torch, kokoro. Jalankan ulang setiap kali `CLIPS` atau bacaan berubah; tes memeriksa kelengkapan berkasnya, bukan bunyinya.

Mesin `--mesin windows` (Haruka) hanya untuk uji di komputer sendiri; jangan disebarkan, izin suaranya tidak jelas.

# Suasana stasiun

Tiga rekaman lapangan asli di `public/suara/suasana/`, diputar berulang oleh `src/tokyo/audio/rekaman.ts`. Kalau satu saja gagal dimuat, gumam buatan kode yang dipakai.

| Berkas | Dipakai di | Sumber | Pembuat, lisensi | Mulai, panjang (detik) |
|---|---|---|---|---|
| aula | aula | [Inside Ueno station](https://archive.org/details/aporee_63377_72914) | hannes strobl, radio aporee, CC BY-SA 3.0 | 106, 40 |
| peron | peron | [Sound Effect: Tokyo Station](https://makotohiramatsu.itch.io/tokyo-station), trek 08 | Makoto Hiramatsu, CC BY 4.0 | 140, 43 |
| ramai | aula dan peron saat ramai, teredam di kereta | [Toserba Hanshin Umeda, lantai B1](https://archive.org/details/aporee_17312_20151) | maciej janasik, radio aporee, domain publik | 235, 37 |

Membuat ulang dari rekaman mentah (tidak disimpan di repo):

    python dev/suara/suasana.py <ueno.wav> 106 40 public/suara/suasana/aula.mp3
    python dev/suara/suasana.py <trek-08.wav> 140 43 public/suara/suasana/peron.mp3
    python dev/suara/suasana.py <hanshin.wav> 235 37 public/suara/suasana/ramai.mp3

Kerasnya disamakan lagi dengan `level()` saat dimuat. Kalau berkasnya diganti, ukur ulang terhadap gumam buatan.

Kalau memilih potongan lain, periksa gambar spektrumnya juga: pendeteksi ucapan tidak menangkap pengumuman yang bergema.
