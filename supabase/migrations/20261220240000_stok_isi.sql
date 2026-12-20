-- Stok işi: müşterisiz iç üretim (STK-0001…). Parçalar bitince ürün depo stoğuna girer, hakediş açılmaz.
alter table v2.siparis add column tur text not null default 'musteri' check (tur in ('musteri', 'stok'));
alter table v2.siparis alter column bayi_id drop not null;
alter table v2.siparis add constraint siparis_bayi_tur check (tur = 'stok' or bayi_id is not null);
create sequence v2.stok_isi_no_seq;

-- Stok işi kapanınca hakediş açılmaz.
create or replace function v2._hakedis_ac()
 returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare hid int; mid int; begin
  if new.tur = 'stok' then return new; end if;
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

-- Stok işi açar: ürün, adet, istenirse ilk adımın plan günü. Onaylı başlar, parçalar ve rota adımları hemen oluşur.
create or replace function v2.stok_isi_ac(p_urun int, p_adet int, p_plan_gun date, p_aciklama text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare u urun; sid int; kid int; pid int; sno text; n int; i int; ilk int; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_adet is null or p_adet < 1 or p_adet > 500 then raise exception 'Adet 1 ile 500 arasında olmalı'; end if;
  if p_aciklama is not null and length(p_aciklama) > 500 then raise exception 'Açıklama en fazla 500 karakter'; end if;
  if p_plan_gun is not null and p_plan_gun < (now() at time zone 'Europe/Istanbul')::date - 7 then raise exception 'Geçmiş haftaya plan yapılamaz'; end if;
  select * into u from urun where id = p_urun;
  if not found then raise exception 'Ürün bulunamadı'; end if;
  if u.tur <> 'uretim' then raise exception 'Stok işi yalnızca üretilen ürünler için açılır: %', u.kod; end if;
  if not exists (select 1 from urun_rota where urun_id = p_urun) then raise exception 'Ürün kartında rota yok: %', u.kod; end if;
  sno := 'STK-' || lpad(nextval('v2.stok_isi_no_seq')::text, 4, '0');
  insert into siparis (no, bayi_id, tur, durum, teslim, termin_gun, acan_id, siparis_tarihi, aciklama)
    values (sno, null, 'stok', 'taslak', 'fabrika', 7, v2.kisi_id(), (now() at time zone 'Europe/Istanbul')::date, nullif(trim(p_aciklama), ''))
    returning id into sid;
  insert into kalem (siparis_id, urun_id, tur, birim, miktar) values (sid, p_urun, 'uretim', 'adet', p_adet) returning id into kid;
  n := case when p_adet <= 100 then p_adet else 1 end;
  select min(sira) into ilk from urun_rota where urun_id = p_urun;
  for i in 1..n loop
    insert into parca (kalem_id, no, miktar) values (kid, i, case when n = 1 then p_adet else 1 end) returning id into pid;
    insert into adim (parca_id, sira, bolum_id, plan_dk, tahmini, plan_gun)
      select pid, ro.sira, ro.bolum_id, ro.plan_dk * case when n = 1 then p_adet else 1 end, ro.tahmini,
             case when ro.sira = ilk then p_plan_gun end
      from urun_rota ro where ro.urun_id = p_urun;
  end loop;
  update siparis set durum = 'onayli', onay_at = now(),
    termin = coalesce(p_plan_gun + 7, (now() at time zone 'Europe/Istanbul')::date + 14) where id = sid;
  insert into olay (islem_no, kisi_id, tip, siparis_id, kalem_id, veri)
    values (p_islem, v2.kisi_id(), 'stok_isi', sid, kid, jsonb_build_object('urun', u.kod, 'adet', p_adet, 'plan_gun', p_plan_gun));
  return jsonb_build_object('ok', true, 'id', sid, 'no', sno, 'parca', n);
end $function$;

-- Henüz hiçbir adımı bitmemiş stok işini iptal eder.
create or replace function v2.stok_isi_iptal(p_siparis int, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare s siparis; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into s from siparis where id = p_siparis for update;
  if not found or s.tur <> 'stok' then raise exception 'Stok işi bulunamadı'; end if;
  if s.durum <> 'onayli' then raise exception 'Stok işi açık değil'; end if;
  if exists (select 1 from adim a join parca p on p.id = a.parca_id join kalem k on k.id = p.kalem_id
             where k.siparis_id = p_siparis and (a.durum <> 'sirada' or a.basla_at is not null)) then
    raise exception 'Üretimine başlanmış stok işi iptal edilemez'; end if;
  update siparis set durum = 'iptal' where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'stok_isi_iptal', p_siparis, '{}'::jsonb);
  return jsonb_build_object('ok', true);
end $function$;

-- Stok işinin parçası hazır olunca depoya girer; hepsi girince iş kapanır.
create or replace function v2._stok_isi_depo()
 returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare k kalem; s siparis; begin
  select * into k from kalem where id = new.kalem_id;
  select * into s from siparis where id = k.siparis_id;
  if s.tur <> 'stok' then return new; end if;
  insert into stok (urun_id) values (k.urun_id) on conflict do nothing;
  update stok set eldeki = eldeki + new.miktar where urun_id = k.urun_id;
  insert into stok_hareket (urun_id, tip, miktar, fark, kalem_id, kisi_id) values (k.urun_id, 'giris', new.miktar, new.miktar, k.id, v2.kisi_id());
  update parca set durum = 'teslim' where id = new.id;
  if not exists (select 1 from parca p join kalem kk on kk.id = p.kalem_id where kk.siparis_id = s.id and p.durum <> 'teslim') then
    update siparis set durum = 'kapandi' where id = s.id and durum = 'onayli';
  end if;
  return new;
end $function$;
create trigger stok_isi_depo after update of durum on v2.parca for each row
  when (new.durum = 'hazir' and old.durum is distinct from 'hazir') execute function v2._stok_isi_depo();

-- Plan kartı stok işini ayırt etsin.
create or replace view v2.plan_kart with (security_invoker = true) as
  select k.id as kalem_id, a.bolum_id, a.sira, a.plan_gun, s.id as siparis_id, s.no, s.katalog, s.termin, u.kod as urun_kod, u.ad as urun,
    count(*)::int as adet, bool_or(a.durum = 'calisiyor') as calisiyor, s.tur
  from v2.adim a join v2.parca p on p.id = a.parca_id join v2.kalem k on k.id = p.kalem_id
    join v2.siparis s on s.id = k.siparis_id left join v2.urun u on u.id = k.urun_id
  where s.durum = 'onayli' and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde')
  group by k.id, a.bolum_id, a.sira, a.plan_gun, s.id, s.no, s.katalog, s.termin, u.kod, u.ad, s.tur;

revoke all on function v2.stok_isi_ac(int, int, date, text, uuid) from public, anon;
revoke all on function v2.stok_isi_iptal(int, uuid) from public, anon;
revoke all on function v2._stok_isi_depo() from public, anon, authenticated;
grant execute on function v2.stok_isi_ac(int, int, date, text, uuid) to authenticated;
grant execute on function v2.stok_isi_iptal(int, uuid) to authenticated;
