drop function if exists v2.stoktan_karsila(int, int, uuid);
drop view if exists v2.plan_kart;
create view v2.plan_kart with (security_invoker = true) as
  select k.id as kalem_id, a.bolum_id, a.sira, a.plan_gun, s.id as siparis_id, s.no, s.katalog, s.termin, u.kod as urun_kod, u.ad as urun,
    count(*)::int as adet, bool_or(a.durum = 'calisiyor') as calisiyor, s.tur
  from v2.adim a join v2.parca p on p.id = a.parca_id join v2.kalem k on k.id = p.kalem_id
    join v2.siparis s on s.id = k.siparis_id left join v2.urun u on u.id = k.urun_id
  where s.durum = 'onayli' and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde')
  group by k.id, a.bolum_id, a.sira, a.plan_gun, s.id, s.no, s.katalog, s.termin, u.kod, u.ad, s.tur;
revoke all on v2.plan_kart from public, anon;
grant select on v2.plan_kart to authenticated;
