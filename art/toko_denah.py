"""Letak gambar di atlas toko, mesin, dan gerbang. Dibaca pelukis (PIL) dan perakit (Blender), jadi tanpa impor luar."""

SELA = 10


def susun(ukuran, lebar):
    """Taruh tiap petak berjajar per baris, dari yang tertinggi. Hasil: nama -> (x, y, w, h) piksel dari kiri atas."""
    x = y = SELA
    baris, hasil = 0, {}
    for nama, (w, h) in sorted(ukuran.items(), key=lambda k: (-k[1][1], k[0])):
        if x + w + SELA > lebar:
            x, y, baris = SELA, y + baris + SELA, 0
        hasil[nama] = (x, y, w, h)
        x, baris = x + w + SELA, max(baris, h)
    assert y + baris + SELA <= lebar, f"atlas penuh: {y + baris} > {lebar}"
    return hasil


N_BUKU, N_MAJALAH, N_RAK, N_KARTU, N_LABEL = 24, 10, 6, 6, 5
TOKO = {
    "papan": (1480, 216), "kayu": (620, 200), "kayu_tua": (620, 140), "biru": (620, 160), "dinding": (240, 240),
    "lantai": (420, 300), "kain_a": (110, 230), "kain_b": (110, 230), "umpak": (130, 130), "kertas": (96, 96),
    "logam": (48, 48), "kuningan": (48, 48), "lampu": (64, 64), "bohlam": (48, 48), "hitam": (48, 48), "huruf": (48, 48),
    "poster": (190, 266), "jam": (150, 210), "bulan": (170, 170), "kepala_rak": (300, 72),
    **{f"rak{i}": (640, 176) for i in range(N_RAK)},
    **{f"sampul{i}": (92, 130) for i in range(N_BUKU)}, **{f"punggung{i}": (28, 130) for i in range(N_BUKU)},
    **{f"majalah{i}": (126, 168) for i in range(N_MAJALAH)},
    **{f"kartu{i}": (124, 88) for i in range(N_KARTU)}, **{f"label{i}": (110, 30) for i in range(N_LABEL)},
}

N_MINUM = 12
MESIN = {
    "kepala": (560, 88), "merek": (330, 250), "panel": (250, 250), "latar": (560, 160), "baris0": (560, 44), "baris1": (560, 44), "baris2": (560, 44),
    "tutup_ambil": (420, 150), "dalam": (64, 64), "logam": (64, 64), "karet": (64, 64), "tombol": (32, 20), "tombol_habis": (32, 20),
    "putih": (48, 48), "kartu_tempel": (110, 110), "layar": (120, 50), "tutup_a": (32, 32), "tutup_b": (32, 32), "kaleng": (48, 48), "stiker": (130, 90),
    **{f"minum{i}": (110, 130) for i in range(N_MINUM)},
}
BADAN = {"muka": (240, 456), "sisi": (180, 456), "polos": (48, 48)}

GERBANG = {
    "sisi": (980, 400), "atas": (78, 350), "ujung": (170, 350), "ujung_b": (170, 350), "tempel": (190, 230), "layar_atas": (150, 110), "layar_muka": (150, 150),
    "hitam": (64, 64), "logam": (64, 64), "putih": (64, 64), "karet": (64, 64), "celah": (120, 60), "pintu": (230, 300), "merah": (48, 48), "hijau": (48, 48),
}
