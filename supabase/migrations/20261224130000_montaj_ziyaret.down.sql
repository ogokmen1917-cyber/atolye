-- Geri alma: ziyaret kayıtları ve kapanıştaki "takılmamış kalem" denetimi kalkar. Açılmış yedek parçalar üretimde kalır.
drop function if exists v2.montaj_ziyaret_kaydet(int, date, text, jsonb, uuid);
drop view if exists v2.montaj_kalem_durum;
drop table if exists v2.montaj_ziyaret_kalem, v2.montaj_ziyaret;
alter table v2.parca drop column if exists yedek;
-- montaj_kapat eski haline 20261217 tarihli tanımdan döndürülür.
