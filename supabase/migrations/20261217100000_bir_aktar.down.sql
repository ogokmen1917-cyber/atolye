-- Fonksiyonları kaldırır. Aktarılan veri v2._yedek_20261217_* tablolarından geri yüklenir (çalıştırmadan önce alınır).
drop function if exists v2.bir_aktar();
drop function if exists v2._ms(jsonb);
drop function if exists v2._n(text);
