"""Pelukis atlas toko buku. Dipanggil art/toko.py lewat Python biasa (PIL)."""
import math
import random

from toko_cat import Petak, campur, muda, simpan, tua
from toko_denah import N_BUKU, N_KARTU, N_LABEL, N_MAJALAH, N_RAK, TOKO, susun

SAMPUL = ["#7f3a34", "#2f5563", "#b98f45", "#3b5f4c", "#cbbd9d", "#48435f", "#9a5a3a", "#2a3548", "#74857d", "#ab9471", "#63303b", "#456480"]
GADING, TINTA, MERAH = "#d9cba8", "#241d24", "#a3352c"
JUDUL_BUKU = ["月の駅", "夜の本", "海と猫", "雲の地図", "雨の市", "星の道", "風の宿", "森の灯", "坂の町", "朝の窓", "影の庭", "鳥の声"]
JUDUL_MAJALAH = ["夕路つうしん", "ねこ停留所", "夜更け喫茶", "海と切符", "まるい星", "坂道さんぽ", "雨の日レコード", "窓ぎわ写真", "小さな台所", "雲を見る人"]
KARTU = [("100円", "どれでも", MERAH), ("新着", "今週の本", "#2f5563"), ("おすすめ", "店主より", "#3b5f4c"), ("300円", "文庫本", MERAH), ("均一", "2冊150円", TINTA), ("旅の本", "半額", "#9a5a3a")]
LABEL = ["文庫", "旅と地図", "絵本", "古い雑誌", "小説"]


def kayu(w, h, dasar, papan, bibit, urat=9):
    """Papan kayu datar: celah papan tegas, bibir terang di bawahnya, dan sedikit urat."""
    p, rng = Petak(w, h, dasar), random.Random(bibit)
    t = h / papan
    for i in range(papan):
        p.kotak(0, i * t, w, t, campur(dasar, "#2a1a18" if i % 2 else "#e0b080", 0.07))
    p.urat(rng, tua(dasar, 0.24), urat)
    for i in range(1, papan):
        p.garis([(0, i * t), (w, i * t)], tua(dasar, 0.62), 2)
        p.garis([(0, i * t + 2), (w, i * t + 2)], muda(dasar, 0.18), 1)
    return p


def motif(p, i, x, y, w, h, warna):
    """Gambar sampul sederhana: bulan, bukit, ombak, jendela, rel, daun."""
    cx, cy, r, tinta = x + w / 2, y + h / 2, min(w, h) * 0.34, muda(warna, 0.62) if i % 3 else "#d7a43c"
    if i % 6 == 0:
        p.bulat(cx, cy, r, tinta)
        p.bulat(cx + r * 0.45, cy - r * 0.2, r * 0.82, warna)
    elif i % 6 == 1:
        p.bulat(cx + r * 0.5, cy - r * 0.5, r * 0.45, "#c8553d")
        p.poli([(x, y + h), (x + w * 0.35, cy - r * 0.2), (x + w * 0.62, y + h)], tinta)
        p.poli([(x + w * 0.35, y + h), (x + w * 0.72, cy + r * 0.15), (x + w, y + h)], tua(warna, 0.35))
    elif i % 6 == 2:
        for k in range(4):
            p.garis([(x + w * t / 12, cy + (k - 1.5) * r * 0.5 + math.sin(t * 1.6 + k) * r * 0.16) for t in range(13)], tinta, 3)
    elif i % 6 == 3:
        for a in (-1, 1):
            for b in (-1, 1):
                p.kotak(cx + (a - 1) * r * 0.5 + a * 2, cy + (b - 1) * r * 0.5 + b * 2, r, r, tinta, r=2)
    elif i % 6 == 4:
        p.poli([(cx - r * 0.2, y), (cx + r * 0.2, y), (cx + r, y + h), (cx - r, y + h)], tinta)
        for k in range(5):
            s = 0.25 + k * 0.17
            p.garis([(cx - r * s * 1.2, y + h * s), (cx + r * s * 1.2, y + h * s)], tua(warna, 0.4), 3)
    else:
        p.garis([(cx, cy + r * 1.2), (cx, cy - r)], tinta, 3)
        for k in range(3):
            for s in (-1, 1):
                p.bulat(cx + s * r * 0.42, cy - r * 0.6 + k * r * 0.6, r * 0.36, tinta, ry=r * 0.19)


def sampul(i):
    warna = SAMPUL[(i * 5 + i // 12) % 12]
    p, terang = Petak(92, 130, warna), muda(warna, 0.7) if warna not in (SAMPUL[4], SAMPUL[9]) else TINTA
    p.kotak(0, 0, 6, 130, tua(warna, 0.3))
    motif(p, i, 16, 44, 66, 72, warna)
    if i % 2:
        p.kotak(14, 9, 70, 27, GADING)
        terang = TINTA
    p.teks(49, 22, JUDUL_BUKU[i % 12], min(19, 66 / len(JUDUL_BUKU[i % 12])), terang, "buku")
    p.bingkai(10, 4, 79, 122, tua(warna, 0.35), 1.2)
    return p


def punggung(i):
    warna = SAMPUL[(i * 5 + i // 12) % 12]
    p, tinta = Petak(28, 130, warna), GADING if warna not in (SAMPUL[4], SAMPUL[9]) else TINTA
    if i % 3 == 0:
        p.kotak(0, 16, 28, 60, GADING)
        tinta = TINTA
    p.tegak(14, 20, JUDUL_BUKU[i % 12], 51 / len(JUDUL_BUKU[i % 12]), tinta, "buku", 1.05)
    for y in ((8, 118) if i % 2 else (86, 92, 118)):
        p.garis([(0, y), (28, y)], "#d7a43c" if i % 4 == 0 else muda(warna, 0.5), 2.4)
    p.bulat(14, 105, 4.5, muda(warna, 0.55))
    return p


def majalah(i):
    warna = ["#c9b98f", "#35606a", "#a85a3c", "#8fa3a0", "#2f3b58", "#c79a45", "#59735a", "#7a3f4c", "#d0c4ab", "#55749a"][i]
    p, gelap = Petak(126, 168, warna), i in (1, 4, 6, 7)
    motif(p, i + (i // 6), 10, 44, 106, 92, warna)
    p.kotak(0, 0, 126, 34, "#d9cba8" if gelap else tua(warna, 0.72))
    p.teks(63, 17, JUDUL_MAJALAH[i], min(23, 118 / len(JUDUL_MAJALAH[i])), TINTA if gelap else "#e6dcc2", "tebal")
    p.kotak(8, 142, 62, 7, muda(warna, 0.7))
    p.kotak(8, 153, 40, 5, muda(warna, 0.45))
    p.bulat(106, 148, 13, MERAH)
    p.teks(106, 148, str(i + 3), 15, "#f0e6cf", "latin")
    return p


def rak(i):
    """Sebaris buku di rak belakang: bayangan papan atas, buku beda tinggi, miring, dan bertumpuk."""
    p, rng, x = Petak(640, 176, "#43343a", (0, 0, 0)), random.Random(40 + i), 3.0
    while x < 632:
        w = rng.choice((13, 16, 19, 23, 28))
        if rng.random() < 0.05 and x < 560:
            y = 176
            for _ in range(rng.randint(3, 5)):
                t, l = rng.choice((11, 14, 17)), rng.randint(56, 74)
                y -= t
                buku_gambar(p, rng, x + (74 - l) / 2, y, l, t, rebah=True)
            x += 78
            continue
        if x + w > 636:
            break
        h = rng.choice((98, 108, 118, 128, 136))
        if rng.random() < 0.05 and x < 590:
            buku_miring(p, rng, x, w, h)
            x += w + 22
            continue
        buku_gambar(p, rng, x, 176 - h, w, h)
        x += w
    p.kotak(0, 0, 640, 20, None, (0, 0, 0))
    return p


def buku_gambar(p, rng, x, y, w, h, rebah=False):
    warna = campur(rng.choice(SAMPUL), "#2a2026", 0.16)
    p.kotak(x, y, w, h, warna, (255, 0, 0))
    a, b = (w, h) if rebah else (h, w)
    pita = muda(warna, 0.5) if rng.random() < 0.7 else "#c08f36"
    for t in rng.sample((0.1, 0.16, 0.78, 0.86), 2):
        q = [(x + a * t, y + 1), (x + a * t, y + b)] if rebah else [(x + 1, y + a * t), (x + b, y + a * t)]
        p.garis(q, pita, 2.4)
    if not rebah and rng.random() < 0.55:
        p.kotak(x + w * 0.25, y + h * 0.28, w * 0.5, h * 0.36, muda(warna, 0.62))
    p.bingkai(x, y, w, h, tua(warna, 0.7), 1.5)


def buku_miring(p, rng, x, w, h):
    warna = campur(rng.choice(SAMPUL), "#2a2026", 0.12)
    q = [(x + 20, 176 - h), (x + 20 + w, 176 - h + 4), (x + w, 176), (x, 174)]
    p.poli(q, warna, (255, 0, 0))
    p.garis(q + q[:1], tua(warna, 0.7), 1.5)
    p.garis([(x + 18, 176 - h * 0.85), (x + 17 + w, 176 - h * 0.85 + 4)], muda(warna, 0.5), 2.4)


def papan():
    """Papan nama. Huruf besarnya benda timbul di toko.py, di sini alas dan tulisan kecilnya."""
    p = Petak(1480, 216, "#c4ad7c")
    for y in (72, 144):
        p.garis([(0, y), (1480, y)], "#a98c57", 1.6)
    p.urat(random.Random(3), "#b99c63", 16, 1.6)
    p.bingkai(12, 11, 1456, 194, "#6a1c18", 3)
    p.bingkai(20, 19, 1440, 178, "#6a1c18", 1.3)
    p.kotak(1120, 34, 2.5, 148, "#6a1c18")
    p.teks(1292, 66, "古本・地図", 46, "#2a2a3c", "buku")
    p.teks(1292, 122, "雑誌・絵はがき", 32, "#2a2a3c", "buku")
    p.teks(1292, 166, "TSUKIKAGE SHOTEN", 23, "#6a1c18", "latin")
    return p


def kain(warna, bibit):
    p = Petak(110, 230, warna)
    for x in (3, 107):
        p.garis([(x, 0), (x, 230)], tua(warna, 0.4), 1.5)
    p.garis([(0, 212), (110, 212)], tua(warna, 0.35), 1.4)
    p.garis([(0, 217), (110, 217)], muda(warna, 0.25), 1)
    x = 30 + bibit * 34
    p.garis([(x, 0), (x + 5, 60), (x + 2, 120)], tua(warna, 0.2), 1.6)
    return p


def poster():
    p = Petak(190, 266, "#d2c6a6")
    p.kotak(10, 10, 170, 176, "#2f4a63")
    p.bulat(122, 66, 34, "#e0b24a")
    p.poli([(10, 186), (60, 104), (104, 186)], "#22334a")
    p.poli([(70, 186), (126, 122), (180, 186)], "#3d6274")
    p.kotak(10, 160, 170, 26, "#1c2838")
    for x in range(20, 172, 22):
        p.kotak(x, 166, 12, 9, "#e0b24a")
    p.teks(95, 212, "夜の古本市", 30, TINTA, "buku")
    p.teks(95, 242, "毎月 満月の夜 六時から", 14, "#6a1c18", "tebal")
    p.bingkai(2, 2, 186, 262, "#6a5a40", 2)
    return p


def jam():
    p = Petak(150, 210, "#e0d6bd")
    p.kotak(0, 0, 150, 48, "#22365a")
    p.teks(75, 24, "営業中", 32, "#e6dcc2", "buku")
    for y, a, b in ((78, "平日", "10–20"), (108, "土日", "11–18"), (138, "定休", "水曜")):
        p.teks(16, y, a, 19, TINTA, jangkar="lm")
        p.teks(134, y, b, 21, "#6a1c18", "tebal", "rm")
        p.garis([(14, y + 15), (136, y + 15)], "#a59a80", 1.2)
    p.bulat(75, 182, 15, "#c79a45")
    p.bulat(82, 178, 12.5, "#e0d6bd")
    p.bingkai(1, 1, 148, 208, "#5a5040", 2)
    return p


def bulan():
    """Lambang toko: sabit di atas buku terbuka."""
    p = Petak(170, 170, "#22365a")
    p.cincin(85, 85, 78, "#d9b45c", 3)
    p.bulat(85, 70, 41, "#e2c069")
    p.bulat(101, 60, 35, "#22365a")
    p.poli([(85, 120), (38, 108), (30, 128), (85, 142)], "#e0d6bd")
    p.poli([(85, 120), (132, 108), (140, 128), (85, 142)], "#c8bd9f")
    p.garis([(85, 118), (85, 143)], "#22365a", 2.5)
    return p


def kartu(i):
    besar, kecil, warna = KARTU[i]
    p = Petak(124, 88, "#e2d9c0" if i != 4 else "#d2a845")
    p.kotak(0, 0, 124, 9, warna)
    p.teks(62, 40, besar, min(38, 112 / max(2, len(besar.replace("100", "1.").replace("300", "1.")))), warna)
    p.teks(62, 71, kecil, 16, TINTA)
    p.bingkai(0.5, 0.5, 123, 87, "#7a6c50", 1.3)
    return p


def label(i):
    p = Petak(110, 30, "#ddd2b4")
    p.teks(55, 15, LABEL[i], 21, TINTA)
    p.bingkai(0, 0, 110, 30, "#7a6c50", 1.5)
    return p


def lantai():
    p, rng = kayu(420, 300, "#77675a", 6, 8, 10), random.Random(5)
    for i in range(6):
        x = rng.randint(60, 360)
        p.garis([(x, i * 50), (x, i * 50 + 50)], "#3b302d", 2)
        for dx in (-7, 7):
            p.bulat(x + dx, i * 50 + 12, 1.8, "#3b302d")
            p.bulat(x + dx, i * 50 + 38, 1.8, "#3b302d")
    return p


def polos():
    """Petak satu warna dengan garis seperlunya."""
    p = {n: Petak(*TOKO[n], w, m) for n, w, m in (
        ("dinding", "#5c5650", (255, 0, 40)), ("umpak", "#77777a", (255, 0, 90)), ("kertas", "#bfb28f", (255, 0, 40)), ("logam", "#3c4148", (255, 200, 120)),
        ("kuningan", "#b58a3a", (255, 255, 120)), ("lampu", "#2c5247", (255, 200, 120)), ("bohlam", "#ffe6b0", (255, 0, 0)),
        ("hitam", "#1b1820", (255, 0, 40)), ("huruf", "#552126", (255, 60, 90)))}
    for y in range(4, 96, 7):
        p["kertas"].garis([(0, y), (96, y)], "#91825f", 1.3)
    p["umpak"].garis([(0, 30), (130, 30)], "#55555c", 1.6)
    for x in (80, 160):
        p["dinding"].garis([(x, 0), (x, 240)], "#443e3b", 1.5)
    return p


def kepala_rak():
    p = kayu(300, 72, "#22365a", 1, 9, 4)
    p.teks(150, 36, "雑誌・新着", 40, "#e2c069", "buku")
    p.bingkai(6, 6, 288, 60, "#c79a45", 2)
    return p


if __name__ == "__main__":
    petak = polos() | {
        "papan": papan(), "kayu": kayu(620, 200, "#654838", 2, 1), "kayu_tua": kayu(620, 140, "#523e37", 1, 2, 6), "biru": kayu(620, 160, "#2b3a52", 1, 4, 6),
        "lantai": lantai(), "kain_a": kain("#33465e", 0), "kain_b": kain("#b9ae92", 1), "poster": poster(), "jam": jam(), "bulan": bulan(), "kepala_rak": kepala_rak()}
    for awalan, banyak, buat in (("rak", N_RAK, rak), ("sampul", N_BUKU, sampul), ("punggung", N_BUKU, punggung), ("majalah", N_MAJALAH, majalah), ("kartu", N_KARTU, kartu), ("label", N_LABEL, label)):
        petak |= {f"{awalan}{i}": buat(i) for i in range(banyak)}
    simpan("TokoBuku", 2048, susun(TOKO, 2048), petak)
