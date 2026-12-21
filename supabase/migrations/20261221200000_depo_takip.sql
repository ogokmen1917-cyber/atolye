-- Depo: ürün stoğunda kritik takip (seçilen ürünler için en az adet), üretilen ürüne de stok girişi/sayım, depo ürün görünümü.
alter table v2.urun add column stok_takip boolean not null default false;
alter table v2.urun add column stok_en_az numeric check (stok_en_az is null or stok_en_az >= 0);

-- Takibe al / en az adedi değiştir / takipten çıkar (p_en_az boş).
create or replace function v2.stok_takip_ayarla(p_urun int, p_en_az numeric, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare u urun; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur', 'sevkiyat') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_en_az is not null and p_en_az < 0 then raise exception 'En az adet eksi olamaz'; end if;
  select * into u from urun where id = p_urun for update;
  if not found then raise exception 'Ürün bulunamadı'; end if;
  update urun set stok_takip = p_en_az is not null, stok_en_az = p_en_az where id = p_urun;
  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'stok_takip', jsonb_build_object('urun', u.kod, 'en_az', p_en_az));
  return jsonb_build_object('ok', true, 'takip', p_en_az is not null);
end $function$;

-- Hazır alım ürünün yanında fabrikada üretilen ürüne de giriş ve sayım yapılabilsin (stoğa üretilmiş fiyat panosu gibi).
create or replace function v2.hazir_stok_islem(p_urun integer, p_tip text, p_miktar numeric, p_islem uuid, p_aciklama text DEFAULT NULL::text)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare s stok; u urun; f numeric; yeni numeric; begin
  if v2.rol() is null or v2.rol() not in ('yonetici','uretim_mudur','sevkiyat') then raise exception 'Yetki yok'; end if;
  if p_tip not in ('giris','sayim') then raise exception 'Tür giris veya sayim olmalı'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_miktar is null or p_miktar < 0 or (p_tip = 'giris' and p_miktar = 0) then raise exception 'Miktar geçersiz'; end if;
  select * into u from urun where id = p_urun;
  if not found or u.tur not in ('hazir', 'uretim') then raise exception 'Stoklanabilir ürün kartı değil'; end if;
  insert into stok (urun_id) values (p_urun) on conflict do nothing;
  select * into s from stok where urun_id = p_urun for update;
  f := case p_tip when 'giris' then p_miktar else p_miktar - s.eldeki end;
  yeni := s.eldeki + f;
  if yeni < s.ayrilan then raise exception 'Siparişlere ayrılan % adedin altına inilemez', s.ayrilan; end if;
  update stok set eldeki = yeni where urun_id = p_urun;
  insert into stok_hareket (urun_id, tip, miktar, fark, kisi_id) values (p_urun, p_tip::v2.stok_tip_t, p_miktar, f, v2.kisi_id());
  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'stok_' || p_tip, jsonb_build_object('urun', u.kod, 'fark', f, 'sonra', yeni, 'aciklama', p_aciklama));
  return jsonb_build_object('ok', true, 'eldeki', yeni); end $function$;

-- Depo ürün listesi: stoğu olan, takipte olan ya da stok işi açık olan ürünler.
create or replace view v2.depo_urun with (security_invoker = true) as
  with ur as (
    select k.urun_id, sum(p.miktar) n, string_agg(distinct s.no, ', ') isler
    from v2.parca p join v2.kalem k on k.id = p.kalem_id join v2.siparis s on s.id = k.siparis_id
    where s.tur = 'stok' and s.durum = 'onayli' and p.durum <> 'teslim' group by k.urun_id),
  k90 as (
    select k.urun_id, sum(k.miktar) n from v2.kalem k join v2.siparis s on s.id = k.siparis_id
    where s.tur = 'musteri' and s.durum <> 'iptal' and coalesce(s.onay_at, s.olusturma) > now() - interval '90 days' group by k.urun_id)
  select u.id as urun_id, u.kod, u.ad, u.katalog, u.tur, u.birim, coalesce(st.eldeki, 0) as eldeki, coalesce(st.ayrilan, 0) as ayrilan,
    coalesce(ur.n, 0) as uretimde, ur.isler, u.stok_takip as takip, u.stok_en_az as en_az, coalesce(k90.n, 0) as kullanim_90
  from v2.urun u left join v2.stok st on st.urun_id = u.id left join ur on ur.urun_id = u.id left join k90 on k90.urun_id = u.id
  where u.aktif and (coalesce(st.eldeki, 0) > 0 or coalesce(st.ayrilan, 0) > 0 or u.stok_takip or ur.n is not null);

revoke all on v2.depo_urun from public, anon;
grant select on v2.depo_urun to authenticated;
revoke all on function v2.stok_takip_ayarla(int, numeric, uuid) from public, anon;
grant execute on function v2.stok_takip_ayarla(int, numeric, uuid) to authenticated;
