-- 1.x'ten taşınan hizmet ve hazır ürün kalemleri "üretim" olarak gelmiş; atölye ekranlarına
-- (Usta Ekranı, Üretim tablosu) hiç yapılmayacak adımlar düşüyordu.
--  * Hizmet kalemleri: tür "hizmet" olur; başlanmamış adımlar ve hiç ilerlememiş parçalar silinir.
--    Hazır/sevk edilmiş parçalar geçmiş olarak kalır.
--  * Hazır ürün kalemleri: tür değişmez (sevkleri parça üzerinden yapılmış, değişirse sevk sayıları
--    sıfırlanır); başlanmamış adımlar silinir, bekleyen parçalar "hazır" olur.
-- Silinen ve değişen her satır _yedek_tasinan_tur tablosunda; geri alma dosyası onu kullanır.
select set_config('v2.ic', '1', true);

create table v2._yedek_tasinan_tur (tablo text not null, id bigint not null, veri jsonb not null, primary key (tablo, id));
alter table v2._yedek_tasinan_tur enable row level security;  -- politika yok: API'den görünmez.
revoke all on v2._yedek_tasinan_tur from anon, authenticated;

create temp table _h on commit drop as
  select k.id from v2.kalem k join v2.urun u on u.id = k.urun_id where k.tur = 'uretim' and u.tur = 'hizmet';
create temp table _z on commit drop as
  select k.id from v2.kalem k join v2.urun u on u.id = k.urun_id where k.tur = 'uretim' and u.tur = 'hazir';

-- Yedek
insert into v2._yedek_tasinan_tur
  select 'adim', a.id, to_jsonb(a) from v2.adim a join v2.parca p on p.id = a.parca_id
   where (p.kalem_id in (select id from _h) or p.kalem_id in (select id from _z)) and a.durum = 'sirada';
insert into v2._yedek_tasinan_tur
  select 'parca', p.id, to_jsonb(p) from v2.parca p
   where (p.kalem_id in (select id from _h) or p.kalem_id in (select id from _z)) and p.durum = 'bekliyor';
insert into v2._yedek_tasinan_tur select 'kalem', k.id, to_jsonb(k) from v2.kalem k where k.id in (select id from _h);

-- Başlanmamış atölye adımları
delete from v2.adim a using v2.parca p
 where p.id = a.parca_id and a.durum = 'sirada' and (p.kalem_id in (select id from _h) or p.kalem_id in (select id from _z));

-- Hizmet: ilerlememiş parçalar silinir, tür düzelir
delete from v2.parca p where p.kalem_id in (select id from _h) and p.durum = 'bekliyor'
  and not exists (select 1 from v2.adim a where a.parca_id = p.id)
  and not exists (select 1 from v2.sevk_parca s where s.parca_id = p.id)
  and not exists (select 1 from v2.olay o where o.parca_id = p.id);
-- İz bırakmış (bitmiş adımı olan) bekleyen hizmet parçaları silinmez, hazır olur.
update v2.parca p set durum = 'hazir' where p.kalem_id in (select id from _h) and p.durum = 'bekliyor';
update v2.kalem set tur = 'hizmet' where id in (select id from _h);

-- Hazır ürün: bekleyen parçalar sevke hazır
update v2.parca p set durum = 'hazir' where p.kalem_id in (select id from _z) and p.durum = 'bekliyor'
  and not exists (select 1 from v2.adim a where a.parca_id = p.id and a.durum <> 'bitti');

