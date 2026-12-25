update v2.kisi set yetki = array_remove(yetki, 'maas') where 'maas' = any(yetki);
alter table v2.kisi drop constraint kisi_yetki_check;
alter table v2.kisi add constraint kisi_yetki_check check (yetki <@ array['fiyat'::text, 'secg'::text]);
drop table if exists v2.ik_maas;
drop function if exists v2.maas_gorur();
-- İşe girişi boş personel varsa önce doldurulmalı.
alter table v2.ik_personel alter column ise_giris set not null;
