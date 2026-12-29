-- Satış ekibinin 2.0 notları (29 Aralık):
-- 1) Elle istasyon açılamıyordu: bayi adı dizini v2._n() kullanıyor, giriş yapan kullanıcıda çalıştırma izni yoktu.
grant execute on function v2._n(text) to authenticated;

-- 2) Müşteri onayı yalnız survey'li (keşiften gelen) işte aranır; doğrudan açılan iş onay kaydı olmadan üretime aktarılır.
do $$
declare f text; a text := $a$if not exists (select 1 from musteri_onay where siparis_id = p_siparis) then raise exception 'Müşteri onayı kaydedilmemiş'$a$;
begin
  f := pg_get_functiondef('v2.siparis_onayla(integer,uuid)'::regprocedure);
  if position(a in f) = 0 then raise exception 'siparis_onayla beklenen metni içermiyor'; end if;
  execute replace(f, a, $a$if v2.survey_gerekli_mi(s) and not exists (select 1 from musteri_onay where siparis_id = p_siparis) then raise exception 'Müşteri onayı kaydedilmemiş'$a$);
end $$;

-- 3) Listede olmayan ürün: satış sipariş açarken ürün kartını kendisi açar. Kart rotasız açılır;
--    üretim ürünü rotası girilmeden üretime aktarılamaz (siparis_onayla zaten durdurur).
create or replace function v2.urun_hizli_ekle(p_ad text, p_katalog text, p_birim text, p_tur text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare ad_ text := nullif(trim(coalesce(p_ad, '')), ''); kat text := nullif(trim(coalesce(p_katalog, '')), ''); yid int; kod_ text; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis', 'uretim_mudur', 'cizim') then raise exception 'Yetki yok'; end if;
  if ad_ is null or length(ad_) > 200 then raise exception 'Ürün adını yaz'; end if;
  if kat is null then raise exception 'Önce fiyat listesini seç'; end if;
  if p_birim is null or p_birim not in ('adet', 'takim', 'm2', 'mtul', 'km', 'is') then raise exception 'Birim seç'; end if;
  if p_tur is null or p_tur not in ('uretim', 'hazir', 'hizmet') then raise exception 'Tür seç'; end if;
  select (o.veri->>'id')::int, o.veri->>'urun' into yid, kod_ from olay o where o.islem_no = p_islem limit 1;
  if yid is not null then return jsonb_build_object('id', yid, 'kod', kod_, 'tekrar', true); end if;
  kod_ := 'K-' || (extract(epoch from clock_timestamp()) * 1000)::bigint;
  insert into urun (kod, ad, katalog, tur, birim, aktif) values (kod_, ad_, kat, p_tur::tur_t, p_birim::birim_t, true) returning id into yid;
  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'urun_hizli', jsonb_build_object('id', yid, 'urun', kod_, 'ad', ad_, 'tur', p_tur));
  return jsonb_build_object('id', yid, 'kod', kod_);
end $function$;
revoke all on function v2.urun_hizli_ekle(text, text, text, text, uuid) from public, anon;
grant execute on function v2.urun_hizli_ekle(text, text, text, text, uuid) to authenticated;
