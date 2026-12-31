"""Isi toko buku: buku satu per satu, rak majalah, dan rak belakang."""
from mathutils import Matrix

from toko_denah import N_BUKU, N_KARTU, N_LABEL, N_MAJALAH, N_RAK
from toko_rakit import geser

TIPIS = 0.3  # garis tepi buku yang rapat, supaya tumpukan tidak jadi hitam


def buku(r, m, i, tebal=0.03, lebar=0.15, tinggi=0.21, garis=TIPIS):
    """Buku berdiri: punggung di y=0 menghadap -Y, sampul di sisi x, halaman masuk sedikit dari sampul."""
    c, e = 0.004, 0.007
    i %= N_BUKU
    s, p, x = f"=sampul{i}", f"=punggung{i}", tebal / 2
    a = [(-x, 0.004), (-x + 0.004, 0), (x - 0.004, 0), (x, 0.004), (x, lebar), (x - c, lebar), (x - c, 0.006), (-x + c, 0.006), (-x + c, lebar), (-x, lebar)]
    n = len(a)
    t = [(q[0], q[1], z) for z in (0, tinggi) for q in a]
    muka = [list(range(n)), list(range(n, 2 * n))] + [[k, (k + 1) % n, n + (k + 1) % n, n + k] for k in range(n)]
    polos = {"+x": s, "-x": s, "-y": p, "*": f"=sampul{i}"}
    r.tambah(t, muka, polos, m, garis)
    r.kotak(-x + c, x - c, 0.005, lebar - e, e, tinggi - e, "kertas", m=m, garis=0)


def rebah(r, x, y, z, i, tebal, lebar, tinggi, putar=0):
    """Buku rebah: sampul ke atas, punggung ke pembeli."""
    buku(r, geser(x, y, z + tebal / 2, rz=putar) @ geser(tinggi / 2, -lebar / 2, 0, ry=-90), i, tebal, lebar, tinggi)


def muka_atas(r, x, y, z, i, tebal, lebar, tinggi, putar=0):
    """Buku rebah dengan judul terbaca dari depan: punggung di kiri."""
    buku(r, geser(x, y, z + tebal / 2, rz=putar) @ geser(-lebar / 2) @ _baring(tinggi), i, tebal, lebar, tinggi)


def _baring(tinggi):
    """x buku (tebal) jadi ke atas, y (lebar) jadi ke kanan, z (tinggi) jadi ke belakang."""
    return geser(0, -tinggi / 2, 0) @ Matrix(((0, 1, 0, 0), (0, 0, 1, 0), (1, 0, 0, 0), (0, 0, 0, 1)))


def deret(r, x0, x1, y, z, tinggi_maks, garis=TIPIS, awal=0):
    """Buku berdiri berjajar, sesekali miring."""
    x, k = x0, awal
    while True:
        t, h = r.acak.choice((0.02, 0.026, 0.032, 0.04, 0.05)), tinggi_maks * r.acak.choice((0.78, 0.86, 0.92, 1))
        miring = r.acak.random() < 0.1
        langkah = t + (h * 0.2 if miring else 0.0015)
        if x + langkah > x1:
            return
        m = geser(x + t / 2, y + r.acak.uniform(0, 0.018), z) if not miring else geser(x + t / 2, y, z + 0.004, ry=11)
        buku(r, m, k, t, 0.14, h, garis)
        x, k = x + langkah, k + r.acak.choice((1, 5, 7))


def kartu(r, x, y, z, k, tinggi=0.12, lebar=0.16):
    """Kartu harga di atas tangkai kawat."""
    r.kotak(x - 0.004, x + 0.004, y, y + 0.006, z, z + tinggi, "logam", garis=0.3)
    r.kotak(-lebar / 2, lebar / 2, -0.004, 0.004, 0, lebar * 0.71, {"-y": f"=kartu{k % N_KARTU}", "*": "kertas"}, m=geser(x, y - 0.004, z + tinggi, rx=-8), garis=0.7)


def isi_meja(r, rentang, ceruk):
    """Tumpukan buku rebah di depan, buku berdiri di undakan belakang, dan deret murah di ceruk."""
    a, b = rentang
    kolom, z = 10, 0.865
    for baris, y in enumerate((-0.465, -0.215)):
        for k in range(kolom):
            x, i = a + 0.13 + k * (b - a - 0.26) / (kolom - 1), k * 7 + baris * 11
            if baris == 0 and k in (3, 7):
                i += 5
            naik, taruh = z, rebah if r.acak.random() < 0.5 else muka_atas
            for n in range(r.acak.randint(1, 4) + baris * 2):
                t = r.acak.choice((0.022, 0.03, 0.038))
                taruh(r, x + r.acak.uniform(-0.006, 0.006), y + r.acak.uniform(-0.006, 0.006), naik, i, t, 0.165, 0.215, r.acak.uniform(-4, 4) + (9 if r.acak.random() < 0.12 else 0))
                naik += t + 0.0008
    r.kotak(a + 0.03, b - 0.03, -0.03, 0.29, z, z + 0.2, "kayu_tua", 0.008)
    deret(r, a + 0.06, b - 0.55, 0.0, z + 0.2, 0.26)
    r.kotak(b - 0.53, b - 0.515, 0.0, 0.15, z + 0.2, z + 0.4, "logam", garis=0.5)
    for n in range(6):
        rebah(r, b - 0.36, 0.1, z + 0.2 + n * 0.036, n * 5 + 3, 0.035, 0.17, 0.23, r.acak.uniform(-7, 7))
    for n, x in enumerate((-1.72, -0.98, -0.2)):
        kartu(r, x, -0.345, z, (0, 2, 1)[n], 0.2)
    for z_ceruk, n in ((0.13, 0), (0.455, 9)):
        deret(r, ceruk[0] + 0.01, ceruk[1] - 0.01, -0.47, z_ceruk, 0.24, awal=n)


def rak_majalah(r, x0, x1):
    """Rak miring empat tingkat, majalah menghadap pembeli."""
    sisi = [(-0.52, 0.0), (0.2, 0.0), (0.2, 1.5), (0.12, 1.5), (-0.52, 0.42)]
    for x in (x0, x1 - 0.035):
        r.ekstrusi(sisi, x, x + 0.035, "kayu")
    r.kotak(x0 + 0.035, x1 - 0.035, -0.46, -0.43, 0.02, 0.36, "kayu_tua")
    r.pigura(x0 + 0.05, x1 - 0.05, 0.05, 0.33, [(0, -0.45), (0, -0.485), (0.03, -0.485), (0.04, -0.45)], "kayu", garis=0.6)
    r.ekstrusi([(-0.49, 0.36), (0.18, 1.48), (0.2, 1.46), (0.2, 0.36)], x0 + 0.035, x1 - 0.035, "kayu_tua")
    for tingkat in range(4):
        y, z = -0.47 + tingkat * 0.163, 0.4 + tingkat * 0.272
        r.kotak(x0 + 0.035, x1 - 0.035, y - 0.045, y + 0.05, z - 0.022, z, "kayu", garis=0.7)
        r.kotak(x0 + 0.035, x1 - 0.035, y - 0.057, y - 0.043, z - 0.03, z + 0.05, "kayu", 0.004, garis=0.8)
        for k in range(4):
            i, x = (tingkat * 3 + k * 7) % N_MAJALAH, x0 + 0.165 + k * (x1 - x0 - 0.33) / 3
            for n in range(r.acak.randint(1, 3)):
                m = geser(x + n * 0.008, y - 0.01 - n * 0.013, z + 0.002, rx=-31, ry=r.acak.uniform(-2, 2))
                r.kotak(-0.105, 0.105, -0.005, 0.005, 0, 0.275, {"-y": f"=majalah{i}", "*": "kertas"}, m=m, garis=0.45)
    r.kotak(x0 + 0.1, x1 - 0.1, 0.1, 0.14, 1.5, 1.7, {"-y": "=kepala_rak", "*": "biru"}, 0.006)


def isi_belakang(r):
    """Rak dinding: papan dan beberapa buku menonjol asli, deretan di belakangnya gambar."""
    lantai = [0.1 + i * 0.36 for i in range(7)]
    for x in (-2.2, -1.1, 0.0, 1.1, 2.2):
        r.kotak(x - 0.02, x + 0.02, 1.3, 1.64, 0.05, 2.29, "kayu_tua", 0.004)
    for z in lantai:
        r.kotak(-2.2, 2.2, 1.31, 1.64, z - 0.03, z, "kayu_tua", 0.004)
    for b, z in enumerate(lantai[:-1]):
        for k in range(4):
            x = -2.18 + k * 1.1
            r.kotak(x, x + 1.06, 1.44, 1.46, z, z + 0.33, {"-y": f"=rak{(b * 5 + k * 2 + b // 2) % N_RAK}", "*": "hitam"}, garis=0)
            if b < 2:
                continue
            for _ in range(3):
                h = r.acak.uniform(0.2, 0.25)
                buku(r, geser(x + r.acak.uniform(0.05, 1.0), 1.345 + r.acak.uniform(0, 0.03), z), r.acak.randrange(N_BUKU), r.acak.uniform(0.03, 0.05), 0.09, h)
        if b in (2, 4):
            for k in range(4):
                r.kotak(-1.78 + k * 1.1, -1.52 + k * 1.1, 1.296, 1.31, z - 0.055, z + 0.012, {"-y": f"=label{(b + k) % N_LABEL}", "*": "kertas"}, garis=0.4)
    for x, w, h in ((-1.85, 0.5, 0.2), (-1.2, 0.42, 0.26), (-0.35, 0.6, 0.18), (0.45, 0.46, 0.25), (1.05, 0.5, 0.17), (1.7, 0.4, 0.24)):
        r.kotak(x - w / 2, x + w / 2, 1.36, 1.62, 2.262, 2.262 + h, "kayu", 0.008, garis=0.7)
        r.kotak(x - w / 2 - 0.006, x + w / 2 + 0.006, 1.352, 1.63, 2.262 + h * 0.62, 2.262 + h * 0.8, "kayu_tua", garis=0.4)
    for s in (-1, 1):
        sisi_dalam(r, s, lantai)
    bangku_buku(r)


def sisi_dalam(r, s, lantai):
    """Rak pendek di kedua dinding samping, menghadap ke tengah toko."""
    arah = "+x" if s < 0 else "-x"
    for y in (0.3, 1.26):
        r.kotak(*sorted((s * 2.22, s * 1.98)), y, y + 0.035, 0.05, 2.29, "kayu_tua", 0.004)
    for b, z in enumerate(lantai):
        r.kotak(*sorted((s * 2.22, s * 1.985)), 0.335, 1.26, z - 0.03, z, "kayu_tua", 0.004)
        if b < 6:
            r.kotak(*sorted((s * 2.22, s * 2.08)), 0.335, 1.26, z, z + 0.33, {arah: f"=rak{(b * 3 + (s > 0)) % N_RAK}", "*": "hitam"}, garis=0)


def bangku_buku(r):
    """Bangku kecil berisi tumpukan buku di celah masuk."""
    x, y = 0.66, 0.72
    r.kotak(x - 0.19, x + 0.19, y - 0.15, y + 0.15, 0.4, 0.435, "kayu", 0.008)
    for a in (-1, 1):
        for b in (-1, 1):
            r.kotak(x + a * 0.15 - 0.018, x + a * 0.15 + 0.018, y + b * 0.11 - 0.018, y + b * 0.11 + 0.018, 0.05, 0.4, "kayu")
    z = 0.435
    for n in range(8):
        t = r.acak.choice((0.03, 0.04, 0.05))
        rebah(r, x, y, z, n * 7 + 2, t, 0.18, 0.25, r.acak.uniform(-12, 12))
        z += t + 0.0008
