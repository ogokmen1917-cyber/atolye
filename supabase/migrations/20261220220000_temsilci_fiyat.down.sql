-- Geri al: tetikleyici ve aktarım fonksiyonu kalkar; satis_liste eski tanımına 20261208 sürümündeki gibi döner (tutar yalnız kalem_fiyat).
drop trigger if exists sorumlu_varsayilan on v2.siparis;
drop function if exists v2._sorumlu_varsayilan();
drop function if exists v2.bir_fiyat_aktar();
-- Not: doldurulan sorumlu_id ve kalem_fiyat kayıtları veri olarak kalır; gerekirse 1.0'dan gelenler (acan_id = sorumlu_id) ayrıca boşaltılır.
