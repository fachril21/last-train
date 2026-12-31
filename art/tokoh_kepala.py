"""Kepala: bidang muka bersih, hidung baji kecil, telinga. Normal muka diambil dari kepala tanpa hidung supaya batas bayangan bersih."""
import numpy as np

from tokoh_bentuk import Bagian, campur, halus, kurva, rata, satuan, supel

# z, setengah lebar, ke depan, ke belakang, kotaknya irisan
KEPALA = np.array([
    (1.4715, 0.0005, 0.066, -0.0655, 2.0), (1.4725, 0.013, 0.076, -0.045, 2.0), (1.4765, 0.022, 0.0850, -0.025, 2.0), (1.485, 0.0315, 0.0885, -0.004, 1.95), (1.500, 0.0430, 0.0885, 0.022, 1.95), (1.517, 0.0538, 0.0890, 0.045, 2.0),
    (1.538, 0.0640, 0.0905, 0.064, 2.1), (1.560, 0.0715, 0.0910, 0.079, 2.2), (1.585, 0.0742, 0.0872, 0.090, 2.3), (1.612, 0.0775, 0.0935, 0.096, 2.3),
    (1.640, 0.0775, 0.0920, 0.098, 2.2), (1.668, 0.0690, 0.0790, 0.090, 2.1), (1.690, 0.0510, 0.0560, 0.070, 2.0), (1.703, 0.0280, 0.0300, 0.042, 2.0), (1.708, 0.0005, 0.0005, 0.0005, 2.0)])
ZT = np.concatenate([[0], np.cumsum(np.hypot(np.diff(KEPALA[:, 0]), 0.6 * np.diff(KEPALA[:, 1])))])
ZT /= ZT[-1]


def fn_kepala(hidung=True):
    def fn(S, T):
        k = kurva(ZT, KEPALA, T)
        a = S * 2 * np.pi  # 0 = belakang, 0.5 = depan
        c, s = supel(a, k[..., 4])
        x = s * k[..., 1]
        mid, jari = (k[..., 3] - k[..., 2]) / 2, (k[..., 3] + k[..., 2]) / 2
        y = mid + c * jari
        if hidung:
            z = k[..., 0]
            maju = kurva([1.533, 1.5385, 1.545, 1.556, 1.572, 1.590, 1.606], [0, 0.0045, 0.0125, 0.0098, 0.0060, 0.0025, 0], z)
            lebar = kurva([1.533, 1.545, 1.575, 1.606], [0.0085, 0.0078, 0.0055, 0.006], z)
            y = y - np.where(c < 0, maju * np.exp(-(x / lebar) ** 2), 0)
        return np.stack([x, y, k[..., 0]], -1)
    return fn


def normal_lembar(fn, S, T, e=2e-3):
    du = fn((S + e) % 1, T) - fn((S - e) % 1, T)
    dv = fn(S, np.minimum(T + e, 0.999)) - fn(S, np.maximum(T - e, 0.001))
    return satuan(np.cross(du, dv))


def normal_muka(P, S, T, N):
    """Bidang datar: normal kepala polos dicampur bola, hidung hanya sedikit terasa."""
    polos = normal_lembar(fn_kepala(False), S, np.clip(T, 0.01, 0.99))
    polos *= np.where((polos * (P - np.array([0, 0, 1.58]))).sum(-1, keepdims=True) < 0, -1, 1)
    bola = satuan((P - np.array([0, 0.01, 1.575])) * np.array([1.15, 0.9, 0.75]))
    return satuan(campur(campur(polos, bola, 0.62), N, 0.12))


def fn_telinga(sisi):
    def fn(S, T):
        a, r = S * 2 * np.pi, np.sin(np.pi * T)
        u, v, w = np.cos(a) * r, np.sin(a) * r, -np.cos(np.pi * T)
        # Bentuk daun: lebar di atas, sempit di cuping, cekung di sisi luar.
        lebar = 0.0165 * (1 + 0.28 * v)
        t = np.where(w > 0, w * 0.0075 - 0.0050 * np.exp(-((u + 0.1) ** 2 + (v - 0.1) ** 2) / 0.16), w * 0.006)
        y, z = u * lebar, v * 0.0285
        keluar = t + 0.006 + 0.25 * (y + 0.006)
        return np.stack([sisi * (0.0750 + keluar), 0.012 + y + 0.18 * z, 1.572 + z], -1)
    return fn


def kepala(r):
    dep = np.array([0, 0.035, 0.075, 0.12, 0.175, 0.25, 0.34, 0.45, 0.58, 0.73, 0.90, 1.10, 1.32, 1.56, 1.82, 2.10, 2.42, 2.78, np.pi])
    us = np.concatenate([0.5 - dep[::-1] / (2 * np.pi), 0.5 + dep[1:] / (2 * np.pi)])
    zs = np.array([1.4715, 1.4725, 1.4765, 1.485, 1.495, 1.506, 1.517, 1.527, 1.534, 1.5385, 1.5415, 1.545, 1.550, 1.557, 1.565, 1.574, 1.585, 1.598, 1.612, 1.630, 1.650, 1.668, 1.690, 1.703, 1.708])
    vs = np.interp(zs, kurva(ZT, KEPALA[:, 0], np.linspace(0, 1, 2001)), np.linspace(0, 1, 2001))
    out = [Bagian("kepala", fn_kepala(), us, vs, (900, 640), "head", "kepala", normal=normal_muka, garis=lambda P, S, T: 1 - 0.75 * halus(-0.055, -0.085, P[..., 1]))]
    for s, n in ((1, "L"), (-1, "R")):
        out.append(Bagian(f"telinga{n}", fn_telinga(s), rata(14), rata(9), (90, 90), "head", "telinga", garis=0.6, pakai=None if s > 0 else "telingaL"))
    return out
