-- Üretim Planı: her açık adıma planlanan gün (parça bazında). Plan kartı = bir kalemin bir bölümdeki aynı güne planlı parçaları.
-- Planı yalnız yönetici ve üretim müdürü değiştirir; ustanın bölüm ekranı bu güne göre sıralanır.
alter table v2.adim add column plan_gun date;
create index adim_plan_ix on v2.adim (bolum_id, plan_gun) where durum <> 'bitti';

-- Bölümün günlük hızı: son 28 günde biten adım / 20 iş günü (süre ve kapasite girilene kadar kapasite yerine).
create or replace view v2.bolum_hiz with (security_invoker = true) as
  select b.id as bolum_id, greatest(round(count(a.id) filter (where a.bitis_at > now() - interval '28 days') / 20.0), 1)::int as gunluk
  from v2.bolum b left join v2.adim a on a.bolum_id = b.id group by b.id;

-- Plan kartları: onaylı siparişlerin üretimdeki/bekleyen parçalarının açık adımları, kalem × bölüm × rota sırası × gün.
create or replace view v2.plan_kart with (security_invoker = true) as
  select k.id as kalem_id, a.bolum_id, a.sira, a.plan_gun, s.id as siparis_id, s.no, s.katalog, s.termin, u.kod as urun_kod, u.ad as urun,
    count(*)::int as adet, bool_or(a.durum = 'calisiyor') as calisiyor
  from v2.adim a join v2.parca p on p.id = a.parca_id join v2.kalem k on k.id = p.kalem_id
    join v2.siparis s on s.id = k.siparis_id left join v2.urun u on u.id = k.urun_id
  where s.durum = 'onayli' and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde')
  group by k.id, a.bolum_id, a.sira, a.plan_gun, s.id, s.no, s.katalog, s.termin, u.kod, u.ad;

-- Kartı taşı: kaynaktaki (gün ya da havuz=null) en küçük numaralı p_adet parçanın adımı hedef güne (ya da havuza) geçer.
create or replace function v2.plan_tasi(p_kalem int, p_bolum int, p_sira int, p_kaynak date, p_hedef date, p_adet int, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare n int; sid int;
begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_adet is null or p_adet < 1 then raise exception 'Adet en az 1 olmalı'; end if;
  if p_hedef is not null and p_hedef < (now() at time zone 'Europe/Istanbul')::date - 7 then raise exception 'Geçmiş haftaya plan yapılamaz'; end if;
  select k.siparis_id into sid from kalem k where k.id = p_kalem;
  if sid is null then raise exception 'Kalem bulunamadı'; end if;
  with sec as (
    select a.id from adim a join parca p on p.id = a.parca_id
    where p.kalem_id = p_kalem and a.bolum_id = p_bolum and a.sira = p_sira and a.durum <> 'bitti'
      and p.durum in ('bekliyor', 'uretimde') and a.plan_gun is not distinct from p_kaynak
    order by p.no, a.id limit p_adet for update of a)
  update adim set plan_gun = p_hedef where id in (select id from sec);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Taşınacak parça kalmadı, sayfayı yenile'; end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, kalem_id, veri)
    values (p_islem, v2.kisi_id(), 'plan', sid, p_kalem, jsonb_build_object('bolum', p_bolum, 'sira', p_sira, 'kaynak', p_kaynak, 'hedef', p_hedef, 'adet', n));
  return jsonb_build_object('ok', true, 'adet', n);
end $function$;
revoke all on function v2.plan_tasi(int, int, int, date, date, int, uuid) from public, anon;
grant execute on function v2.plan_tasi(int, int, int, date, date, int, uuid) to authenticated;
revoke all on v2.bolum_hiz, v2.plan_kart from public, anon;
grant select on v2.bolum_hiz, v2.plan_kart to authenticated;
