-- Geri alma. bir_aktar içindeki ayıklama satırları aktarim_disi sütunu kalkınca hata verir; önce bir_aktar 20261217130000 tanımına döndürülmelidir.
select cron.unschedule('atolye2-gecikme-bildirimi');
drop function if exists v2.bildirim_gecikme();
alter table v2.ik_personel drop column if exists kisi_id;
drop trigger if exists aktarim_disi on v2.montaj_ziyaret;
drop function if exists v2._ziyaret_aktarim_disi();
-- alter table v2.siparis drop column aktarim_disi;  -- bir_aktar eski tanımına döndükten sonra
