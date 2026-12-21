drop view if exists v2.depo_urun;
drop function if exists v2.stok_takip_ayarla(int, numeric, uuid);
-- hazir_stok_islem eski hali: yalnız tur = 'hazir' (20261221200000 öncesi tanım) geri yüklenmeli.
alter table v2.urun drop column if exists stok_en_az;
alter table v2.urun drop column if exists stok_takip;
