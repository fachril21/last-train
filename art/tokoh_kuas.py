"""Kuas pelukis tekstur tokoh: tiap bagian dilukis di kisi piksel yang tahu letak 3D-nya."""
import numpy as np

from tokoh_bentuk import halus

LEBIH = 2  # supersampling


def warna(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def gelap(w, k=0.72):
    """Warna sisi teduh: dikali tint ungu tua supaya tidak abu-abu."""
    return w * np.array([k, k * 0.86, k * 1.0])


class Kanvas:
    """Satu kotak atlas. d = warna, r/g/b = masker (bayangan tetap, kilau, cahaya tepi)."""

    def __init__(self, bagian, lebar, tinggi, dasar):
        self.b, self.w, self.h = bagian, lebar * LEBIH, tinggi * LEBIH
        self.U, V = np.meshgrid((np.arange(self.w) + 0.5) / self.w, (np.arange(self.h) + 0.5) / self.h)
        self.V = 1 - V
        self.P = bagian.peta(self.U, self.V) if bagian.peta else self._letak(bagian.fn)
        self.d = np.ones((self.h, self.w, 3)) * dasar
        self.r, self.g, self.t = np.ones((self.h, self.w)), np.full((self.h, self.w), 0.0), np.ones((self.h, self.w))

    def _letak(self, fn, n=161):
        """Letak 3D dihitung di kisi kasar lalu diratakan: garis lukisan jadi mulus dan cepat."""
        t = np.linspace(0, 1, n)
        P = fn(*np.meshgrid(t, t))
        fx, fy = self.U[0] * (n - 1), self.V[:, 0] * (n - 1)
        i, j = np.minimum(fx.astype(int), n - 2), np.minimum(fy.astype(int), n - 2)
        a, b = (fx - i)[None, :, None], (fy - j)[:, None, None]
        baris = P[:, i] * (1 - a) + P[:, i + 1] * a
        return baris[j] * (1 - b) + baris[j + 1] * b

    def isi(self, topeng, w):
        self.d += (w - self.d) * np.clip(topeng, 0, 1)[..., None]

    def teduh(self, topeng, k=0.74):
        self.d *= 1 - np.clip(topeng, 0, 1)[..., None] * (1 - gelap(np.ones(3), k))

    def tetap(self, topeng):
        """Bayangan yang tidak hilang dari arah cahaya mana pun."""
        self.r = np.minimum(self.r, 1 - np.clip(topeng, 0, 1))

    def garis(self, f, tebal, w=None, pakai=1.0, k=0.45):
        """Garis di f = 0, tebal dalam piksel akhir."""
        g = garis_nol(f, tebal * LEBIH) * pakai
        if w is None:
            self.teduh(g, k)
        else:
            self.isi(g, w)

    def lipat(self, lipatan, a, b, tebal=1.7, k=0.78, panjang=1.0, pakai=1.0):
        """Bidang teduh runcing di sisi curam tiap lipatan, ditambah garis lekuk yang menipis di ujung."""
        skala = np.hypot(np.gradient(a, axis=1), np.gradient(b, axis=1)).mean() + 1e-9
        for f in lipatan:
            xs, ys = [f.p0[0], f.p1[0], f.p2[0]], [f.p0[1], f.p1[1], f.p2[1]]
            m = f.lebar * 1.6
            kotak = (a > min(xs) - m) & (a < max(xs) + m) & (b > min(ys) - m) & (b < max(ys) + m)
            if not kotak.any():
                continue
            i, j = np.nonzero(kotak.any(1))[0], np.nonzero(kotak.any(0))[0]
            s = np.s_[i[0]:i[-1] + 1, j[0]:j[-1] + 1]
            d, t = f.jarak(a[s], b[s])
            p = pakai[s] if isinstance(pakai, np.ndarray) else pakai
            daun = np.sin(np.pi * np.clip(t, 0, 1)) ** 0.8 * f.lebar * 0.55 * panjang
            d3 = self.d[s]
            d3 *= 1 - (halus(-daun - skala, -daun + skala, d) * halus(skala, -skala, d) * (daun > skala) * p)[..., None] * (1 - gelap(np.ones(3), k))
            tipis = np.sin(np.pi * np.clip(t * 0.92 + 0.04, 0, 1)) ** 0.7 * tebal * LEBIH * skala / 2
            d3 *= 1 - (halus(tipis + skala * 0.7, tipis - skala * 0.7, np.abs(d)) * p)[..., None] * (1 - gelap(np.ones(3), 0.5))


def garis_nol(f, tebal):
    gx, gy = np.gradient(f, axis=1), np.gradient(f, axis=0)
    d = np.abs(f) / (np.hypot(gx, gy) + 1e-9)
    return np.clip(tebal / 2 + 0.5 - d, 0, 1)


def tepi(f, lebar_px=1.0):
    """Topeng f > 0 dengan tepi halus sekitar satu piksel."""
    gx, gy = np.gradient(f, axis=1), np.gradient(f, axis=0)
    return np.clip(f / (np.hypot(gx, gy) + 1e-9) / lebar_px + 0.5, 0, 1)


def jahitan(f, tebal, sepanjang, langkah=0.006):
    """Tusuk jahitan: garis putus-putus sepanjang koordinat meter."""
    return garis_nol(f, tebal * LEBIH) * (np.abs((sepanjang / langkah) % 1 - 0.5) < 0.31)
