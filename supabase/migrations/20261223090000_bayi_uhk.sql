-- İstasyon (bayi) kartına OPET/Sunpet UHK kodu ve ilçe. Kaynak: 1.0 müşteri kartlarındaki bayi listesi (Eda'nın aktif istasyon listesi, Aralık 2026).
alter table v2.bayi add column uhk_kodu text check (uhk_kodu is null or uhk_kodu ~ '^[0-9A-Za-z-]{3,20}$');
create index bayi_uhk_ix on v2.bayi (uhk_kodu);

-- 1.0'daki (public.app_state MU) bayi listesini 2.0'a taşır: aynı ada sahip kaydın boş alanlarını doldurur, olmayanı ekler.
-- Var olan dolu alanların üzerine yazmaz. Yalnız yönetici.
create or replace function v2.bir_bayi_aktar() returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp' as $f$
declare n_g int; n_y int;
begin
  if coalesce(v2.rol(), 'yonetici') <> 'yonetici' then raise exception 'Yetki yok'; end if;
  create temp table t_b on commit drop as
    select distinct on (_n(b->>'ad'))
      btrim(b->>'ad') ad, nullif(btrim(b->>'kod'), '') kod,
      nullif(btrim(split_part(b->>'il', '/', 1)), '') il, nullif(btrim(split_part(b->>'il', '/', 2)), '') ilce,
      nullif(btrim(b->>'adres'), '') adres, nullif(btrim(b->>'yetkili'), '') yetkili, nullif(btrim(b->>'tel'), '') tel,
      btrim(m->>'ad') musteri
    from public.app_state s, jsonb_array_elements(s.data) m, jsonb_array_elements(coalesce(m->'bayiler', '[]')) b
    where s.key = 'MU' and btrim(coalesce(b->>'ad', '')) <> ''
    order by _n(b->>'ad');
  update t_b set kod = null where kod !~ '^[0-9A-Za-z-]{3,20}$';
  update bayi x set uhk_kodu = coalesce(x.uhk_kodu, t.kod), ilce = coalesce(x.ilce, t.ilce), adres = coalesce(x.adres, t.adres),
      yetkili = coalesce(x.yetkili, t.yetkili), telefon = coalesce(x.telefon, t.tel)
    from t_b t where _n(x.ad) = _n(t.ad)
      and (x.uhk_kodu is null and t.kod is not null or x.ilce is null and t.ilce is not null or x.adres is null and t.adres is not null
           or x.yetkili is null and t.yetkili is not null or x.telefon is null and t.tel is not null);
  get diagnostics n_g = row_count;
  insert into bayi (ad, il, ilce, adres, yetkili, telefon, musteri, musteri_id, uhk_kodu)
    select t.ad, t.il, t.ilce, t.adres, t.yetkili, t.tel, t.musteri,
      (select m.id from musteri m where _n(m.ad) = _n(t.musteri) or (_n(m.ad) = 'SIEMENS' and _n(t.musteri) = 'SİEMENS') order by m.id limit 1), t.kod
    from t_b t where not exists (select 1 from bayi x where _n(x.ad) = _n(t.ad));
  get diagnostics n_y = row_count;
  return jsonb_build_object('guncellenen', n_g, 'yeni', n_y, 'toplam', (select count(*) from bayi));
end $f$;
revoke all on function v2.bir_bayi_aktar() from public, anon;
grant execute on function v2.bir_bayi_aktar() to authenticated;
