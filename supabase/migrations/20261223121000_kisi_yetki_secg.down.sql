update v2.kisi set yetki = array(select x from unnest(yetki) x where x = 'fiyat') where 'secg' = any (yetki);
alter table v2.kisi drop constraint kisi_yetki_check;
alter table v2.kisi add constraint kisi_yetki_check check (yetki <@ array['fiyat']::text[]);
