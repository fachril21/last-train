"""Pelukis mesin minuman: atlas rincian (1024) dan badan polos (512) dalam tiga warna."""

from toko_cat import Petak, muda, simpan, tua
from toko_denah import BADAN, MESIN, N_MINUM, susun

TINTA, GADING = "#1f1d26", "#d9d3c4"
MINUM = [("茶", "みどり茶", "#3f6b4c"), ("水", "しずく水", "#5f8ca3"), ("柑", "夕やけ柑", "#c98a35"), ("珈", "夜汽車珈琲", "#4a3730"), ("乳", "ミルク珈琲", "#a98a66"), ("葡", "ぶどう坂", "#5b4672"),
         ("麦", "麦の茶", "#9a6a35"), ("炭", "ぱちぱち", "#35608a"), ("桃", "もも色", "#c08080"), ("柚", "ゆず日和", "#b5a040"), ("豆", "黒い豆", "#332c30"), ("赤", "りんご村", "#9c3830")]
HARGA = [130, 130, 150, 130, 120, 150, 130, 140, 150]
WARNA = {"MesinBadan": "#74302c", "MesinBadanBiru": "#2f4a6e", "MesinBadanKrem": "#bdb39d"}


def minum(i):
    """Label melingkar: pita warna, bulatan berhuruf, dan nama."""
    huruf, nama, warna = MINUM[i]
    p = Petak(110, 130, warna, (255, 60, 90))
    if i % 3 == 0:
        p.kotak(0, 30, 110, 76, GADING)
        p.bulat(55, 57, 22, warna)
        p.teks(55, 57, huruf, 30, GADING, "buku")
    elif i % 3 == 1:
        p.poli([(0, 90), (110, 44), (110, 130), (0, 130)], muda(warna, 0.6))
        p.bulat(55, 54, 24, GADING)
        p.teks(55, 54, huruf, 31, tua(warna, 0.3), "buku")
    else:
        for y in (18, 28, 108):
            p.kotak(0, y, 110, 5, "#d8b04a")
        p.teks(55, 64, huruf, 50, GADING, "buku")
    p.teks(55, 92 if i % 3 < 2 else 98, nama, min(17, 58 / len(nama)), tua(warna, 0.5) if i % 3 < 2 else GADING)
    p.kotak(22, 0, 7, 130, None, (255, 255, 120))
    return p


def baris(b):
    """Pelat harga di bawah tiap baris botol; tombolnya benda timbul."""
    p = Petak(560, 44, "#c9c4b8")
    p.garis([(0, 1.5), (560, 1.5)], "#74726e", 2)
    for k in range(9):
        x = 560 * (k + 0.5) / 9
        p.kotak(x - 27, 5, 54, 15, "#2b2a33", r=3)
        p.teks(x, 12.5, f"{HARGA[(k + b * 2) % 9]}円", 13, "#e8e2d0")
        if k:
            p.garis([(560 * k / 9, 6), (560 * k / 9, 40)], "#96938c", 1)
    return p


def kepala():
    p = Petak(560, 88, "#d3ccb9")
    p.kotak(0, 70, 560, 18, "#2f4a63")
    tetes(p, 60, 34, 17, "#2f4a63")
    p.teks(292, 35, "しずく堂 のみもの", 40, "#22303f", "buku")
    p.teks(292, 79, "つめた〜い   あったか〜い", 14, GADING)
    return p


def tetes(p, x, y, r, warna):
    """Lambang karangan: tetes air dengan sabit di dalamnya."""
    p.bulat(x, y + r * 0.3, r * 0.8, warna)
    p.poli([(x, y - r * 1.25), (x - r * 0.71, y - r * 0.06), (x + r * 0.71, y - r * 0.06)], warna)
    p.bulat(x + r * 0.06, y + r * 0.36, r * 0.48, "#d8b04a")
    p.bulat(x + r * 0.24, y + r * 0.26, r * 0.42, warna)


def merek():
    p = Petak(330, 250, "#d3ccb9")
    p.poli([(0, 250), (0, 168), (90, 140), (190, 176), (330, 120), (330, 250)], "#5f8ca3")
    p.poli([(0, 250), (0, 206), (110, 182), (220, 214), (330, 168), (330, 250)], "#2f4a63")
    tetes(p, 70, 86, 42, "#2f4a63")
    p.teks(212, 66, "しずく", 62, "#22303f", "buku")
    p.teks(212, 118, "ひとやすみ、どうぞ", 19, "#22303f")
    p.teks(248, 228, "SHIZUKU-DO", 20, GADING, "latin")
    p.bingkai(3, 3, 324, 244, "#8b8576", 2, 8)
    return p


def panel():
    """Pelat bayar. Celah, tombol, dan bantalan kartunya benda timbul di atasnya."""
    p = Petak(250, 250, "#8d9196", (255, 60, 90))
    p.bingkai(5, 5, 240, 240, "#5c6068", 2, 6)
    p.teks(62, 24, "お札", 17, TINTA)
    p.teks(178, 24, "硬貨", 17, TINTA)
    p.teks(62, 130, "返却", 15, TINTA)
    p.teks(178, 130, "カード", 16, TINTA)
    p.poli([(54, 100), (70, 100), (62, 110)], "#9c3830")
    for x, y in ((14, 14), (236, 14), (14, 236), (236, 236)):
        p.bulat(x, y, 4.5, "#5c6068")
        p.garis([(x - 3, y - 2), (x + 3, y + 2)], "#c9cbd0", 1.4)
    return p


def rincian():
    p = {n: Petak(*MESIN[n], w, m) for n, w, m in (
        ("latar", "#e9ece4", (0, 0, 0)), ("tutup_ambil", "#4a4d57", (255, 120, 120)), ("dalam", "#201d27", (0, 0, 0)), ("logam", "#7f848b", (255, 220, 120)), ("karet", "#2a2a30", (255, 0, 60)),
        ("tombol", "#3d8c7a", (255, 160, 120)), ("tombol_habis", "#a3392f", (255, 160, 120)), ("putih", "#cfc9ba", (255, 0, 90)), ("kartu_tempel", "#22303f", (255, 60, 90)),
        ("layar", "#15181c", (255, 80, 0)), ("tutup_a", "#d8d5c9", (255, 60, 90)), ("tutup_b", "#a8743a", (255, 60, 90)), ("kaleng", "#a7abae", (255, 230, 120)), ("stiker", "#d8b04a", (255, 0, 90)))}
    for x in (90, 330):
        p["latar"].poli([(x, 0), (x + 70, 0), (x - 10, 160), (x - 80, 160)], "#eef0ea")
    p["layar"].teks(60, 26, "130", 34, "#e8903a", "latin")
    p["kartu_tempel"].bingkai(6, 6, 98, 98, "#7fb8c4", 3, 14)
    p["kartu_tempel"].teks(55, 42, "ぴっ", 27, "#d9e6e6")
    for r in (10, 18, 26):
        p["kartu_tempel"].gd.arc([(55 - r) * 3, (86 - r) * 3, (55 + r) * 3, (86 + r) * 3], 215, 325, "#7fb8c4", 9)
    p["tutup_ambil"].teks(210, 78, "おしてね", 40, "#a9adb5", "buku")
    p["tutup_ambil"].bingkai(10, 10, 400, 130, "#2c2e36", 3, 8)
    s = p["stiker"]
    s.teks(65, 26, "夜もやってます", 16, TINTA)
    s.bulat(65, 60, 20, "#22303f")
    s.bulat(74, 54, 17, "#d8b04a")
    return p


def badan(warna):
    """Hanya sambungan, sekrup, dan pita; warnanya mudah diganti."""
    dasar, gelap, terang = warna, tua(warna, 0.45), muda(warna, 0.25)
    m, s, pol = Petak(240, 456, dasar), Petak(180, 456, dasar), Petak(48, 48, dasar)
    for q in ([(0, 268), (240, 268)], [(0, 414), (240, 414)]):
        m.garis(q, gelap, 1.6)
        m.garis([(a, b + 2) for a, b in q], terang, 1)
    m.garis([(7, 8), (7, 410)], gelap, 1.3)
    m.garis([(233, 8), (233, 410)], gelap, 1.3)
    s.garis([(26, 0), (26, 456)], gelap, 1.8)
    s.garis([(28, 0), (28, 456)], terang, 1)
    s.bingkai(42, 26, 124, 376, gelap, 1.5, 7)
    for y in range(330, 392, 10):
        s.garis([(62, y), (146, y)], gelap, 3)
    for x, y in ((34, 14), (172, 14), (34, 440), (172, 440)):
        s.bulat(x, y, 2.6, gelap)
    return {"muka": m, "sisi": s, "polos": pol}


if __name__ == "__main__":
    petak = rincian() | {"kepala": kepala(), "merek": merek(), "panel": panel()} | {f"baris{i}": baris(i) for i in range(3)} | {f"minum{i}": minum(i) for i in range(N_MINUM)}
    simpan("MesinMinum", 1024, susun(MESIN, 1024), petak)
    for nama, warna in WARNA.items():
        simpan(nama, 512, susun(BADAN, 512), badan(warna))
