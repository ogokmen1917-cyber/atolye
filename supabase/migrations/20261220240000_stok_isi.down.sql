-- Geri alma: stok işi açılmışsa önce elle temizlenmeli.
do $$ begin
  if exists (select 1 from v2.siparis where tur = 'stok') then raise exception 'Stok işleri var; geri almadan önce temizleyin'; end if;
end $$;
drop trigger if exists stok_isi_depo on v2.parca;
drop function if exists v2._stok_isi_depo();
drop function if exists v2.stok_isi_ac(int, int, date, text, uuid);
drop function if exists v2.stok_isi_iptal(int, uuid);
create or replace function v2._hakedis_ac()
 returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare hid int; mid int; begin
  insert into hakedis (siparis_id, tur, tutar)
    values (new.id, case when new.teslim in ('kargo','fabrika') then 'kargo' else 'montaj' end, 0)
    on conflict (siparis_id) do nothing returning id into hid;
  if hid is not null then
    select coalesce(new.fatura_musteri_id, b.musteri_id) into mid from bayi b where b.id = new.bayi_id;
    -- Fiyat önce siparişe özel girilmiş fiyattan, yoksa bugünkü fiyat listesinden kopyalanır. Liste sonradan değişse hakediş değişmez.
    insert into hakedis_kalem (hakedis_id, kalem_id, urun_id, kaynak, birim, miktar, birim_fiyat, fiyat_liste_id)
      select hid, k.id, k.urun_id, 'siparis', k.birim, round(k.miktar, 3), round(coalesce(f.birim_fiyat, g.birim_fiyat), 2),
             case when f.birim_fiyat is null then g.liste_id end
      from kalem k left join kalem_fiyat f on f.kalem_id = k.id
        left join lateral v2.gecerli_fiyat(k.urun_id, mid, (now() at time zone 'Europe/Istanbul')::date) g on true
      where k.siparis_id = new.id order by k.id;
    update hakedis set tutar = coalesce((select sum(tutar) filter (where dahil) from hakedis_kalem where hakedis_id = hid), 0) where id = hid;
  end if;
  return new; end $function$;
drop view if exists v2.plan_kart;
create view v2.plan_kart with (security_invoker = true) as
  select k.id as kalem_id, a.bolum_id, a.sira, a.plan_gun, s.id as siparis_id, s.no, s.katalog, s.termin, u.kod as urun_kod, u.ad as urun,
    count(*)::int as adet, bool_or(a.durum = 'calisiyor') as calisiyor
  from v2.adim a join v2.parca p on p.id = a.parca_id join v2.kalem k on k.id = p.kalem_id
    join v2.siparis s on s.id = k.siparis_id left join v2.urun u on u.id = k.urun_id
  where s.durum = 'onayli' and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde')
  group by k.id, a.bolum_id, a.sira, a.plan_gun, s.id, s.no, s.katalog, s.termin, u.kod, u.ad;
revoke all on v2.plan_kart from public, anon;
grant select on v2.plan_kart to authenticated;
alter table v2.siparis drop constraint siparis_bayi_tur;
alter table v2.siparis alter column bayi_id set not null;
alter table v2.siparis drop column tur;
drop sequence v2.stok_isi_no_seq;
