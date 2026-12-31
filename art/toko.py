"""SM_TokoBuku: satu petak muka toko buku つきかげ書店, 4,6 x 2,3 x 3,6 m.
blender -b --factory-startup -P art/toko.py (membangun gambar, lalu model)"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from alat import bersih, ekspor
from toko_denah import TOKO, susun
from toko_isi import isi_belakang, isi_meja, rak_majalah
from toko_rakit import Rakit, geser, lukis

MEJA = (-2.0, 0.34)  # rentang x meja depan


def cangkang(r):
    """Lantai, dinding, langit-langit, dan atap."""
    for s in (-1, 1):
        r.kotak(*sorted((s * 2.29, s * 2.22)), 0.14, 1.7, 0, 2.7, "dinding")
    r.kotak(-2.22, 2.22, 1.64, 1.7, 0, 2.7, "dinding")
    r.kotak(-2.22, 2.22, 0.1, 1.64, 0, 0.05, "lantai")
    r.kotak(-2.29, 2.29, 0.12, 1.7, 2.7, 3.2, {"-z": "kayu_tua", "*": "dinding"})
    r.kotak(-2.3, 2.3, -0.06, 0.14, 0, 0.07, "umpak", 0.012)
    for x in (-1.4, 0, 1.4):
        r.kotak(x - 0.04, x + 0.04, 0.16, 1.64, 2.6, 2.7, "kayu_tua")


def tiang(r, x):
    """Tiang muka toko: umpak batu, badan berpanel, kepala bertingkat."""
    r.kotak(x - 0.12, x + 0.12, -0.1, 0.2, 0, 0.2, "umpak", 0.018)
    r.kotak(x - 0.1, x + 0.1, -0.06, 0.16, 0.2, 2.62, "biru", 0.012)
    for z0, z1 in ((0.32, 0.98), (1.08, 2.2)):
        r.pigura(x - 0.075, x + 0.075, z0, z1, [(0, -0.05), (0.004, -0.076), (0.016, -0.076), (0.024, -0.05)], "biru", garis=0)
    for i, z in enumerate((2.34, 2.4, 2.48)):
        r.kotak(x - 0.102 - i * 0.008, x + 0.102 + i * 0.008, -0.075 - i * 0.018, 0.16, z, z + (0.035, 0.06, 0.14)[i], "biru", 0.008)


def papan_nama(r):
    """Balok, papan berbingkai tebal, tajuk bergerigi, dan huruf timbul."""
    r.kotak(-2.3, 2.3, -0.08, 0.14, 2.62, 2.76, "biru", 0.012, garis=0)
    r.kotak(-2.24, 2.24, -0.02, 0.12, 2.76, 3.46, {"-y": "=papan", "*": "biru"})
    r.pigura(-2.3, 2.3, 2.75, 3.47, [(0, 0.12), (0, -0.1), (0.018, -0.13), (0.05, -0.13), (0.058, -0.095), (0.085, -0.08), (0.09, -0.01)], "biru", garis=[1, 1, 1, 0, 0, 0, 0])
    r.kotak(-2.3, 2.3, -0.12, 0.14, 3.465, 3.5, "kuningan", 0.006, garis=0)
    for i in range(24):
        x = -2.2 + i * 4.4 / 23
        r.kotak(x - 0.035, x + 0.035, -0.17, 0.0, 3.5, 3.54, "biru", garis=0)
    r.kotak(-2.3, 2.3, -0.2, 0.14, 3.54, 3.6, "biru", 0.014)
    r.tulisan("つきかげ書店", "UDDigiKyokashoN-B.ttc", 0.44, 0.05, {"-y": "huruf", "*": "hitam"}, geser(-0.24, -0.045, 2.965))
    r.putar([(0.215, 0), (0.215, 0.03), (0.2, 0.045), (0.19, 0.045), (0.186, 0.03)], 28, "kuningan", geser(-1.86, -0.02, 3.11, rx=90))
    r.putar([(0.187, 0.0), (0.187, 0.034)], 28, "biru", geser(-1.86, -0.02, 3.11, rx=90), 0)
    r.kotak(-2.0, -1.72, -0.0565, -0.03, 2.97, 3.25, {"-y": "=bulan", "*": "biru"}, garis=0)


def lajur_kain(r, i, x0, x1):
    """Satu lajur tenda: melengkung di antara dua jahitan, dengan rumbai bulat di depan."""
    kulit, kolom, titik = {"*": f"=kain_{'ab'[i % 2]}"}, 5, []
    for tebal in (0, -0.014):
        for y, z in ((-0.08, 2.68), (-0.33, 2.5), (-0.57, 2.36)):
            for k in range(kolom):
                t = k / (kolom - 1)
                titik.append((x0 + (x1 - x0) * t, y, z + tebal + 0.028 * (1 - (2 * t - 1) ** 2)))
    kisi = [(b * kolom + k, b * kolom + k + 1, (b + 1) * kolom + k + 1, (b + 1) * kolom + k) for b in range(2) for k in range(kolom - 1)]
    tepi = [0, 1, 2, 3, 4, 9, 14, 13, 12, 11, 10, 5]
    n = 3 * kolom
    muka = kisi + [tuple(q + n for q in f) for f in kisi] + [(a, b, b + n, a + n) for a, b in zip(tepi, tepi[1:] + tepi[:1])]
    r.tambah(titik, muka, kulit, garis=0)
    lebar = x1 - x0
    bawah = [(x0 + lebar * t, 2.27 - 0.055 * (1 - (2 * t - 1) ** 2) ** 0.5) for t in (0, 0.12, 0.3, 0.5, 0.7, 0.88, 1)]
    atas = [(x1 - lebar * t, 2.353 + 0.028 * (1 - (2 * t - 1) ** 2)) for t in (0, 0.25, 0.5, 0.75, 1)]
    r.lapis_datar(bawah + atas, -0.566, -0.554, kulit, garis=0)


def tenda(r):
    n = 18
    for i in range(n):
        lajur_kain(r, i, -2.18 + i * 4.36 / n, -2.18 + (i + 1) * 4.36 / n)
    r.pipa((-2.2, -0.55, 2.335), (2.2, -0.55, 2.335), 0.014, "logam")
    for x in (-2.13, -0.71, 0.71, 2.13):
        r.pipa((x, -0.07, 2.28), (x, -0.55, 2.33), 0.013, "logam", 6)
        if abs(x) > 2:  # penyangga bawah hanya di depan tiang
            r.pipa((x, -0.07, 1.98), (x, -0.36, 2.31), 0.011, "logam", 6)
            r.kotak(x - 0.03, x + 0.03, -0.1, -0.03, 1.92, 2.36, "logam", 0.006)


def meja(r):
    """Meja kayu depan: tiga panel timbul dan satu ceruk buku murah."""
    a, b = MEJA
    r.kotak(a + 0.04, b - 0.04, -0.46, 0.24, 0, 0.1, "kayu_tua")
    r.kotak(a, b, -0.6, 0.32, 0.8, 0.865, "kayu", 0.014)
    r.kotak(a + 0.02, b - 0.02, -0.565, 0.28, 0.765, 0.8, "kayu_tua", 0.006)
    kiri, lebar = a + 0.03, (b - a - 0.06) / 4
    r.kotak(kiri, kiri + 3 * lebar, -0.5, 0.26, 0.1, 0.77, "kayu")
    for i in range(3):
        x = kiri + i * lebar
        r.pigura(x + 0.02, x + lebar - 0.02, 0.13, 0.74, [(0, -0.49), (0, -0.53), (0.055, -0.53), (0.072, -0.505), (0.078, -0.49)], "kayu", garis=0)
        r.lapis([(x + 0.115, x + lebar - 0.115, 0.225, 0.645, -0.495), (x + 0.115, x + lebar - 0.115, 0.225, 0.645, -0.503), (x + 0.15, x + lebar - 0.15, 0.26, 0.61, -0.528)], "kayu", garis=0)
    x = kiri + 3 * lebar
    r.kotak(x, x + 0.03, -0.53, 0.26, 0.1, 0.77, "kayu", 0.006)
    r.kotak(b - 0.06, b - 0.03, -0.53, 0.26, 0.1, 0.77, "kayu", 0.006)
    r.kotak(x + 0.03, b - 0.06, -0.12, -0.09, 0.1, 0.77, "kayu_tua")
    for z in (0.1, 0.425):
        r.kotak(x + 0.03, b - 0.06, -0.525, -0.12, z, z + 0.03, "kayu", 0.006)
    r.kotak(x + 0.12, b - 0.15, -0.545, -0.53, 0.395, 0.46, {"-y": "=label0", "*": "kertas"}, garis=0)
    return x + 0.03, b - 0.06


def lampu(r, x, y):
    r.pipa((x, y, 2.14), (x, y, 2.7), 0.007, "hitam", 6)
    m = geser(x, y, 1.86)
    r.putar([(0.02, 0.3), (0.035, 0.27), (0.045, 0.2), (0.17, 0.05), (0.18, 0.02), (0.17, 0.02), (0.04, 0.17)], 18, ["lampu"] * 5 + ["bohlam"], m)
    r.putar([(0.0, 0.0), (0.04, 0.012), (0.055, 0.05), (0.04, 0.1), (0.02, 0.17)], 10, "bohlam", m, 0)


def kertas_gantung(r):
    """Iklan kecil yang digantung di kawat, dan kertas di tiang."""
    r.pipa((-2.08, 0.02, 2.12), (2.08, 0.02, 2.12), 0.005, "logam", 5, 0.4)
    for i, x in enumerate((-1.55, -0.95, 0.0, 0.62, 1.75)):
        k = (1, 5, 2, 4, 0)[i]
        r.kotak(-0.125, 0.125, -0.004, 0.004, -0.2, -0.012, {"-y": f"=kartu{k}", "*": "kertas"}, m=geser(x, 0.01, 2.12, ry=r.acak.uniform(-2, 2), rx=-4), garis=0.7)
        r.kotak(x - 0.012, x + 0.012, 0.0, 0.03, 2.095, 2.13, "kuningan", garis=0.4)
    for x, petak, z, w, h in ((2.18, "poster", 1.62, 0.15, 0.21), (-2.18, "jam", 1.62, 0.13, 0.182)):
        r.kotak(x - w / 2, x + w / 2, -0.088, -0.06, z - h / 2, z + h / 2, {"-y": f"={petak}", "*": "kertas"}, garis=0)


def bangun():
    bersih()
    r = Rakit(susun(TOKO, 2048), 2048, "M_TokoBuku", bibit=11)
    cangkang(r)
    for x in (-2.18, 2.18):
        tiang(r, x)
    papan_nama(r)
    tenda(r)
    isi_meja(r, MEJA, meja(r))
    rak_majalah(r, 0.98, 2.03)
    isi_belakang(r)
    lampu(r, -1.05, 0.42)
    lampu(r, 1.3, 0.62)
    kertas_gantung(r)
    ekspor([r.jadi("SM_TokoBuku")], "SM_TokoBuku")


if __name__ == "__main__":
    lukis("lukis_toko.py")
    bangun()
