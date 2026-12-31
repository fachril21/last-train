/** Semua angka rasa gerak. Satu-satunya data yang boleh diubah saat jalan: halaman uji dev/gerak.html menggesernya langsung. */
export const RASA = {
  melaju: 0.12, // detik dari diam ke kecepatan penuh
  mengerem: 0.08, // detik dari kecepatan penuh ke diam
  bantuCelah: 0.55, // meter: tepi celah sejauh ini dari garis jalan masih dituju
  geserCelah: 2.2, // meter per detik: kecepatan geserannya
  ingatTombol: 0.15, // detik: E yang dipencet terlalu cepat tetap berlaku
  putarBadan: 17, // laju putaran badan per detik; 17 = 90% dalam 0,135 detik
  kameraMendekat: 0.1, // detik: kamera maju saat terhalang
  kameraMenjauh: 0.6, // detik: kamera mundur lagi setelah lega
  kameraLebarLari: 4, // derajat: pandangan melebar saat lari, 0 = mati
  condong: 1, // kekuatan badan condong saat mulai, mengerem, dan berbelok; 0 = mati
  jarakOrang: 0.55, // meter: orang tidak pernah lebih dekat dari ini ke pemain
};
