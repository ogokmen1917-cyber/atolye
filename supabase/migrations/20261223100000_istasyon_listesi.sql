-- Müşterinin (OPET, Sunpet) aktif istasyon listesini 2.0'a aktarma. Eda'nın listesi: UHK kodu, bayi kodu, ad, adres, il, ilçe, tip.
alter table v2.bayi add column bayi_kodu text check (bayi_kodu is null or bayi_kodu ~ '^[0-9A-Za-z-]{2,20}$');
alter table v2.bayi add column istasyon_tipi text check (istasyon_tipi is null or length(istasyon_tipi) <= 30);
create index bayi_bayi_kodu_ix on v2.bayi (bayi_kodu);

-- p_satirlar: [{uhk, bayi_kodu, ad, adres, il, ilce, tip}]. Eşleşme sırası: UHK kodu, sonra aynı ad.
-- Var olan istasyonun dolu alanlarının üzerine yazmaz; kodlar ve tip boşsa yazılır. Olmayan istasyon tipine göre OPET ya da SUNPET altına eklenir.
create or replace function v2.istasyon_listesi_aktar(p_satirlar jsonb, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $f$
declare n_g int; n_y int; n_a int; opet int; sunpet int;
begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if jsonb_typeof(p_satirlar) <> 'array' or jsonb_array_length(p_satirlar) = 0 then raise exception 'Liste boş'; end if;
  if jsonb_array_length(p_satirlar) > 5000 then raise exception 'Tek seferde en çok 5.000 istasyon aktarılır'; end if;
  select id into opet from musteri where _n(ad) = 'OPET' order by id limit 1;
  select id into sunpet from musteri where _n(ad) = 'SUNPET' order by id limit 1;

  create temp table t_l on commit drop as
    select nullif(btrim(e->>'uhk'), '') uhk, nullif(btrim(e->>'bayi_kodu'), '') bk, upper(btrim(regexp_replace(e->>'ad', '\s+', ' ', 'g'))) ad,
      nullif(btrim(regexp_replace(e->>'adres', '\s+', ' ', 'g')), '') adres, nullif(upper(btrim(e->>'il')), '') il, nullif(upper(btrim(e->>'ilce')), '') ilce,
      nullif(btrim(e->>'tip'), '') tip, null::int bayi_id, ord
    from jsonb_array_elements(p_satirlar) with ordinality x(e, ord)
    where btrim(coalesce(e->>'ad', '')) <> '';
  update t_l set uhk = null where uhk !~ '^[0-9A-Za-z-]{3,20}$';
  update t_l set bk = null where bk !~ '^[0-9A-Za-z-]{2,20}$';
  delete from t_l a using t_l b where a.uhk is not null and a.uhk = b.uhk and a.ord > b.ord;
  -- Aynı unvanlı birden çok istasyon: ada ilçe eklenir (1.0 aktarımıyla aynı kural).
  update t_l t set ad = t.ad || coalesce(' - ' || t.ilce, '') where (select count(*) from t_l x where x.ad = t.ad) > 1;
  update t_l t set ad = t.ad || ' - ' || right(coalesce(t.uhk, t.ord::text), 4) where (select count(*) from t_l x where x.ad = t.ad) > 1;

  update t_l t set bayi_id = (select b.id from bayi b where b.uhk_kodu = t.uhk order by b.id limit 1) where t.uhk is not null;
  update t_l t set bayi_id = (select b.id from bayi b where _n(b.ad) = _n(t.ad) and (b.uhk_kodu is null or b.uhk_kodu = t.uhk) order by b.id limit 1) where t.bayi_id is null;

  update bayi b set uhk_kodu = coalesce(b.uhk_kodu, t.uhk), bayi_kodu = coalesce(b.bayi_kodu, t.bk), istasyon_tipi = coalesce(b.istasyon_tipi, t.tip),
      adres = coalesce(b.adres, t.adres), ilce = coalesce(b.ilce, t.ilce), il = coalesce(b.il, t.il)
    from t_l t where t.bayi_id = b.id
      and (b.uhk_kodu is null and t.uhk is not null or b.bayi_kodu is null and t.bk is not null or b.istasyon_tipi is null and t.tip is not null
           or b.adres is null and t.adres is not null or b.ilce is null and t.ilce is not null or b.il is null and t.il is not null);
  get diagnostics n_g = row_count;
  select count(*) into n_a from t_l where bayi_id is not null;

  insert into bayi (ad, il, ilce, adres, musteri, musteri_id, uhk_kodu, bayi_kodu, istasyon_tipi)
    select t.ad, t.il, t.ilce, t.adres, case when _n(t.tip) = 'SUNPET' then 'SUNPET' else 'OPET' end,
      case when _n(t.tip) = 'SUNPET' then sunpet else opet end, t.uhk, t.bk, t.tip
    from t_l t where t.bayi_id is null;
  get diagnostics n_y = row_count;

  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'istasyon_listesi',
    jsonb_build_object('satir', jsonb_array_length(p_satirlar), 'yeni', n_y, 'guncellenen', n_g, 'eslesen', n_a));
  return jsonb_build_object('ok', true, 'yeni', n_y, 'guncellenen', n_g, 'eslesen', n_a, 'toplam', (select count(*) from bayi));
end $f$;
revoke all on function v2.istasyon_listesi_aktar(jsonb, uuid) from public, anon;
grant execute on function v2.istasyon_listesi_aktar(jsonb, uuid) to authenticated;
