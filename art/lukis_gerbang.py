"""Pelukis atlas gerbang tiket. Dipanggil art/gerbang.py."""
from toko_cat import Petak, muda, simpan, tua
from toko_denah import GERBANG, susun

BADAN, GELAP, HIJAU, MERAH, BIRU, TINTA = "#b9b7b1", "#2a2d35", "#3fae84", "#a3352c", "#3f7f9a", "#1b1d24"


def sekrup(p, x, y):
    p.bulat(x, y, 4, "#6c6d72")
    p.garis([(x - 2.6, y - 1.6), (x + 2.6, y + 1.6)], "#d6d4cd", 1.2)


def sambungan(p, titik):
    """Celah antar pelat: garis gelap dengan bibir terang."""
    p.garis([(x + 1.5, y + 1.5) for x, y in titik], muda(BADAN, 0.45), 1.2)
    p.garis(titik, "#6c6c70", 2)


def sisi():
    """Sisi panjang 1,9 m: tiga pelat, pintu servis, kisi, dan pita warna."""
    p = Petak(980, 400, BADAN)
    p.kotak(0, 346, 980, 54, "#8e8d8a")
    p.garis([(0, 346), (980, 346)], "#5e5e63", 2.4)
    p.kotak(0, 52, 980, 13, BIRU)
    p.kotak(0, 68, 980, 4, "#d2a845")
    for x in (250, 700):
        sambungan(p, [(x, 0), (x, 400)])
    p.bingkai(282, 100, 386, 222, "#6c6c70", 2, 10)
    p.bingkai(284, 102, 386, 222, muda(BADAN, 0.4), 1, 10)
    for x, y in ((300, 118), (650, 118), (300, 306), (650, 306), (232, 95), (232, 326), (718, 95), (718, 326)):
        sekrup(p, x, y)
    p.kotak(622, 210, 14, 34, "#6c6d72", (255, 220, 90), r=5)
    for y in range(180, 250, 11):
        p.kotak(760, y, 150, 5, "#6c6c70", (0, 0, 0), r=2)
    p.teks(130, 170, "夕路", 58, "#8a8983", "buku")
    p.garis([(92, 206), (168, 206)], "#8a8983", 3)
    return p


def atas():
    """Meja atas, dilihat dari atas: bawah gambar = sisi datang."""
    p = Petak(78, 350, GELAP, (255, 60, 90))
    p.bingkai(4, 4, 70, 342, "#4b505c", 1.4, 14)
    for y in range(200, 60, -30):
        p.poli([(39, y - 12), (54, y + 4), (46, y + 4), (39, y - 3), (32, y + 4), (24, y + 4)], "#656c7a")
    return p


def ujung(datang):
    """Muka pendek gerbang, dengan nomor lajur dan pita."""
    p = Petak(170, 350, BADAN)
    p.kotak(0, 303, 170, 47, "#8e8d8a")
    p.garis([(0, 303), (170, 303)], "#5e5e63", 2.2)
    p.kotak(0, 45.5, 170, 11.4, BIRU)
    p.kotak(0, 59.5, 170, 3.5, "#d2a845")
    p.bingkai(27, 196, 116, 90, "#6c6c70", 1.8, 8)
    p.teks(85, 241, "2" if datang else "夕路", 58 if datang else 40, "#5f6067", "buku")
    return p


def tempel():
    """Bantalan kartu: cincin terang, kartu, dan tulisan."""
    p = Petak(190, 230, "#1d3a48", (255, 80, 60))
    p.bingkai(6, 6, 178, 218, "#7cc4cf", 5, 20)
    p.teks(95, 44, "タッチ", 40, "#e2ecea")
    p.kotak(52, 88, 86, 56, "#e2ecea", r=7)
    p.kotak(52, 98, 86, 11, BIRU)
    p.kotak(62, 120, 28, 14, "#d2a845", r=3)
    for r in (24, 40, 56):
        p.gd.arc([(95 - r) * 3, (212 - r) * 3, (95 + r) * 3, (212 + r) * 3], 222, 318, "#7cc4cf", 15)
    return p


def layar_atas():
    p = Petak(150, 110, "#12161b", (255, 80, 0))
    p.teks(75, 32, "のこり", 22, "#9fc9c0")
    p.teks(75, 72, "1,280円", 34, "#e6e2d2")
    p.bingkai(3, 3, 144, 104, "#3b424d", 3, 8)
    return p


def layar_muka():
    p = Petak(150, 150, "#10201c", (255, 80, 0))
    p.poli([(75, 20), (122, 72), (94, 72), (94, 126), (56, 126), (56, 72), (28, 72)], HIJAU)
    p.bingkai(3, 3, 144, 144, "#2f4a42", 4, 12)
    return p


def pintu():
    """Daun pintu lentur dengan tanda berhenti karangan sendiri."""
    p = Petak(230, 300, "#8f543c", (255, 0, 90))
    p.kotak(0, 0, 230, 30, tua("#8f543c", 0.3))
    p.poli([(0, 214), (230, 154), (230, 184), (0, 244)], "#d9cfb8")
    p.bulat(115, 104, 40, "#d9cfb8")
    p.garis([(97, 86), (133, 122)], MERAH, 11)
    p.garis([(133, 86), (97, 122)], MERAH, 11)
    p.bingkai(6, 6, 218, 288, tua("#8f543c", 0.45), 2, 14)
    return p


def polos():
    p = {n: Petak(*GERBANG[n], w, m) for n, w, m in (
        ("hitam", GELAP, (255, 60, 90)), ("logam", "#85898f", (255, 230, 120)), ("putih", BADAN, (255, 30, 90)), ("karet", "#24252b", (255, 0, 60)),
        ("celah", "#c9a03c", (255, 60, 90)), ("merah", MERAH, (255, 60, 90)), ("hijau", HIJAU, (255, 60, 0)))}
    p["celah"].teks(60, 18, "きっぷ", 24, TINTA)
    p["celah"].poli([(60, 52), (48, 38), (72, 38)], TINTA)
    return p


if __name__ == "__main__":
    simpan("Gerbang", 1024, susun(GERBANG, 1024), polos() | {
        "sisi": sisi(), "atas": atas(), "ujung": ujung(True), "ujung_b": ujung(False), "tempel": tempel(), "layar_atas": layar_atas(), "layar_muka": layar_muka(), "pintu": pintu()})
