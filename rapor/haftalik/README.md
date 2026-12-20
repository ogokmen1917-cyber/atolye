# Haftalık Üretim Raporu

Her pazartesi sabah toplantısı için PDF.

1. 1.0 verisi 2.0'a eşitlenir: `select v2.bir_aktar(); select v2.bir_teslim_aktar(); select v2.bir_fiyat_aktar();`
2. `veri.sql` çalıştırılır (salt okuma), tek JSON döner → `veri.json`
3. `npm i && node olustur.js veri.json` → `Haftalik-Uretim-Raporu-YYYY-AA-GG.pdf`

Sayfa 1: özet kutuları, toplantı gündemi, bölüm yükü, bu hafta bitmesi beklenen işler.
Detay: üretimdeki işler (tahmini bitişle), sevke hazır işler, yolda sevkiyatlar, planlı montajlar.
