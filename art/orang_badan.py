"""Badan orang lewat: kepala, tangan, dan sepatu yang lebih ringan daripada tokoh utama, lengan, serta kaki."""
import numpy as np

from tokoh_badan import JARI, fn_jari, fn_leher, fn_telapak
from tokoh_baju import LENGAN, bobot_kaki, bobot_lengan
from tokoh_bentuk import Bagian, halus, kurva, rata, supel, tabung
from tokoh_kepala import KEPALA, ZT, fn_kepala, fn_telinga, normal_muka
from tokoh_sepatu import _bobot_atas, _letak, cincin

SISI = ((1, "L"), (-1, "R"))
# Muka mendapat 80% lebar gambar kepala, bagian belakang tertutup rambut.
MUKA_S, MUKA_U = [0, 0.29, 0.71, 1], [0, 0.1, 0.9, 1]


def kembar(nama, sisi):
    """Kotak gambar bersama untuk bagian kiri dan kanan."""
    return None if sisi > 0 else nama + "L"


def geser(fn, dx):
    """Bagian digeser ke arah luar badan sejauh dx."""
    def baru(S, T):
        P = fn(S, T)
        return P + np.stack([np.sign(P[..., 0]) * dx, 0 * S, 0 * S], -1)
    return baru


def kepala(r, dagu=0.0):
    dep = np.array([0, 0.05, 0.10, 0.17, 0.27, 0.42, 0.64, 0.92, 1.3195, 1.75, 2.3, np.pi])
    us = np.concatenate([0.5 - dep[::-1] / (2 * np.pi), 0.5 + dep[1:] / (2 * np.pi)])
    zs = np.array([1.4715, 1.4765, 1.487, 1.503, 1.520, 1.534, 1.5395, 1.545, 1.554, 1.568, 1.588, 1.612, 1.640, 1.675, 1.708])
    vs = np.interp(zs, kurva(ZT, KEPALA[:, 0], np.linspace(0, 1, 2001)), np.linspace(0, 1, 2001))
    dasar = fn_kepala()

    def fn(S, T):
        P = dasar(S, T)
        return P * np.stack([1 - dagu * halus(1.57, 1.50, P[..., 2]), 1 + 0 * S, 1 + 0 * S], -1)
    out = [Bagian("kepala", fn, us, vs, (520, 330), "head", "wajah", normal=normal_muka, garis=lambda P, S, T: 1 - 0.75 * halus(-0.055, -0.085, P[..., 1]),
                  uv=lambda S, T: (np.interp(S, MUKA_S, MUKA_U), T), peta=lambda U, V: fn(np.interp(U, MUKA_U, MUKA_S), V))]
    out.append(Bagian("leher", fn_leher, rata(10), rata(3), (90, 50), lambda P, S, T: {"chest": halus(1.47, 1.40, P[..., 2]), "head": 1 - halus(1.47, 1.40, P[..., 2])}, "leher"))
    return out + [Bagian(f"telinga{n}", fn_telinga(s), rata(8), rata(5), (36, 36), "head", "telinga", garis=0.6, pakai=kembar("telinga", s)) for s, n in SISI]


def tangan(dx=0.0):
    out = []
    for s, n in SISI:
        out.append(Bagian(f"telapak{n}", geser(fn_telapak(s), dx), rata(10), np.array([0, 0.36, 0.6, 0.85, 0.96, 1]), (70, 60), f"fore{n}", "telapak", sambung=f"tangan{n}", garis=0.7, pakai=kembar("telapak", s)))
        out += [Bagian(f"{j}{n}", geser(fn_jari(j, s), dx), rata(5), np.array([0, 0.36, 0.68, 0.93, 1]), (24, 36), f"fore{n}", "jari", sambung=f"tangan{n}", garis=0.5, pakai=None if (s, j) == (1, "telunjuk") else "telunjukL") for j in JARI]
    return out


PANGKAL = np.array([(0, 0, -0.006), (0, 0, -0.010), (0, 0, -0.006)] + [(0, 0, 0)] * (len(LENGAN) - 3))  # bahu lebih landai daripada tokoh utama


def lengan(jari, dx=0.0, sambung="jaket"):
    """jari: [(T, jari-jari)]. Ujung lengan ditekuk ke dalam supaya berlubang."""
    jari = np.array(jari)

    def buat(sisi):
        def fn(S, T):
            rad = kurva(jari[:, 0], jari[:, 1], T)
            a = S * 2 * np.pi
            siku = 1 + 0.10 * np.exp(-((T - 0.50) / 0.05) ** 2) * np.sin(a)  # siku sedikit menekuk ke belakang
            return tabung(LENGAN + PANGKAL + np.array([dx, 0, 0]), T, a, rad, rad * 1.06 * siku) * np.array([sisi, 1, 1])
        return fn
    vs = np.array([0, 0.08, 0.14, 0.19, 0.24, 0.31, 0.39, 0.45, 0.50, 0.55, 0.62, 0.74, *jari[jari[:, 0] > 0.8, 0]])
    return [Bagian(f"lengan{n}", buat(s), rata(14), vs, (150, 300), bobot_lengan(s), "lengan", sambung=sambung, pakai=kembar("lengan", s)) for s, n in SISI]


def fn_kaki(k):
    """k: T, z, tengah x, tengah y, lebar x, depan, belakang."""
    k = np.array(k)

    def buat(sisi):
        def fn(S, T):
            q = kurva(k[:, 0], k[:, 1:], T)
            c, s = supel(S * 2 * np.pi, 2.15)
            return np.stack([sisi * (q[..., 1] - c * q[..., 3]), q[..., 2] - np.where(s > 0, s * q[..., 4], s * q[..., 5]), q[..., 0]], -1)
        return fn
    return buat


CELANA = [(0, 0.110, 0.0935, 0.0, 0.040, 0.050, 0.046), (0.03, 0.050, 0.0935, 0.0, 0.048, 0.062, 0.058), (0.05, 0.046, 0.0935, 0.0, 0.0505, 0.065, 0.061), (0.08, 0.060, 0.0935, 0.0, 0.0505, 0.064, 0.060),
          (0.25, 0.21, 0.093, 0.002, 0.0505, 0.057, 0.060), (0.42, 0.37, 0.092, 0.004, 0.0525, 0.057, 0.063), (0.53, 0.475, 0.092, -0.003, 0.0530, 0.061, 0.055), (0.62, 0.56, 0.0905, -0.002, 0.0570, 0.064, 0.058),
          (0.80, 0.72, 0.083, 0.002, 0.0690, 0.075, 0.075), (0.93, 0.85, 0.075, 0.006, 0.0745, 0.087, 0.098), (1, 0.93, 0.069, 0.004, 0.0680, 0.084, 0.092)]
BETIS = [(0, 0.075, 0.094, 0.006, 0.027, 0.030, 0.036), (0.08, 0.13, 0.094, 0.004, 0.028, 0.030, 0.034), (0.30, 0.31, 0.093, 0.004, 0.044, 0.044, 0.056), (0.45, 0.43, 0.092, 0.0, 0.043, 0.047, 0.045),
         (0.53, 0.49, 0.091, -0.004, 0.046, 0.054, 0.046), (0.72, 0.65, 0.086, 0.0, 0.058, 0.066, 0.062), (1, 0.88, 0.076, 0.004, 0.068, 0.080, 0.085)]


def kaki(bentuk, cat, vs, sambung=None):
    buat = fn_kaki(bentuk)
    return [Bagian(f"kaki{n}", buat(s), rata(14), np.array(vs), (150, 330), bobot_kaki(s), cat, sambung=sambung, pakai=kembar("kaki", s)) for s, n in SISI]


# T, z, setengah lebar, ke depan, ke belakang
SOL = np.array([(0, 0.002, 0.004, 0.10, 0.0), (0.25, 0.0, 0.0415, 0.176, 0.071), (0.40, 0.003, 0.0445, 0.182, 0.075), (0.80, 0.017, 0.0445, 0.182, 0.075), (1, 0.019, 0.034, 0.165, 0.062)])
ATAS = np.array([(0, 0.015, 0.0425, 0.179, 0.0725), (0.22, 0.036, 0.0420, 0.175, 0.0720), (0.42, 0.054, 0.0390, 0.150, 0.0700), (0.62, 0.069, 0.0370, 0.112, 0.0640), (0.82, 0.083, 0.0360, 0.074, 0.0570), (0.92, 0.087, 0.0335, 0.062, 0.0530), (1, 0.076, 0.030, 0.052, 0.046)])


def sepatu(cat="pantofel", kets=0.0):
    """kets: tambahan tebal sol (meter)."""
    def lembar(kunci, s):
        return lambda S, T: _letak(s, *cincin(kunci, S, T))
    sol, atas = SOL.copy(), ATAS.copy()
    sol[3:, 1] += kets
    atas[:, 1] += kets
    out = []
    for s, n in SISI:
        out += [Bagian(f"sol{n}", lembar(sol, s), rata(16), sol[:, 0], (150, 26), f"foot{n}", "alas", pakai=kembar("sol", s)),
                Bagian(f"atas{n}", lembar(atas, s), rata(16), atas[:, 0], (190, 100), _bobot_atas(n), cat, pakai=kembar("atas", s))]
    return out
