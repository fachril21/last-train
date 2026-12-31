"""Pakaian orang lewat: badan mantel dan rompi, rok, kerah, lapel, dasi, tas, dan topi. Lipatan kecil cukup dilukis."""
import numpy as np

from tokoh_baju import bobot_badan
from tokoh_bentuk import Bagian, halus, kurva, rata, satuan, supel, tabung
from tokoh_rambut import JARI as JARI_KEPALA, PUSAT, arah

# z, rx, depan, belakang; baris pertama terselip di dalam kelim
BAHU = [(1.345, 0.150, 0.095, 0.109), (1.373, 0.125, 0.080, 0.093), (1.396, 0.096, 0.067, 0.077), (1.412, 0.070, 0.058, 0.062), (1.418, 0.052, 0.050, 0.052)]
MANTEL = [(0.615, 0.166, 0.116, 0.130), (0.566, 0.182, 0.130, 0.137), (0.560, 0.187, 0.134, 0.141), (0.570, 0.188, 0.135, 0.142), (0.66, 0.183, 0.132, 0.140), (0.76, 0.177, 0.128, 0.138), (0.86, 0.170, 0.125, 0.136),
          (0.95, 0.164, 0.121, 0.129), (1.03, 0.153, 0.113, 0.117), (1.11, 0.149, 0.112, 0.112), (1.21, 0.155, 0.117, 0.119), (1.295, 0.160, 0.111, 0.121)] + BAHU
TRENCH = [(0.80, 0.160, 0.118, 0.130), (0.752, 0.193, 0.147, 0.160), (0.746, 0.198, 0.151, 0.165), (0.755, 0.199, 0.152, 0.166), (0.83, 0.183, 0.138, 0.152), (0.92, 0.163, 0.122, 0.134), (1.00, 0.140, 0.105, 0.111),
          (1.045, 0.127, 0.098, 0.099), (1.09, 0.127, 0.101, 0.098), (1.15, 0.134, 0.112, 0.105), (1.22, 0.141, 0.117, 0.112), (1.295, 0.149, 0.107, 0.115)] + [(z, x * 0.95, d, b) for z, x, d, b in BAHU]
ROK = [(0.53, 0.150, 0.110, 0.120), (0.492, 0.184, 0.132, 0.136), (0.486, 0.189, 0.136, 0.140), (0.495, 0.189, 0.136, 0.140), (0.60, 0.178, 0.131, 0.137), (0.72, 0.167, 0.123, 0.133), (0.86, 0.148, 0.108, 0.121), (0.96, 0.122, 0.090, 0.098)]
SEKAT = 6  # jumlah gelembung rompi


def _rompi():
    """Rompi berisi: tiap sekat menggembung, jahitannya masuk ke dalam."""
    kz = [0.90, 0.95, 1.05, 1.13, 1.22, 1.30, 1.36, 1.39]
    kb = [(0.158, 0.120, 0.132), (0.170, 0.132, 0.142), (0.172, 0.134, 0.140), (0.170, 0.136, 0.138), (0.172, 0.136, 0.140), (0.170, 0.124, 0.138), (0.150, 0.102, 0.120), (0.118, 0.086, 0.096)]
    batas = np.linspace(0.925, 1.372, SEKAT + 1)
    baris = [(0.945, 0.135, 0.100, 0.110), (0.915, 0.150, 0.113, 0.124)]
    for a, b in zip(batas[:-1], batas[1:]):
        for u, naik in ((0, -0.007), (0.28, 0.003), (0.72, 0.003)):
            z = a + (b - a) * u
            baris.append((z, *(np.array(kurva(kz, kb, z)) + naik)))
    return baris + [(1.372, 0.128, 0.084, 0.098), (1.396, 0.096, 0.067, 0.077), (1.415, 0.060, 0.054, 0.056)]


ROMPI = _rompi()


class Badan:
    """Lembar keliling badan. S 0 = depan, 0.25 = kiri; titik(x, z, angkat) menempelkan kain lain di permukaannya."""

    def __init__(self, tabel, n=2.35, lipit=0, dalam=0.0):
        self.k, self.n, self.lipit, self.dalam = np.array(tabel), n, lipit, dalam
        self.T = np.concatenate([[0], np.cumsum(np.hypot(np.diff(self.k[:, 0]), np.diff(self.k[:, 1])) + 0.004)])
        self.T /= self.T[-1]

    def __call__(self, S, T):
        k = kurva(self.T, self.k, T)
        c, s = supel(S * 2 * np.pi, self.n)
        x, y, z = s * k[..., 1], np.where(c > 0, -c * k[..., 2], -c * k[..., 3]), k[..., 0]
        if self.lipit:  # lipit rok: makin ke bawah makin dalam
            g = 1 + self.dalam * np.sin(S * self.lipit * 2 * np.pi) * halus(0.88, 0.55, z)
            x, y = x * g, y * g
        turun = 0.035 * halus(1.345, 1.418, z) * halus(0.3, 0.02, np.minimum(S, 1 - S))
        return np.stack([x, y + 0.004, z - turun], -1)

    def titik(self, x, z, angkat=0.0):
        t = np.interp(z, self.k[3:, 0], self.T[3:])
        k = kurva(self.T, self.k, t)
        u = np.clip(np.abs(x) / k[..., 1], 0, 0.999)
        # Kebalikan supelips: dari x ke sudut di sisi depan.
        a = np.arctan2(u, (1 - u**self.n) ** (1 / self.n)) * np.sign(x)
        P = self((a / (2 * np.pi)) % 1, t)
        l = satuan(P * np.array([1, 1, 0]))
        naik = halus(1.30, 1.40, z)
        return P + (l * (1 - 0.6 * naik)[..., None] + np.array([0, 0, 1]) * naik[..., None]) * np.asarray(angkat)[..., None]


def bobot_panjang(P, S, T):
    """Bagian bawah ikut paha kiri dan kanan, bertemu halus di tengah supaya kain tidak robek saat melangkah."""
    b = bobot_badan(P, S, T)
    paha, kiri = halus(0.945, 0.80, P[..., 2]), halus(-0.085, 0.085, P[..., 0])
    return {**b, "hips": b["hips"] * (1 - paha), "thighL": b["hips"] * paha * kiri, "thighR": b["hips"] * paha * (1 - kiri)}


def badan(nama, b, us, px, cat, sambung=None, **bahan):
    return Bagian(nama, b, rata(us), b.T, px, bobot_panjang, cat, sambung=sambung, bahan=bahan)


def kain(nama, b, tepi_dalam, tepi_luar, z, vs, px, cat, angkat=0.009, sisi=1, pakai=None, us=(0, 0.1, 0.55, 0.9, 1)):
    """Lembar tempel (lapel, dasi, tutup saku): tepi dalam dan luar sebagai fn(T) -> x, z = (bawah, atas) atau fn(S, T)."""
    def fn(S, T):
        a, c = tepi_dalam(T), tepi_luar(T)
        zz = z(S, T) if callable(z) else z[0] + (z[1] - z[0]) * T
        tebal = np.minimum(halus(0, 0.1, S), halus(1, 0.9, S)) * np.minimum(halus(0, 0.04, T), halus(1, 0.97, T))
        return b.titik(sisi * (a + (c - a) * S), zz, tebal * (angkat + 0.004) - 0.004)
    return Bagian(nama, fn, np.array(us), np.array(vs), px, bobot_panjang, cat, garis=0.7, pakai=pakai)


def cincin_leher(nama, buka, penampang, cat, px, us=18, bobot="chest"):
    """Kerah: penampang (jari-jari, tinggi) di belakang, samping, dan ujung depan. buka = derajat dari belakang ke ujung."""
    p = np.array(penampang)  # (3 arah, titik, 2)
    m, B = p.shape[1], np.radians(buka)

    def fn(S, T):
        th = (S * 2 - 1) * B
        q = kurva([0, B * 0.5, B], p.reshape(3, -1), np.abs(th)).reshape(S.shape + (m, 2))
        i = np.clip((T * (m - 1)).astype(int), 0, m - 2)
        u = (T * (m - 1) - i)[..., None]
        amb = lambda j: np.take_along_axis(q, np.broadcast_to(j[..., None, None], S.shape + (1, 2)), -2)[..., 0, :]
        r, z = np.moveaxis(amb(i) * (1 - u) + amb(i + 1) * u, -1, 0)
        return np.stack([np.sin(th) * r * 1.06, np.cos(th) * r + 0.008, z], -1)
    return Bagian(nama, fn, rata(us), rata(m - 1), px, bobot, cat, balik=False, garis=0.8)


KERAH_MANTEL = [[(0.052, 1.395), (0.060, 1.434), (0.070, 1.438), (0.089, 1.408), (0.100, 1.376), (0.090, 1.372)],
                [(0.054, 1.400), (0.061, 1.436), (0.071, 1.440), (0.090, 1.424), (0.108, 1.402), (0.098, 1.394)],
                [(0.050, 1.365), (0.055, 1.394), (0.062, 1.396), (0.076, 1.372), (0.089, 1.342), (0.080, 1.338)]]
KERAH_KEMEJA = [[(0.048, 1.400), (0.0525, 1.450), (0.0565, 1.452), (0.066, 1.425), (0.060, 1.420)],
                [(0.048, 1.395), (0.0520, 1.443), (0.0560, 1.445), (0.066, 1.422), (0.060, 1.416)],
                [(0.045, 1.365), (0.0490, 1.420), (0.0530, 1.421), (0.063, 1.388), (0.058, 1.382)]]
KERAH_ROMPI = [[(0.056, 1.385), (0.064, 1.440), (0.075, 1.458), (0.092, 1.440), (0.097, 1.408), (0.088, 1.378)],
               [(0.056, 1.385), (0.064, 1.436), (0.075, 1.453), (0.092, 1.436), (0.100, 1.408), (0.092, 1.380)],
               [(0.053, 1.350), (0.061, 1.400), (0.071, 1.416), (0.086, 1.402), (0.091, 1.372), (0.082, 1.340)]]


def lapel(b, bawah, lebar=0.056):
    """Kelepak kerah di kedua sisi belahan leher V, dengan takik di dekat atas."""
    dalam = lambda T: 0.003 + 0.049 * T
    luar = lambda T: dalam(T) + lebar * kurva([0, 0.12, 0.45, 0.70, 0.74, 0.80, 1], [0.06, 0.28, 0.70, 1.0, 0.98, 0.52, 0.50], T)
    vs = (0, 0.06, 0.25, 0.45, 0.60, 0.70, 0.75, 0.81, 0.9, 1)
    return [kain(f"lapel{n}", b, dalam, luar, (bawah, 1.392), vs, (50, 130), "lapel", sisi=s, pakai=None if s > 0 else "lapelL") for s, n in ((1, "L"), (-1, "R"))]


def dasi(b, bawah):
    lebar = lambda T: 0.0165 - 0.0075 * T
    ujung = lambda S, T: bawah + (1.372 - bawah) * T
    simpul = [(0, -0.058, 1.380), (0, -0.078, 1.368), (0, -0.097, 1.345), (0, -0.106, 1.315)]
    fn = lambda S, T: tabung(simpul, T, S * 2 * np.pi, kurva([0, 0.15, 0.85, 1], [0.005, 0.0165, 0.0115, 0.004], T), 0.007 * halus(0, 0.1, T) * halus(1, 0.85, T) + 0.001)
    return [kain("dasi", b, lambda T: -lebar(T), lebar, ujung, (0, 0.06, 0.25, 0.5, 0.75, 1), (30, 100), "dasi", angkat=0.006, us=(0, 0.1, 0.9, 1)),
            Bagian("simpul", fn, rata(6), rata(4), (24, 24), "chest", "dasi", garis=0.5)]


def tutup_saku(b, x, z, w, h):
    """Tutup saku miring di kedua sisi."""
    miring = lambda S, T: z + h * (T - 0.5) - 0.010 * (S - 0.5)
    return [kain(f"saku{n}", b, lambda T: x - w / 2 + 0 * T, lambda T: x + w / 2 + 0 * T, miring, (0, 0.12, 0.9, 1), (60, 28), "tutup_saku", angkat=0.006, sisi=s, pakai=None if s > 0 else "sakuL") for s, n in ((1, "L"), (-1, "R"))]


def ikat_pinggang(b, z, h):
    def fn(S, T):
        q = kurva([0, 0.15, 0.85, 1], [(-0.002, 0), (0.007, 0.1), (0.007, 0.9), (-0.002, 1)], T)
        P = b(S, np.interp(z + h * (q[..., 1] - 0.5), b.k[3:, 0], b.T[3:]))
        return P + satuan(P * np.array([1, 1, 0])) * q[..., 0][..., None]
    return Bagian("ikat", fn, rata(26), np.array([0, 0.15, 0.85, 1]), (240, 24), bobot_panjang, "ikat")


# ---- tas ----
def tas_kantong(pusat, ukuran, putar=(0, 0, 0), n=5.0, atas=1.0, bobot="chest"):
    """Tas pipih: S keliling kontur, T dari muka luar ke muka dalam. atas = lebar puncak dibanding alas. Gambarnya datar dari luar."""
    w, h, d = ukuran
    ct, st = np.cos(putar), np.sin(putar)
    R = np.array([[ct[2], -st[2], 0], [st[2], ct[2], 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, ct[0], -st[0]], [0, st[0], ct[0]]]) @ np.array([[ct[1], 0, st[1]], [0, 1, 0], [-st[1], 0, ct[1]]])
    kt, ke, ky = [0, 0.30, 0.42, 0.5, 0.58, 0.70, 1], [0, 0.86, 0.97, 1, 0.97, 0.86, 0], [0.56, 0.50, 0.36, 0, -0.36, -0.50, -0.54]

    def letak(x, y, z):
        return np.stack([x * w / 2 * (1 + (atas - 1) * (z + 1) / 2), y * d, z * h / 2], -1) @ R.T + np.array(pusat)

    def fn(S, T):
        c, s = supel(S * 2 * np.pi, n)
        e = kurva(kt, ke, T)
        return letak(s * e, kurva(kt, ky, T), -c * e)

    def uv(S, T):
        c, s = supel(S * 2 * np.pi, n)
        e = kurva(kt, ke, T)
        return 0.5 + s * e / 2, 0.5 - c * e / 2
    return lambda nama, px, cat: Bagian(nama, fn, rata(20), np.array(kt), px, bobot, cat, uv=uv, peta=lambda U, V: np.stack([(U - 0.5) * w, 0 * U, (V - 0.5) * h], -1), garis=0.9), letak


def bobot_tas(P, S, T):
    return {"chest": 0.45 + 0 * S, "hips": 0.55 + 0 * S}


def tali_badan(nama, b, titik, lebar, px):
    """Tali pipih menyusuri badan, menghadap keluar dari sumbu badan."""
    from tokoh_tas import _luar_badan, pita
    return Bagian(nama, pita(titik, _luar_badan, lebar, 0.004), rata(6), rata(26), px, bobot_badan, "tali_tas", garis=0.7, bahan={"tempel": True})


# ---- topi ----
def topi():
    def kubah(S, T):
        az = S * 360
        bawah = -6 + 20 * halus(60, 180, np.minimum(az, 360 - az))
        P = arah(az, bawah + (90 - bawah) * T)
        tinggi = JARI_KEPALA + np.array([0.020, 0.020, 0.012])
        return PUSAT + P * tinggi * (1 - 0.05 * halus(0.10, 0, T))[..., None]

    def lidah(S, T):
        u, sisi = np.cos(S * 2 * np.pi), np.sin(S * 2 * np.pi)
        az = np.radians(180 + u * 58)
        maju = 0.078 * np.sqrt(np.clip(1 - 0.92 * u**2, 0, 1)) * T
        r = JARI_KEPALA[:2] * 0.97 + 0.016
        x, y = np.sin(az) * r[0], np.cos(az) * r[1] - maju
        return np.stack([x, y, 1.628 - 0.30 * maju - 0.018 * u**2 + sisi * 0.0035 * halus(1.02, 0.9, T)], -1)
    return [Bagian("kubah", kubah, rata(20), np.array([0, 0.05, 0.2, 0.42, 0.65, 0.85, 1]), (260, 80), "head", "topi"),
            Bagian("lidah_topi", lidah, rata(16), np.array([0, 0.5, 0.92, 1]), (110, 50), "head", "lidah_topi", balik=None)]
