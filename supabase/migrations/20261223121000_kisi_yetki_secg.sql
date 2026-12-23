-- Ek yetkiler: 'fiyat' (fiyat ve tutarları görür) ve 'secg' (SEÇ-G ekranları). 'secg' İK modülünde kullanılıyordu ama kısıt izin vermiyordu.
alter table v2.kisi drop constraint kisi_yetki_check;
alter table v2.kisi add constraint kisi_yetki_check check (yetki <@ array['fiyat', 'secg']::text[]);
