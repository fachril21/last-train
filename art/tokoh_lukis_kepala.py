"""Lukisan muka, telinga, leher, tangan, dan rambut."""
import numpy as np

from tokoh_bentuk import halus
from tokoh_kuas import LEBIH, garis_nol, gelap, tepi, warna

MATA_X, MATA_Z, MATA_S = 0.0335, 1.5770, 1.10


def _kulit(k, r):
    k.d[:] = warna(r.kulit)
    return warna(r.kulit)


def _antara(x, a, b):
    return tepi(x - a) * tepi(b - x)


def _mata(k, r, s, dep):
    """Satu mata di bidang (x, z). u mengarah ke luar muka."""
    u, z = (k.P[..., 0] * s - MATA_X) / MATA_S, (k.P[..., 2] - MATA_Z) / MATA_S
    t = np.clip((u + 0.0165) / 0.033, 0, 1)
    atas = 0.0005 + 0.0082 * np.sin(np.pi * np.clip(t * 0.84 + 0.12, 0, 1)) ** 0.60 + 0.0024 * t
    bawah = -0.0062 * np.sin(np.pi * np.clip(t * 0.9 + 0.05, 0, 1)) ** 0.8 + 0.0012 * t
    dalam = np.minimum(np.minimum(atas - z, z - bawah), np.minimum(u + 0.0165, 0.0165 - u))
    bola = tepi(dalam) * dep
    k.isi(bola, warna("#f3ece4"))
    k.isi(bola * tepi(z - atas + 0.0032), gelap(warna("#f3ece4"), 0.72))
    iris = 1 - ((u + 0.0008) / 0.0074) ** 2 - ((z - 0.0012) / 0.0096) ** 2
    w = warna(r.mata)
    k.isi(bola * tepi(iris), w)
    k.isi(bola * tepi(iris) * tepi(z - 0.0015), w * 0.45)
    k.isi(bola * garis_nol(iris, 2.4 * LEBIH) * tepi(iris + 0.15), w * 0.3)
    k.isi(bola * tepi(1 - ((u + 0.0008) / 0.0030) ** 2 - ((z - 0.0010) / 0.0042) ** 2), warna("#17121a"))
    k.isi(bola * tepi(1 - ((u + 0.0040 * s + 0.0008) / 0.0019) ** 2 - ((z - 0.0048) / 0.0021) ** 2), np.ones(3))
    # Bulu mata atas: bidang hitam menebal ke luar, ekornya runcing.
    tu = np.clip((u + 0.0175) / 0.0385, 0, 1)
    tebal = 0.0014 + 0.0028 * tu**1.2 * halus(1.0, 0.86, tu)
    ekor = atas - 0.0030 * halus(0.86, 1, tu)
    bulu = np.minimum(np.minimum(z - ekor + 0.0006, ekor + tebal - z), np.minimum(u + 0.0175, 0.0212 - u))
    tinta = warna("#1f1820")
    k.isi(tepi(bulu) * dep, tinta)
    k.isi(garis_nol(z - bawah, 1.5 * LEBIH) * _antara(u, 0.002, 0.0150) * dep, tinta)
    k.isi(garis_nol(z - atas - 0.0052 + 0.0008 * t, 1.1 * LEBIH) * _antara(u, -0.010, 0.0135) * dep, gelap(warna(r.kulit), 0.6))
    _alis(k, r, u, z, dep)


def _alis(k, r, u, z, dep):
    t = np.clip((u + 0.0185) / 0.042, 0, 1)
    tengah = 0.0225 + 0.0062 * np.sin(np.pi * np.clip(t * 0.72, 0, 1)) - 0.0040 * halus(0.62, 1, t)
    tebal = 0.0029 * halus(0, 0.10, t + 0.03) * (1 - 0.80 * halus(0.45, 1, t))
    k.isi(tepi(np.minimum(np.minimum(tebal - np.abs(z - tengah), u + 0.0185), 0.0235 - u)) * dep, warna(r.rambut) * 0.9)


def kepala(k, r):
    kulit = _kulit(k, r)
    x, y, z = k.P[..., 0], k.P[..., 1], k.P[..., 2]
    dep = tepi(-y - 0.02)
    teduh = gelap(kulit, 0.80)
    for s in (1, -1):
        _mata(k, r, s, dep)
    # Bayangan hidung: baji kecil di bawah ujung, garis tipis satu sisi.
    baji = np.minimum(1.5435 - z, (z - 1.5365) - 0.9 * np.abs(x - 0.0005))
    k.isi(tepi(baji) * dep, teduh)
    k.isi(garis_nol(x - 0.0068 + (z - 1.543) * 0.35, 1.3 * LEBIH) * _antara(z, 1.5425, 1.549) * dep, gelap(kulit, 0.5))
    # Mulut: garis atas tegas tidak simetris, bayangan bibir bawah.
    m = z - 1.5165 - 0.0012 * (x / 0.016) - 0.0006 * np.cos(x / 0.016 * np.pi)
    tebal = 1.0 + 1.5 * (np.abs(x) < 0.006) + 1.2 * halus(0.011, 0.015, x)
    k.isi(np.clip(tebal * LEBIH / 2 + 0.5 - np.abs(m) / (np.abs(np.gradient(z, axis=0)).mean() + 1e-9), 0, 1) * _antara(x, -0.0150, 0.0165) * dep, warna("#6b2f33"))
    k.isi(tepi(np.minimum(0.0062 - np.abs(x - 0.0005), np.minimum(1.5085 - z, z - 1.5068))) * dep, teduh)
    # Bawah dagu dan sekeliling garis rambut selalu teduh.
    bawah = 1.4835 + 0.45 * np.clip(y + 0.075, 0, 1) - z
    k.tetap(tepi(bawah))
    k.isi(tepi(z - 1.652 - 0.55 * np.clip(y + 0.07, -1, 0.02)), warna(r.rambut) * 0.55)
    k.g[:] = 0


def telinga(k, r):
    kulit = _kulit(k, r)
    a, t = k.U * 2 * np.pi, np.sin(np.pi * k.V)
    u, v = np.cos(a) * t, np.sin(a) * t
    luar = tepi(k.V - 0.5)
    cekung = 1 - ((u + 0.02) / 0.52) ** 2 - ((v - 0.12) / 0.62) ** 2
    k.isi(tepi(cekung) * luar, gelap(kulit, 0.80))
    k.garis(cekung, 1.4, gelap(kulit, 0.5), pakai=luar)
    k.isi(tepi(1 - ((u - 0.22) / 0.20) ** 2 - ((v + 0.02) / 0.30) ** 2) * luar, kulit)


def leher(k, r):
    kulit = _kulit(k, r)
    z, depan = k.P[..., 2], -k.P[..., 1]
    k.tetap(tepi(z - 1.452 + 0.22 * depan))


def telapak(k, r):
    kulit = _kulit(k, r)
    y, z = k.P[..., 1], k.P[..., 2]
    luar = tepi(np.cos(k.U * 2 * np.pi) - 0.2)
    for yy in (-0.017, 0.0, 0.0165):
        k.isi(garis_nol(y - yy, 1.5 * LEBIH) * luar * _antara(z, 0.792, 0.806), gelap(kulit, 0.62))
    k.tetap(tepi(z - 0.872))


def jari(k, r):
    kulit = _kulit(k, r)
    for v in (0.42, 0.70):
        k.isi(garis_nol(k.V - v, 1.2 * LEBIH) * tepi(0.13 - np.abs(((k.U + 0.5) % 1) - 0.25)), gelap(kulit, 0.66))
    kuku = 1 - ((((k.U + 0.0) % 1) - 0.75) / 0.13) ** 2 - ((k.V - 0.90) / 0.07) ** 2
    k.isi(tepi(kuku), kulit * 0.6 + np.array([1, 0.9, 0.86]) * 0.4)


def rambut(k, r):
    dasar, kilap = warna(r.rambut), warna(r.kilap)
    k.d[:] = dasar
    i, z = k.b.bahan["i"], k.P[..., 2]
    acak = np.random.default_rng(r.benih * 100 + i)
    luar = tepi(k.U - 0.27) * tepi(0.73 - k.U)
    u = (k.U - 0.5) / 0.23
    k.isi((1 - luar), dasar * 0.6)
    # Sisi helai yang jauh dari cahaya satu tingkat lebih gelap, dibatasi garis, lalu satu dua serat.
    k.isi(luar * tepi(u - 0.06), dasar * 0.80)
    k.isi(luar * tepi(np.abs(u) - 0.90 + 0.10 * k.V), dasar * 0.42)
    for c in acak.uniform(-0.7, 0.7, 2):
        k.isi(garis_nol(u - c * (1 - 0.45 * k.V), 1.5 * LEBIH) * luar * _antara(k.V, *sorted(acak.uniform(0.35, 1.0, 2))), dasar * 0.5)
    _kilau_rambut(k, u, z, luar, acak, kilap)
    k.t[:] = 0.0  # cahaya tepi di sela helai terbaca sebagai bintik putih


def _kilau_rambut(k, u, z, luar, acak, kilap):
    """Pita kilau per gumpal: tepi atas melengkung, tepi bawah satu dua taring tidak sama panjang."""
    if acak.uniform() < 0.18:
        return
    c, naik = acak.uniform(-0.25, 0.25), acak.uniform(-0.003, 0.004)
    taring = np.maximum(1 - np.abs(u - c) / 0.42, 0.62 * (1 - np.abs(u + np.sign(c) * 0.42) / 0.26))
    atas = 1.671 + naik - 0.012 * u**2
    bawah = 1.660 + naik - acak.uniform(0.010, 0.022) * np.clip(taring, 0, 1)
    m = tepi(np.minimum(atas - z, z - bawah)) * luar * tepi(0.70 - np.abs(u - c * 0.3))
    k.isi(m, kilap)
    k.g = m


def tutup(k, r):
    k.d[:] = warna(r.rambut) * 0.62


PELUKIS = {"kepala": kepala, "telinga": telinga, "leher": leher, "telapak": telapak, "jari": jari, "rambut": rambut, "tutup": tutup}
