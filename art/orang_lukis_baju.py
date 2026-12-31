"""Lukisan pakaian orang lewat. Kontras garis sengaja lebih rendah daripada tokoh utama supaya mereka tetap jadi latar."""
import numpy as np

from tokoh_baju import BADAN, LIPAT_KAKI, LIPAT_LENGAN
from tokoh_bentuk import Lipat, halus
from tokoh_kuas import garis_nol, tepi, warna
from tokoh_lukis_baju import _lokal

LEKUK = 0.60  # kepekatan garis jahitan
UJUNG = [Lipat((a, 0.60), (a + m, 0.70), (a + m * 2.2, 0.80), 0.022) for a, m in ((-0.40, 0.012), (-0.27, -0.010), (-0.13, 0.014), (0.13, -0.012), (0.27, 0.012), (0.40, -0.012))]


def _dasar(k, h):
    k.d[:] = warna(h)
    return k.d[0, 0].copy()


def _belahan(k, r, buka, isi):
    """Isi leher V di bawah kelepak, selalu teduh di tepinya. Hasilnya topeng V."""
    x, z = k.P[..., 0], k.P[..., 2]
    depan = tepi(-k.P[..., 1])
    f = np.minimum((z - buka) * 0.24, 0.045) - np.abs(x)
    v = tepi(f) * depan
    k.isi(v, warna(isi))
    k.isi(v * tepi(0.013 - f), warna(isi) * np.array([0.74, 0.70, 0.76]))
    k.tetap(tepi(z - 1.385))
    return v, depan


def _penutup(k, x, z, buka, depan, kancing, bawah):
    """Garis tumpang tindih di depan dan deret kancing."""
    k.garis(x + 0.030, 2.0, pakai=depan * tepi(buka + 0.02 - z), k=LEKUK - 0.1)
    for h in kancing:
        for s in bawah:
            d = 0.0085 - np.hypot(x - s, z - h)
            k.isi(tepi(d) * depan, k.d[0, 0] * 0.42)
            k.isi(tepi(0.0035 - np.hypot(x - s + 0.002, z - h - 0.002)) * depan, k.d[0, 0] * 0.75)


def mantel(k, r):
    _dasar(k, r.jaket)
    a, x, z = (0.5 - k.U) * 0.98, k.P[..., 0], k.P[..., 2]
    k.lipat(BADAN[:12] + UJUNG, a, z, k=0.87, pakai=tepi(z - 0.58) * 0.9)
    v, depan = _belahan(k, r, k.b.bahan["buka"], r.krem)
    _penutup(k, x, z, k.b.bahan["buka"], depan, (1.085, 0.985, 0.885), (-0.012,))
    k.garis(a, 1.8, pakai=1 - depan, k=LEKUK)  # jahitan punggung dan belahan bawah
    k.isi(garis_nol(x - 0.004, 4) * (1 - depan) * tepi(0.80 - z), warna(r.jaket) * 0.42)
    for s in (1, -1):
        k.garis(a - s * 0.245, 1.6, pakai=tepi(1.27 - z), k=LEKUK)
    k.garis(z - 0.585, 1.5, k=0.70)
    k.tetap(tepi(0.030 - k.V))


def trench(k, r):
    _dasar(k, r.jaket)
    a, x, z = (0.5 - k.U) * 0.88, k.P[..., 0], k.P[..., 2]
    kerut = [Lipat((c, 1.02), (c + 0.006, 0.94), (c + m, 0.86), 0.016) for c, m in ((-0.36, -0.02), (-0.25, 0.015), (-0.14, -0.012), (-0.05, 0.012), (0.08, -0.012), (0.19, 0.014), (0.30, -0.015), (0.40, 0.01))]
    atas = [Lipat((c, 1.085), (c + 0.004, 1.12), (c + m, 1.17), 0.014) for c, m in ((-0.30, 0.012), (-0.18, -0.010), (-0.08, 0.008), (0.07, -0.010), (0.19, 0.012), (0.31, -0.008))]
    k.lipat(kerut + atas, a, z, k=0.87)
    v, depan = _belahan(k, r, k.b.bahan["buka"], r.dalam)
    _penutup(k, x, z, k.b.bahan["buka"], depan, (1.115, 0.985, 0.90), (-0.052, 0.040))
    # Lembar penahan hujan di punggung, tepinya melengkung.
    punggung = z - 1.205 - 0.35 * a**2
    k.garis(punggung, 2.0, pakai=1 - depan, k=LEKUK - 0.1)
    k.teduh(tepi(-punggung) * tepi(punggung + 0.008) * (1 - depan), 0.80)
    k.garis(a, 1.6, pakai=(1 - depan) * tepi(1.04 - z), k=LEKUK)
    k.garis(z - 0.768, 1.4, k=0.70)
    k.tetap(tepi(0.035 - k.V))


def lengan(k, r):
    """Manset mantel berkancing, atau rib kaus panjang untuk rompi."""
    kaus = r.rompi
    dasar = _dasar(k, r.dalam if kaus else r.jaket)
    a, z = np.where(k.U > 0.5, k.U - 1, k.U) * 0.32, k.P[..., 2]
    k.lipat(LIPAT_LENGAN[1], a, z, k=0.87, pakai=tepi(k.V - 0.22) * tepi(0.88 - k.V) * 0.9)
    k.garis(np.abs(a) - 0.155, 1.5, pakai=tepi(k.V - 0.2), k=LEKUK)
    if kaus:
        k.isi(tepi(k.V - 0.915), dasar * 0.88)
        k.garis(np.sin(k.U * 16 * 2 * np.pi), 1.1, pakai=tepi(k.V - 0.925), k=0.72)
        k.garis(k.V - 0.915, 1.6, k=LEKUK)
    else:
        k.garis(k.V - 0.90, 1.6, k=LEKUK)
        for h in (0.918, 0.938):
            k.isi(tepi(0.006 - np.hypot(a + 0.10, (k.V - h) * 0.5)), dasar * 0.45)
    k.tetap(tepi(k.V - 0.972))


def celana(k, r):
    _dasar(k, r.celana)
    a, z = np.where(k.U > 0.5, k.U - 1, k.U) * 0.36, k.P[..., 2]
    k.lipat(LIPAT_KAKI[1], a, z, k=0.87, pakai=tepi(k.V - 0.07) * 0.9)
    k.garis(np.abs(a) - 0.178, 1.6, pakai=tepi(k.V - 0.05), k=LEKUK)
    k.garis(a - 0.09, 1.3, pakai=tepi(k.V - 0.06) * tepi(0.80 - z), k=0.72)  # garis setrika
    k.garis(z - 0.066, 1.3, k=0.70)
    k.tetap(tepi(0.045 - k.V))
    k.tetap(tepi(0.032 - np.abs(a) - 0.25 * np.abs(z - 0.80)) * tepi(z - 0.70))


def stoking(k, r):
    dasar = _dasar(k, r.kaus_kaki)
    k.isi(tepi(k.P[..., 2] - 0.62), dasar * 0.9)


def rok(k, r):
    """Lipit rok: bidang gelap di tiap lembah, garis di sisi kirinya."""
    dasar = _dasar(k, r.celana)
    fase = (k.U * 12 - 0.5) % 1  # lembah di 0.25 = sin terendah
    z = k.P[..., 2]
    pakai = tepi(0.85 - z)
    k.isi(tepi(fase - 0.10) * tepi(0.36 - fase) * pakai, dasar * 0.82)
    k.garis(fase - 0.36, 1.8, pakai=pakai, k=0.50)
    k.garis(z - 0.512, 1.3, k=0.70)
    k.tetap(tepi(0.05 - k.V))


def kerah(k, r):
    _dasar(k, r.jaket)
    k.isi(tepi(0.34 - k.V), warna(r.jaket_gelap) * 0.7)
    k.tetap(tepi(0.30 - k.V))
    k.garis(k.V - 0.74, 1.3, k=0.70)


def kemeja(k, r):
    dasar = _dasar(k, r.krem)
    k.tetap(tepi(0.24 - k.V))
    k.garis(k.V - 0.70, 1.2, k=0.72)
    k.isi(tepi(0.24 - k.V), dasar * 0.75)


def lapel(k, r):
    _dasar(k, r.jaket)
    # Takik antara kerah dan kelepak.
    k.garis(k.V - 0.765 - 0.06 * k.U, 2.0, k=0.42)
    k.garis(k.U - 0.86, 1.2, pakai=tepi(0.70 - k.V) * tepi(k.V - 0.08), k=0.70)


def dasi(k, r):
    dasar = _dasar(k, r.dalam)
    if k.b.nama == "dasi":
        k.isi(tepi(np.sin((k.V * 0.24 + k.U * 0.022) / 0.030 * 2 * np.pi) - 0.55), dasar * 0.78)
        k.tetap(tepi(k.V - 0.93))


def tutup_saku(k, r):
    _dasar(k, r.jaket_gelap)
    k.garis(k.V - 0.80, 1.4, k=LEKUK)


def ikat(k, r):
    dasar = _dasar(k, r.jaket_gelap)
    x = np.where(k.U > 0.5, k.U - 1, k.U) * 0.88
    gesper = np.minimum(0.022 - np.abs(x - 0.01), 0.42 - np.abs(k.V - 0.5))
    k.isi(tepi(gesper), dasar * 0.45)
    k.isi(tepi(np.minimum(0.013 - np.abs(x - 0.01), 0.22 - np.abs(k.V - 0.5))), dasar)
    k.garis(k.V - 0.22, 1.1, k=0.72)
    k.garis(k.V - 0.78, 1.1, k=0.72)


def rompi(k, r):
    """Jahitan sekat mendatar, ritsleting, dan saku. Setengah bawah tiap sekat sedikit teduh."""
    from orang_baju import ROMPI, SEKAT, Badan
    dasar = _dasar(k, r.jaket)
    b = Badan(ROMPI)
    x = k.P[..., 0]
    depan = tepi(-k.P[..., 1])
    for i in range(SEKAT + 1):
        d = k.V - b.T[2 + i * 3]
        k.isi(tepi(d) * tepi(0.018 + 0.006 * np.sin(k.U * 40 + i * 2.1) - d) * (i < SEKAT), dasar * np.array([0.80, 0.78, 0.82]))
        k.garis(d, 2.0, k=0.45)
        # Kerut pendek tegak lurus jahitan, letak dan panjangnya tidak rata.
        u = k.U * 26 + 0.5 * (i % 2)
        j = np.floor(u)
        jarak = np.abs(u - j - 0.5 - 0.23 * np.sin(j * 5.1 + i)) * k.w / 26
        k.isi(np.clip(1.8 - jarak, 0, 1) * tepi(d) * (d < 0.010 + 0.007 * np.abs(np.sin(j * 3.7 + i * 1.3))), dasar * 0.62)
    k.isi(tepi(0.012 - np.abs(x)) * depan, warna(r.jaket_gelap))
    k.isi(garis_nol(x, 5) * depan * ((k.V * 60) % 1 < 0.6), warna(r.logam) * 0.8)
    for s in (1, -1):
        k.garis(x * s - 0.012, 1.4, pakai=depan, k=LEKUK)
        k.garis(np.minimum(0.0025 - np.abs(x * s - 0.112 - (k.P[..., 2] - 1.02) * 0.25), 0.055 - np.abs(k.P[..., 2] - 1.02)), 3.0, pakai=depan, k=0.42)
    k.tetap(tepi(b.T[2] - k.V))


def kerah_rompi(k, r):
    _dasar(k, r.jaket)
    k.isi(tepi(0.34 - k.V), warna(r.jaket_gelap) * 0.8)
    k.tetap(tepi(0.30 - k.V))
    k.garis(k.V - 0.60, 1.8, k=0.5)


def kerah_kaus(k, r):
    dasar = _dasar(k, r.dalam)
    k.isi(tepi(0.24 - k.V), dasar * 0.75)
    k.tetap(tepi(0.24 - k.V))


def kaus(k, r):
    _dasar(k, r.dalam)
    k.tetap(tepi(0.3 - k.V))
    k.tetap(tepi(k.V - 0.62))


def pantofel(k, r):
    dasar = _dasar(k, r.sepatu)
    x, y, _ = _lokal(k)
    k.garis(-0.120 - y - 2.0 * x**2, 1.5, k=LEKUK)
    k.garis(np.minimum(0.016 - np.abs(x), -0.060 - y), 1.4, k=LEKUK)
    k.g = tepi(1 - ((x - 0.012) / 0.013) ** 2 - ((y + 0.150) / 0.012) ** 2) * 0.35
    k.tetap(tepi(k.V - 0.93))
    k.isi(tepi(k.V - 0.93), dasar * 0.5)


def balet(k, r):
    """Sepatu ceper: punggung kaki terbuka menampakkan stoking."""
    _dasar(k, r.sepatu)
    x, y, _ = _lokal(k)
    buka = np.minimum(1 - ((y + 0.060) / 0.078) ** 2 - (x / 0.030) ** 2, k.V - 0.35)
    k.isi(np.maximum(tepi(buka), tepi(k.V - 0.80)), warna(r.kaus_kaki))
    k.garis(buka, 1.6, pakai=tepi(0.80 - k.V), k=0.5)


def kets(k, r):
    dasar = _dasar(k, r.sepatu)
    x, y, z = _lokal(k)
    k.isi(tepi(-0.132 - y - 2.2 * x**2), dasar * 1.18)
    k.garis(-0.132 - y - 2.2 * x**2, 1.5, k=LEKUK)
    k.garis(np.abs(x) - 0.017, 1.4, pakai=tepi(y + 0.135) * tepi(-0.055 - y), k=LEKUK)
    for i in range(4):
        k.isi(tepi(0.0032 - np.abs(y + 0.122 - i * 0.017)) * tepi(0.020 - np.abs(x)) * tepi(z - 0.05), warna(r.krem) * 1.1)
    k.garis(y - 0.045, 1.4, k=LEKUK)
    k.isi(tepi(k.V - 0.88), dasar * 0.7)


def alas(k, r):
    _dasar(k, r.sol)
    k.tetap(tepi(0.25 - k.V))


def _muka_tas(k, r):
    k.d[:] = warna(r.tas)
    x, z = k.P[..., 0], k.P[..., 2]
    e = np.maximum(np.abs((k.U - 0.5) * 2), np.abs((k.V - 0.5) * 2))
    k.isi(tepi(e - 0.90), warna(r.tas_gelap))
    return x, z, e


def koper(k, r):
    """Tas kerja: penutup besar, dua sabuk kecil bergesper."""
    x, z, e = _muka_tas(k, r)
    tutup = z + 0.018 + 0.10 * np.abs(x) ** 1.5
    k.garis(tutup, 2.0, pakai=tepi(0.90 - e), k=0.42)
    k.teduh(tepi(-tutup) * tepi(tutup + 0.010) * tepi(0.90 - e), 0.78)
    for s in (1, -1):
        pita = np.minimum(0.011 - np.abs(x - s * 0.095), np.minimum(z + 0.050, 0.10 - z))
        k.isi(tepi(pita), warna(r.tas_gelap))
        k.garis(pita, 1.2, k=LEKUK)
        k.isi(tepi(np.minimum(0.013 - np.abs(x - s * 0.095), 0.009 - np.abs(z + 0.032))), warna(r.logam) * 0.8)


def tote(k, r):
    """Tas kain berpanel bawah gelap."""
    x, z, e = _muka_tas(k, r)
    k.isi(tepi(-0.075 - z), warna(r.tas_gelap))
    k.garis(z + 0.075, 1.8, k=0.5)
    k.garis(z - 0.118, 1.4, k=LEKUK)
    k.lipat([Lipat((-0.10, 0.10), (-0.06, 0.03), (-0.07, -0.05), 0.02), Lipat((0.09, 0.09), (0.05, 0.04), (0.065, -0.03), 0.02)], x, z, k=0.87)
    for s in (0.066, -0.066):
        k.isi(tepi(np.minimum(0.010 - np.abs(x - s), z - 0.085)), warna(r.tas_gelap))


def selempang(k, r):
    """Tas selempang kecil: saku berritsleting miring dan lis pemantul."""
    x, z, e = _muka_tas(k, r)
    k.isi(garis_nol(z - 0.035 - 0.25 * x, 7) * tepi(0.082 - np.abs(x)), warna(r.tas_gelap) * 0.55)
    k.garis(z + 0.055, 1.6, pakai=tepi(0.9 - e), k=0.5)
    k.isi(tepi(0.005 - np.abs(z + 0.072)) * tepi(0.88 - e), warna(r.krem) * 0.92)
    k.isi(tepi(np.minimum(0.006 - np.abs(x - 0.075), 0.016 - np.abs(z - 0.040))), warna(r.krem) * 0.85)


def tali_tas(k, r):
    k.d[:] = warna(r.tas_gelap)


def topi(k, r):
    dasar = _dasar(k, r.topi)
    for i in range(6):
        k.garis((k.U * 6 + 0.5 - i) - 0.5, 1.5, k=LEKUK)
    k.garis(k.V - 0.13, 1.3, k=0.70)
    k.isi(tepi(k.V - 0.955), dasar * 0.7)
    # Label polos kecil di depan.
    k.isi(tepi(np.minimum(0.035 - np.abs(k.U - 0.5), 0.12 - np.abs(k.V - 0.34))), warna(r.krem) * 0.85)


def lidah_topi(k, r):
    _dasar(k, r.topi)
    k.d *= 0.92
    for v in (0.35, 0.55, 0.75):
        k.garis(k.V - v, 1.1, pakai=tepi(0.5 - k.U), k=0.72)
    k.tetap(tepi(k.U - 0.52) * tepi(0.98 - k.U))


PELUKIS = {f.__name__: f for f in (mantel, trench, lengan, celana, stoking, rok, kerah, kemeja, lapel, dasi, tutup_saku, ikat, rompi, kerah_rompi, kerah_kaus, kaus, pantofel, balet, kets, alas, koper, tote, selempang, tali_tas, topi, lidah_topi)}
