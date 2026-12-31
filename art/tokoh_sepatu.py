"""Sepatu kets bersol tebal: sol, badan sepatu, lidah, dan tali."""
import numpy as np

from tokoh_bentuk import Bagian, halus, kurva, padat, rata, supel, tabung

PUTAR = np.radians(8)
MATA_KAKI = (0.094, 0.0)
# T, z, setengah lebar, ke depan, ke belakang
SOL = np.array([(0, 0.002, 0.004, 0.10, 0.0), (0.18, 0.0, 0.041, 0.176, 0.071), (0.24, 0.003, 0.0465, 0.186, 0.079), (0.42, 0.013, 0.0480, 0.189, 0.081), (0.47, 0.0145, 0.0462, 0.186, 0.079),
                (0.52, 0.016, 0.0478, 0.189, 0.081), (0.78, 0.031, 0.0465, 0.187, 0.079), (0.84, 0.034, 0.0440, 0.183, 0.076), (1, 0.034, 0.030, 0.165, 0.060)])
ATAS = np.array([(0, 0.030, 0.0440, 0.183, 0.0760), (0.14, 0.046, 0.0430, 0.180, 0.0745), (0.26, 0.059, 0.0415, 0.166, 0.0735), (0.38, 0.070, 0.0395, 0.142, 0.0715), (0.50, 0.080, 0.0375, 0.112, 0.0655),
                 (0.63, 0.091, 0.0365, 0.084, 0.0570), (0.78, 0.101, 0.0370, 0.062, 0.0520), (0.86, 0.106, 0.0370, 0.054, 0.0500), (0.90, 0.1075, 0.0350, 0.050, 0.0475), (0.95, 0.104, 0.0320, 0.045, 0.045), (1, 0.088, 0.0300, 0.040, 0.042)])


def _letak(sisi, x, y, z):
    """Telapak lokal (x ke luar, y ke belakang) ke badan, ujung jari sedikit ke luar."""
    c, s = np.cos(PUTAR), np.sin(PUTAR)
    z = z + 0.010 * halus(-0.115, -0.19, y) * halus(0.09, 0.03, z)
    return np.stack([sisi * (MATA_KAKI[0] + x * c - y * s), MATA_KAKI[1] + y * c + x * s, z], -1)


def cincin(kunci, S, T, naik=0.0):
    k = kurva(kunci[:, 0], kunci[:, 1:], T)
    c, s = supel(S * 2 * np.pi, 2.35)  # S 0 = tumit, 0.5 = ujung jari
    y = np.where(c > 0, c * (k[..., 3] + naik), c * (k[..., 2] + naik))
    # Pinggang telapak menyempit, bantalan jari melebar, sisi dalam lebih lurus.
    bentuk = kurva([-0.20, -0.12, -0.03, 0.03, 0.08], [0.90, 1.0, 0.86, 0.80, 0.80], y)
    bentuk = 1 + (bentuk - 1) * halus(0.12, 0.05, k[..., 0])
    x = s * (k[..., 1] + naik) * bentuk
    return x + 0.006 * halus(0.02, -0.19, y) * -1, y, k[..., 0]


def titik_atas(x, y):
    """Tinggi punggung kaki di (x, y) lokal untuk menempelkan tali dan lidah."""
    z = kurva([-0.178, -0.166, -0.142, -0.112, -0.084, -0.062, -0.052], [0.046, 0.059, 0.070, 0.081, 0.094, 0.111, 0.122], y)
    return z - 0.30 * np.abs(x) - 7.0 * x * x


def _bobot_atas(n):
    """Kerah sepatu ikut betis sebagian supaya tidak lepas dari celana saat telapak menekuk."""
    def bobot(P, S, T):
        w = 0.65 * halus(0.07, 0.122, P[..., 2])
        return {f"foot{n}": 1 - w, f"shin{n}": w}
    return bobot


def sepatu(r):
    out = []
    lp = [0, 0.18, 0.24, 0.42, 0.47, 0.52, 0.78, 0.84, 1]
    for s, n in ((1, "L"), (-1, "R")):
        foot = f"foot{n}"
        sama = lambda nama: None if s > 0 else nama + "L"
        out += [Bagian(f"sol{n}", lambda S, T, s=s: _letak(s, *cincin(SOL, S, T)), rata(30), np.array(lp), (420, 90), foot, "sol", pakai=sama("sol")),
                Bagian(f"atas{n}", lambda S, T, s=s: _letak(s, *cincin(ATAS, S, T)), rata(30), padat(ATAS[:, 0], [2, 2, 2, 2, 1, 1, 1, 1, 1, 1]), (420, 240), _bobot_atas(n), "sepatu", pakai=sama("atas"))]

        def lidah(S, T, s=s):
            y = kurva([0, 0.55, 1], [-0.115, -0.066, -0.056], T)
            z = kurva([0, 0.55, 1], [0.084, 0.114, 0.143], T)
            a = S * 2 * np.pi
            w = kurva([0, 0.7, 0.93, 1], [0.013, 0.020, 0.019, 0.010], T)
            t = kurva([0, 0.9, 1], [0.003, 0.0045, 0.001], T)
            return _letak(s, np.cos(a) * w, y - np.sin(a) * t * 0.9, z + np.sin(a) * t * 0.45 - 5 * (np.cos(a) * w) ** 2)
        out.append(Bagian(f"lidah{n}", lidah, rata(10), rata(7), (60, 60), _bobot_atas(n), "lidah", garis=0.6, pakai=sama("lidah")))
        for i, y in enumerate((-0.142, -0.122, -0.102, -0.083)):
            def simpul(S, T, s=s, y=y, i=i):
                x = (T * 2 - 1) * 0.0225
                yy = y + 0.007 * (T * 2 - 1) * (1 if i % 2 else -1)
                a = S * 2 * np.pi
                rr = 0.0031 * np.sin(np.pi * np.clip(T * 0.94 + 0.03, 0, 1)) ** 0.25
                z = titik_atas(x, yy)
                return _letak(s, x, yy + np.cos(a) * rr * 1.5 - np.sin(a) * rr * 0.5, z + 0.002 + np.sin(a) * rr)
            out.append(Bagian(f"tali{n}{i}", simpul, rata(5), rata(5), (16, 32), foot, "krem", garis=0.3, pakai="taliL0" if (s, i) != (1, 0) else None))
        for i, (dx, lp2) in enumerate(((1, 0.030), (-1, 0.026))):
            t = [(0, -0.072, 0.114), (dx * 0.016, -0.083, 0.120), (dx * lp2, -0.090, 0.103), (dx * (lp2 - 0.003), -0.083, 0.092), (dx * 0.012, -0.074, 0.108), (0, -0.071, 0.112)]

            def pita(S, T, s=s, t=t):
                P = tabung(t, T, S * 2 * np.pi, 0.0028 + 0 * T, 0.0022 + 0 * T, acuan=(0, 1, 0.3))
                return _letak(s, P[..., 0], P[..., 1], P[..., 2])
            out.append(Bagian(f"pita{n}{i}", pita, rata(4), rata(10), (16, 32), foot, "krem", garis=0.3, pakai="taliL0"))
    return out
