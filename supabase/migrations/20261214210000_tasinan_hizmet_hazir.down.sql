-- Geri alma: yedekten parçaları, adımları ve kalem türlerini eski hâline getirir.
begin;
select set_config('v2.ic', '1', true);
update v2.kalem k set tur = (y.veri->>'tur')::v2.tur_t from v2._yedek_tasinan_tur y where y.tablo = 'kalem' and y.id = k.id;
insert into v2.parca select (jsonb_populate_record(null::v2.parca, y.veri)).* from v2._yedek_tasinan_tur y
  where y.tablo = 'parca' and not exists (select 1 from v2.parca p where p.id = y.id);
update v2.parca p set durum = 'bekliyor' from v2._yedek_tasinan_tur y where y.tablo = 'parca' and y.id = p.id;
insert into v2.adim select (jsonb_populate_record(null::v2.adim, y.veri)).* from v2._yedek_tasinan_tur y
  where y.tablo = 'adim' and not exists (select 1 from v2.adim a where a.id = y.id);
drop table v2._yedek_tasinan_tur;
commit;
