"""Keterangan orang lewat: bentuk sendiri di atas pola tokoh utama, dan warna lain untuk bentuk yang sama."""
from dataclasses import dataclass, replace

from orang_susun import susun_a, susun_b, susun_c
from tokoh_rupa import Rupa


@dataclass(frozen=True)
class Orang(Rupa):
    """jaket = mantel atau rompi, dalam = dasi, blus, atau baju lengan panjang, celana = bawahan, krem = kemeja dan aksen."""
    atlas: int = 1024
    ransel: bool = False
    tudung: bool = False
    kaus_kaki: str = "#3a3a42"
    topi: str = "#6d6a58"
    rompi: bool = False  # lengan memakai warna `dalam`
    alis: float = 1.0  # tebal alis
    bulu: float = 0.0  # ekor bulu mata


A = Orang("OrangA", susunan=susun_a, benih=21, jaket="#989081", jaket_gelap="#887f6c", dalam="#5b6478", celana="#626572", krem="#d3d0c8", sepatu="#4a3d38", sol="#2f2a2b",
          tas="#725746", tas_gelap="#5f483d", rambut="#494243", kilap="#5c5658", mata="#4b4640")
B = Orang("OrangB", susunan=susun_b, benih=34, jaket="#ae9d94", jaket_gelap="#998981", dalam="#d4cbc0", celana="#646f85", krem="#cfc7bb", sepatu="#54433f", sol="#352e2f",
          tas="#8c8371", tas_gelap="#78705f", rambut="#5f4942", kilap="#6a5650", mata="#5a4a3e", kaus_kaki="#4a4550", alis=0.7, bulu=0.0022)
C = Orang("OrangC", rompi=True, susunan=susun_c, benih=55, jaket="#6b7f7a", jaket_gelap="#5b716b", dalam="#b3aca0", celana="#8e8573", krem="#c9c3b6", sepatu="#8c8a87", sol="#cfcac0",
          tas="#575665", tas_gelap="#494856", rambut="#464149", kilap="#575259", mata="#44504e", topi="#606680", kaus_kaki="#c9c3b6", alis=1.1)


def _lain(r, *warna):
    return tuple(replace(r, nama=f"{r.nama}{i}", **w) for i, w in enumerate(warna, 2))


# Orang utama dulu, lalu varian warnanya. Masker dan bentuknya sama.
SEMUA = {
    A: _lain(A, dict(jaket="#687184", jaket_gelap="#5b6375", dalam="#7d5a58", celana="#595c69", tas="#4b4d58", tas_gelap="#40424c", sepatu="#37343a", rambut="#7b787a", kilap="#8b888a"),
             dict(jaket="#7a766f", jaket_gelap="#6b6761", dalam="#5e6f63", celana="#7a766f", krem="#c3cad2", tas="#575861", tas_gelap="#4b4c54", rambut="#574841", kilap="#6b5b53", kulit="#e2b08c"),
             dict(jaket="#636a65", jaket_gelap="#565d57", dalam="#8d8062", celana="#7a746c", tas="#896e52", tas_gelap="#765e47", rambut="#413c44", kilap="#55505a")),
    B: _lain(B, dict(jaket="#828997", jaket_gelap="#6f7787", dalam="#c9ccd0", celana="#8c8180", tas="#6d5750", tas_gelap="#5d4b46", rambut="#453f4b", kilap="#59535f", kaus_kaki="#3d3b46"),
             dict(jaket="#8d9481", jaket_gelap="#7d8370", dalam="#d2c6b4", celana="#7f6660", tas="#cdc5b3", tas_gelap="#b2aa99", rambut="#805d4a", kilap="#957662"),
             dict(jaket="#a2929a", jaket_gelap="#8f7f88", dalam="#d6d1cb", celana="#5d5f6c", tas="#687984", tas_gelap="#5a6973", rambut="#534442", kilap="#675957", kulit="#e6b692")),
    C: _lain(C, dict(jaket="#8c776c", jaket_gelap="#7a685f", dalam="#8f98a3", celana="#626a7c", tas="#7c725a", tas_gelap="#6a604d", topi="#8f8979", rambut="#5c4840", kilap="#6e5c53"),
             dict(jaket="#737991", jaket_gelap="#64697f", dalam="#a9a59e", celana="#75716c", tas="#607068", tas_gelap="#526159", topi="#6d5d5c", sepatu="#5f6a78", kulit="#e2b08c"),
             dict(jaket="#9b937d", jaket_gelap="#8b8369", dalam="#6d7680", celana="#5b5d68", tas="#876659", tas_gelap="#74574c", topi="#5a7069", rambut="#3d3843", kilap="#4f4a55")),
}
